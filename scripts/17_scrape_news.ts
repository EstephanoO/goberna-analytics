#!/usr/bin/env tsx
// ─── Script 17: Scraping de prensa vía Google News (Capa 2) ──────────────────
// Usa Playwright (headless Chromium) para scrapear Google News.
// Gratis — no gasta créditos de Apify.
//
// Estrategia:
//   1. Para cada candidato, busca en Google News (región Perú, español)
//   2. Extrae títulos, fuentes, fechas y URLs de artículos
//   3. Guarda en `mentions` como source_layer=2, source_type='press', platform='web'
//   4. No necesita visitar cada artículo — el titular ya sirve para Gemini
//
// Uso:
//   npx tsx scripts/17_scrape_news.ts                  ← todos los candidatos
//   npx tsx scripts/17_scrape_news.ts bustamante       ← solo un candidato
//   npx tsx scripts/17_scrape_news.ts --dry-run        ← no guarda en DB
//   npx tsx scripts/17_scrape_news.ts --max=50         ← límite de artículos por query

import * as dotenv from "dotenv"
dotenv.config({ path: ".env.local" })

import { neon } from "@neondatabase/serverless"
import { chromium, type Page, type Browser } from "playwright"

const DB = neon(process.env.DATABASE_URL!)

const DRY_RUN    = process.argv.includes("--dry-run")
const ONLY_ID    = process.argv.slice(2).find(a => !a.startsWith("-"))
const MAX_ITEMS  = parseInt(
  process.argv.find(a => a.startsWith("--max="))?.split("=")[1] ?? "100"
)

const DATE_FROM = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)

// ─── Helpers ──────────────────────────────────────────────────────────────────
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const log   = (m: string) => console.log(`  ${m}`)
const ok    = (m: string) => console.log(`  ✅ ${m}`)
const warn  = (m: string) => console.log(`  ⚠️  ${m}`)
const err   = (m: string) => console.log(`  ❌ ${m}`)

// ─── Search queries per candidate ────────────────────────────────────────────
interface NewsSearch {
  candidateId: string
  label:       string
  queries:     string[]
  priority:    number
}

const NEWS_SEARCHES: NewsSearch[] = [
  // Grupo A — clientes directos
  {
    candidateId: "bustamante",
    label:       "Ernesto Bustamante",
    priority:    1,
    queries: [
      '"Ernesto Bustamante" Peru',
      '"Bustamante Donayre"',
    ],
  },
  {
    candidateId: "rospigliosi",
    label:       "Fernando Rospigliosi",
    priority:    1,
    queries: [
      '"Fernando Rospigliosi" Peru',
      'Rospigliosi "Fuerza Popular"',
    ],
  },
  {
    candidateId: "barbaran",
    label:       "Rosangella Barbarán",
    priority:    1,
    queries: [
      '"Rosangella Barbaran" Peru',
      'Barbaran "Fuerza Popular" congreso',
    ],
  },
  {
    candidateId: "fp_partido",
    label:       "Fuerza Popular",
    priority:    1,
    queries: [
      '"Fuerza Popular" Peru 2026',
      '"Fuerza Popular" congreso elecciones',
      'fujimorismo Peru elecciones 2026',
    ],
  },
  // Grupo B — aliados FP
  {
    candidateId: "mtorres",
    label:       "Miguel Torres FP",
    priority:    2,
    queries: ['"Miguel Torres" "Fuerza Popular"'],
  },
  {
    candidateId: "pjuarez",
    label:       "Patricia Juárez",
    priority:    2,
    queries: ['"Patricia Juarez" congreso Peru'],
  },
  {
    candidateId: "vflores",
    label:       "Víctor Flores",
    priority:    2,
    queries: ['"Victor Flores" "Fuerza Popular"'],
  },
  // Grupo C — enemigos comparativos
  {
    candidateId: "amunante",
    label:       "Alejandro Muñante",
    priority:    3,
    queries: ['"Alejandro Munante" OR "Alejandro Muñante" congreso'],
  },
  {
    candidateId: "nyarrow",
    label:       "Norma Yarrow",
    priority:    3,
    queries: ['"Norma Yarrow" congreso Peru'],
  },
  {
    candidateId: "sbazan",
    label:       "Sigrid Bazán",
    priority:    3,
    queries: ['"Sigrid Bazan" OR "Sigrid Bazán" congreso Peru'],
  },
  {
    candidateId: "jferia",
    label:       "José Feria",
    priority:    3,
    queries: ['"Jose Feria" OR "José Feria" congreso Peru'],
  },
]

// ─── Google News extraction ──────────────────────────────────────────────────

interface NewsArticle {
  title:    string
  source:   string
  datetime: string | null
  href:     string
}

async function scrapeGoogleNews(
  page: Page,
  query: string,
): Promise<NewsArticle[]> {
  const url = `https://news.google.com/search?q=${encodeURIComponent(query)}&hl=es-419&gl=PE&ceid=PE%3Aes-419`
  log(`Navegando: ${url.slice(0, 120)}...`)

  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 })
    await sleep(2_500) // wait for JS to render

    // Scroll to load more items (Google News lazy-loads)
    for (let i = 0; i < 5; i++) {
      await page.evaluate(() => window.scrollBy(0, window.innerHeight * 2))
      await sleep(800)
    }

    // Extract articles using the validated selectors from our DevTools investigation
    const articles: NewsArticle[] = await page.evaluate(() => {
      // .JtKRv is the title link class in Google News (validated via Chrome DevTools)
      const titleLinks = [...document.querySelectorAll('.JtKRv')]
      
      return titleLinks.map(titleLink => {
        // Walk up to find the container that has both title and time
        let parent: HTMLElement | null = titleLink as HTMLElement
        let datetime: string | null = null
        let timeText: string | null = null
        
        for (let i = 0; i < 8 && parent; i++) {
          const time = parent.querySelector('time')
          if (time) {
            datetime = time.getAttribute('datetime')
            timeText = time.textContent?.trim() || null
            break
          }
          parent = parent.parentElement
        }

        // Source is the first line of text in the parent container
        const containerText = parent?.innerText?.split('\n') || []
        const source = containerText[0]?.trim() || 'Desconocido'
        
        return {
          title: (titleLink.textContent?.trim() || '').slice(0, 500),
          source,
          datetime,
          href: (titleLink as HTMLAnchorElement).getAttribute('href') || '',
        }
      }).filter(a => a.title.length > 10)
    })

    log(`Encontrados ${articles.length} artículos`)
    return articles.slice(0, MAX_ITEMS)
  } catch (e) {
    warn(`Error scrapeando Google News: ${e}`)
    return []
  }
}

// ─── Save to DB ──────────────────────────────────────────────────────────────

async function saveArticle(
  candidateId: string,
  article:     NewsArticle,
  query:       string,
): Promise<boolean> {
  // Filter by date range (last 3 months)
  if (article.datetime) {
    const pubDate = new Date(article.datetime)
    if (pubDate < DATE_FROM) return false
  }

  const publishedAt = article.datetime ?? new Date().toISOString()

  if (DRY_RUN) {
    log(`[dry-run] "${article.title.slice(0, 80)}..." (${article.source})`)
    return true
  }

  try {
    // Build the real article URL from Google News redirect path
    const articleUrl = article.href.startsWith('./read/')
      ? `https://news.google.com/${article.href.slice(2)}`
      : article.href.startsWith('http')
        ? article.href
        : `https://news.google.com/${article.href}`

    await DB`
      INSERT INTO mentions (
        candidate_id, source_layer, source_type, platform,
        text, author_handle, author_type,
        url, published_at,
        likes, comments, shares, views,
        keyword_matched,
        raw_data
      ) VALUES (
        ${candidateId},
        2,
        'press',
        'web',
        ${article.title},
        ${article.source},
        'media',
        ${articleUrl},
        ${publishedAt},
        0, 0, 0, 0,
        ${query},
        ${JSON.stringify({
          source: article.source,
          datetime: article.datetime,
          googleNewsHref: article.href,
        })}
      )
      ON CONFLICT DO NOTHING
    `
    return true
  } catch (e) {
    warn(`Error guardando: ${e}`)
    return false
  }
}

// ─── Main ────────────────────────────────────────────────────────────────────
async function main() {
  console.log("\n📰 Script 17 — Prensa digital vía Google News (Capa 2)")
  console.log(`   Modo: ${DRY_RUN ? "DRY RUN" : "REAL"}`)
  console.log(`   Período: desde ${DATE_FROM.toISOString().split("T")[0]}`)
  console.log(`   Max artículos por query: ${MAX_ITEMS}`)
  if (ONLY_ID) console.log(`   Candidato: ${ONLY_ID}`)
  console.log("")

  const searches = ONLY_ID
    ? NEWS_SEARCHES.filter(s => s.candidateId === ONLY_ID)
    : NEWS_SEARCHES.sort((a, b) => a.priority - b.priority)

  if (!searches.length) {
    err(`Candidato "${ONLY_ID}" no encontrado en NEWS_SEARCHES`)
    process.exit(1)
  }

  console.log(`🎯 Candidatos: ${searches.length}\n`)

  // Launch browser
  log("Lanzando Chromium headless...")
  const browser: Browser = await chromium.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-blink-features=AutomationControlled",
    ],
  })

  const context = await browser.newContext({
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    locale: "es-PE",
    timezoneId: "America/Lima",
  })
  const page = await context.newPage()

  let totalSaved  = 0
  let totalErrors = 0
  const results: { candidate: string; query: string; found: number; saved: number }[] = []

  try {
    for (const search of searches) {
      console.log(`\n${"═".repeat(60)}`)
      console.log(`[P${search.priority}] ${search.label} (${search.candidateId})`)
      console.log(`${"═".repeat(60)}`)

      for (const query of search.queries) {
        console.log(`\n  ─── Query: "${query}" ───`)

        const articles = await scrapeGoogleNews(page, query)

        let querySaved = 0
        for (const article of articles) {
          const saved = await saveArticle(search.candidateId, article, query)
          if (saved) {
            querySaved++
            totalSaved++
          } else {
            totalErrors++
          }
        }

        results.push({
          candidate: search.label,
          query:     query.slice(0, 50),
          found:     articles.length,
          saved:     querySaved,
        })

        ok(`${querySaved}/${articles.length} artículos guardados`)

        // Polite pause between queries
        await sleep(3_000)
      }

      // Longer pause between candidates
      await sleep(2_000)
    }
  } finally {
    await browser.close()
    log("Browser cerrado")
  }

  // ── Summary ──────────────────────────────────────────────────────────────
  console.log("\n═══════════════════════════════════════════════════════════════")
  console.log("📊 RESUMEN — Prensa digital (Google News)")
  console.log("═══════════════════════════════════════════════════════════════")

  for (const r of results) {
    console.log(`  ${r.candidate.padEnd(22)} "${r.query.padEnd(40)}" → ${r.found} encontrados, ${r.saved} guardados`)
  }

  console.log(`\n  Total guardados: ${totalSaved}`)
  console.log(`  Filtrados/errores: ${totalErrors}`)

  if (!DRY_RUN) {
    console.log("\n  Verificá en Neon:")
    console.log("  SELECT candidate_id, COUNT(*) FROM mentions WHERE source_layer = 2 GROUP BY 1 ORDER BY 2 DESC;")
    console.log("  SELECT author_handle AS fuente, COUNT(*) FROM mentions WHERE source_layer = 2 GROUP BY 1 ORDER BY 2 DESC;")
  }
  console.log("")
}

main().catch(e => {
  console.error("\n💥 Error fatal:", e)
  process.exit(1)
})
