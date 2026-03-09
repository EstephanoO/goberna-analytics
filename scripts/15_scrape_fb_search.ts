#!/usr/bin/env tsx
// ─── Script 15: Facebook Search quirúrgico por candidato ──────────────────────
// En vez de scrapear páginas de medios completas (yield bajísimo),
// buscamos directamente en Facebook Search por el nombre de cada candidato.
// Actor: danek/facebook-search-ppr (★4.5)
// → Devuelve posts de CUALQUIER página pública que mencione la query
//
// Uso:
//   npx tsx scripts/15_scrape_fb_search.ts              ← todos
//   npx tsx scripts/15_scrape_fb_search.ts rospigliosi  ← uno solo
//   npx tsx scripts/15_scrape_fb_search.ts --dry-run

import * as dotenv from "dotenv"
dotenv.config({ path: ".env.local" })

import { neon } from "@neondatabase/serverless"
import { ApifyClient } from "apify-client"

const DB    = neon(process.env.DATABASE_URL!)
const apify = new ApifyClient({ token: process.env.APIFY_TOKEN! })

const DRY_RUN = process.argv.includes("--dry-run")
const ONLY_ID = process.argv.slice(2).find(a => !a.startsWith("-"))

const DATE_FROM  = "2025-12-09"
const DATE_TO    = new Date().toISOString().split("T")[0]
const MAX_POSTS  = 100  // por query — suficiente para 3 meses de cobertura política

// ─── Queries por candidato ────────────────────────────────────────────────────
// Múltiples queries por candidato para maximizar cobertura sin pagar de más
// Prioridad 1 = clientes (más queries), 2 = aliados, 3 = comparativos

const FB_SEARCHES: Array<{
  candidateId: string
  label:       string
  priority:    number
  queries:     string[]   // cada una es un run separado
}> = [
  // ── Fuerza Popular (partido) ─────────────────────────────────────────────
  {
    candidateId: "fp_partido",
    label:       "Fuerza Popular partido",
    priority:    1,
    queries: [
      "Fuerza Popular Peru congreso 2026",
      "Fuerza Popular bancada naranja Peru",
      "fujimorismo Peru 2026",
      "mafia naranja Peru congreso",
    ],
  },

  // ── Grupo A: clientes directos ───────────────────────────────────────────
  {
    candidateId: "rospigliosi",
    label:       "Fernando Rospigliosi",
    priority:    1,
    queries: [
      "Fernando Rospigliosi congreso Peru",
      "Rospigliosi presidente congreso",
      "Rospigliosi Fuerza Popular 2026",
      "Rospigliosi fujimorismo",
    ],
  },
  {
    candidateId: "barbaran",
    label:       "Rosangella Barbarán",
    priority:    1,
    queries: [
      "Rosangella Barbaran congreso Peru",
      "Rosangella fujimorismo Keiko",
      "Barbaran Fuerza Popular 2026",
    ],
  },
  {
    candidateId: "bustamante",
    label:       "Ernesto Bustamante",
    priority:    1,
    queries: [
      "Ernesto Bustamante Donayre congreso",
      "Bustamante Fuerza Popular Peru 2026",
      "Bustamante machismo ciencia mujeres Peru",
    ],
  },
  // ── Grupo B: aliados comparativos ────────────────────────────────────────
  {
    candidateId: "mtorres",
    label:       "Miguel Torres FP",
    priority:    2,
    queries: [
      "Miguel Torres congreso Fuerza Popular",
    ],
  },
  {
    candidateId: "pjuarez",
    label:       "Patricia Juárez FP",
    priority:    2,
    queries: [
      "Patricia Juarez congreso Fuerza Popular",
    ],
  },
  {
    candidateId: "vflores",
    label:       "Víctor Flores FP",
    priority:    2,
    queries: [
      "Victor Flores Fuerza Popular congreso Peru",
    ],
  },
  // ── Grupo C: comparativos enemigos ───────────────────────────────────────
  {
    candidateId: "amunante",
    label:       "Alejandro Muñante",
    priority:    3,
    queries: [
      "Alejandro Munante congreso Peru Renovacion Popular",
    ],
  },
  {
    candidateId: "nyarrow",
    label:       "Norma Yarrow",
    priority:    3,
    queries: [
      "Norma Yarrow congreso Peru",
    ],
  },
  {
    candidateId: "jferia",
    label:       "José Feria",
    priority:    3,
    queries: [
      "Jose Feria congreso Peru Juntos por el Peru",
    ],
  },
  {
    candidateId: "sbazan",
    label:       "Sigrid Bazán",
    priority:    3,
    queries: [
      "Sigrid Bazan congreso Peru",
    ],
  },
]

// ─── Tipos del actor ─────────────────────────────────────────────────────────
interface FbSearchPost {
  url?:          string
  postUrl?:      string
  text?:         string
  message?:      string
  time?:         string
  timestamp?:    string
  date?:         string
  likes?:        number
  reactions?:    number
  comments?:     number
  shares?:       number
  pageName?:     string
  pageUrl?:      string
  authorName?:   string
  authorUrl?:    string
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const log   = (m: string) => console.log(`  ${m}`)
const ok    = (m: string) => console.log(`  ✅ ${m}`)
const warn  = (m: string) => console.log(`  ⚠️  ${m}`)
const err   = (m: string) => console.log(`  ❌ ${m}`)

function parseDate(raw?: string): string | null {
  if (!raw) return null
  try { return new Date(raw).toISOString() } catch { return null }
}

async function runSearch(candidateId: string, query: string, sourceId: string): Promise<number> {
  log(`Query: "${query}"`)

  if (DRY_RUN) { log("[dry-run] skip"); return 0 }

  let run: Awaited<ReturnType<ReturnType<typeof apify.actor>["call"]>>
  try {
    run = await apify.actor("danek/facebook-search-ppr").call(
      {
        query,
        search_type: "posts",
        max_posts:   MAX_POSTS,
        start_date:  DATE_FROM,
        end_date:    DATE_TO,
        recent_posts: false,
      },
      { timeout: 300, memory: 1024 }
    )
  } catch (e) {
    err(`Actor falló: ${e}`)
    return 0
  }

  const { items } = await apify.dataset<FbSearchPost>(run.defaultDatasetId).listItems()

  if (!items.length) {
    warn("Sin resultados")
    return 0
  }

  const from = new Date(DATE_FROM).getTime()
  const to   = new Date(DATE_TO + "T23:59:59Z").getTime()

  let saved = 0
  for (const post of items) {
    const rawDate    = post.time ?? post.timestamp ?? post.date
    const publishedAt = parseDate(rawDate)
    
    // Si no tiene fecha, igual guardamos (FB search no siempre incluye fecha exacta)
    const ts = publishedAt ? new Date(publishedAt).getTime() : null
    if (ts && (ts < from || ts > to)) continue

    const text         = post.text ?? post.message ?? null
    const authorHandle = post.pageName ?? post.authorName ?? null
    const postUrl      = post.url ?? post.postUrl ?? null
    const likes        = post.likes ?? post.reactions ?? 0
    const comments     = post.comments ?? 0
    const shares       = post.shares ?? 0

    if (!text && !postUrl) continue  // skip items vacíos

    try {
      await DB`
        INSERT INTO mentions (
          candidate_id, source_layer, source_type, platform,
          text, author_handle, author_type,
          url, published_at,
          likes, comments, shares,
          source_id, keyword_matched,
          raw_data
        ) VALUES (
          ${candidateId},
          6,
          'fb_search_post',
          'facebook',
          ${text},
          ${authorHandle},
          'public',
          ${postUrl},
          ${publishedAt},
          ${likes},
          ${comments},
          ${shares},
          ${sourceId},
          ${query},
          ${JSON.stringify(post)}
        )
        ON CONFLICT DO NOTHING
      `
      saved++
    } catch (e: unknown) {
      warn(`DB error: ${e}`)
    }
  }

  ok(`${saved}/${items.length} posts guardados`)
  return saved
}

async function main() {
  console.log("\n📘 Script 15 — Facebook Search quirúrgico")
  console.log(`   Modo: ${DRY_RUN ? "DRY RUN" : "REAL"}`)
  console.log(`   Período: ${DATE_FROM} → ${DATE_TO}`)
  console.log(`   Max posts por query: ${MAX_POSTS}\n`)

  // Source ID: tomamos el primer source FB media (o creamos uno genérico)
  const sources = await DB`
    SELECT id::text FROM sources WHERE platform = 'facebook' AND type = 'media' LIMIT 1
  `
  const sourceId = sources[0]?.id as string ?? ""

  const targets = ONLY_ID
    ? FB_SEARCHES.filter(t => t.candidateId === ONLY_ID)
    : FB_SEARCHES.sort((a, b) => a.priority - b.priority)

  console.log(`🎯 Candidatos: ${targets.length}`)

  let totalSaved = 0

  for (const target of targets) {
    console.log(`\n${"─".repeat(50)}`)
    console.log(`[P${target.priority}] ${target.label} (${target.candidateId})`)

    for (const query of target.queries) {
      try {
        totalSaved += await runSearch(target.candidateId, query, sourceId)
      } catch (e) {
        err(`Query falló: ${query} — ${e}`)
      }
      await sleep(5_000)  // pausa entre queries para no quemar proxies
    }
  }

  console.log("\n═══════════════════════════════════════════")
  console.log(`📊 RESUMEN: ${totalSaved} posts FB guardados`)
  console.log("═══════════════════════════════════════════")
  console.log("\n  Verificá:")
  console.log("  SELECT candidate_id, COUNT(*) FROM mentions WHERE source_layer = 6 GROUP BY 1 ORDER BY 2 DESC;\n")
}

main().catch(e => { console.error("💥", e); process.exit(1) })
