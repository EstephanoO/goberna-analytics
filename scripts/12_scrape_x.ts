#!/usr/bin/env tsx
// ─── Script 12: X/Twitter keyword search — social listening ──────────────────
// Busca tweets por keyword para cada candidato (3 meses)
// Actor: apidojo/tweet-scraper (4.3★)
//
// Uso:
//   npx tsx scripts/12_scrape_x.ts              ← todas las keywords
//   npx tsx scripts/12_scrape_x.ts bustamante   ← solo un candidato
//   npx tsx scripts/12_scrape_x.ts --dry-run

import * as dotenv from "dotenv"
dotenv.config({ path: ".env.local" })

import { neon } from "@neondatabase/serverless"
import { ApifyClient } from "apify-client"

const DB    = neon(process.env.DATABASE_URL!)
const apify = new ApifyClient({ token: process.env.APIFY_TOKEN! })

const DRY_RUN  = process.argv.includes("--dry-run")
const ONLY_ID  = process.argv.slice(2).find(a => !a.startsWith("-"))

const DATE_FROM = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
const DATE_TO   = new Date().toISOString().split("T")[0]
const MAX_TWEETS = 150  // por query — equilibrio costo/cobertura

// ─── Queries de búsqueda por candidato ───────────────────────────────────────
// Formato X Advanced Search: lang:es para filtrar español
// Usamos OR para cubrir variantes sin gastar runs extra
const SEARCH_QUERIES: Array<{
  candidateId: string
  label:       string
  queries:     string[]   // múltiples queries → cada una es un run separado
  priority:    number     // 1=Grupo A (clientes), 2=aliados, 3=enemigos
}> = [
  // ── Grupo A — clientes directos (máxima cobertura) ──────────────────────
  {
    candidateId: "bustamante",
    label:       "Ernesto Bustamante",
    priority:    1,
    queries: [
      "Bustamante Donayre Peru lang:es",
      '"Ernesto Bustamante" congreso Peru lang:es',
      '"Ernesto Bustamante" "Fuerza Popular" lang:es',
      '"Bustamante" congresista machista Peru lang:es',
      '"Bustamante Donayre" mujeres lang:es',
    ],
  },
  {
    candidateId: "rospigliosi",
    label:       "Fernando Rospigliosi",
    priority:    1,
    queries: [
      "Rospigliosi congreso Peru lang:es",
      "Rospigliosi fujimorista Peru lang:es",
      "Rospifujimori lang:es",
      '"Fernando Rospigliosi" Peru lang:es',
    ],
  },
  {
    candidateId: "barbaran",
    label:       "Rosangella Barbarán",
    priority:    1,
    queries: [
      "Rosangella Barbaran Peru lang:es",
      '"Rosangella" congreso Peru lang:es',
      "Barbaran fujimorista Peru lang:es",
      "Barbaran Keiko Peru lang:es",
    ],
  },
  // FP como marca
  {
    candidateId: "barbaran",  // proxy para contexto FP — lo normalizamos después
    label:       "Fuerza Popular",
    priority:    1,
    queries: [
      '"Fuerza Popular" congreso Peru 2026 lang:es',
      '"mafia naranja" Peru lang:es',
      "fujimorismo Peru 2026 lang:es",
      "#FujimorismoNuncaMas Peru lang:es",
      "fujitrolls Peru lang:es",
    ],
  },
  {
    candidateId: "barbaran",
    label:       "Rosangella Barbarán",
    priority:    1,
    queries: [
      "Rosangella Barbaran lang:es",
      "Barbaran fujimorista OR Keiko lang:es",
      '"vocera de Keiko" lang:es',
      "Barbaran ultraderecha OR naranja lang:es",
    ],
  },

  // ── Fuerza Popular (partido) ─────────────────────────────────────────────
  {
    candidateId: "fp_partido",
    label:       "Fuerza Popular partido",
    priority:    1,
    queries: [
      '"Fuerza Popular" congreso Peru lang:es',
      '"Fuerza Popular" 2026 Peru lang:es',
      '"mafia naranja" Peru lang:es',
      "fujimorismo Peru 2026 lang:es",
      "#FujimorismoNuncaMas Peru lang:es",
      "#KeikoNuncaMas Peru lang:es",
      "fujitrolls Peru lang:es",
      "fujis naranjitas Peru lang:es",
      "bancada naranja Peru lang:es",
    ],
  },

  // ── Grupo B — aliados FP comparativos ───────────────────────────────────
  {
    candidateId: "mtorres",
    label:       "Miguel Torres FP",
    priority:    2,
    queries: [
      '"Miguel Torres" "Fuerza Popular" lang:es',
      "Miki Torres congreso lang:es",
    ],
  },
  {
    candidateId: "pjuarez",
    label:       "Patricia Juárez FP",
    priority:    2,
    queries: [
      '"Patricia Juarez" congreso lang:es',
      '"Patricia Juárez" "Fuerza Popular" lang:es',
    ],
  },
  {
    candidateId: "vflores",
    label:       "Víctor Flores FP",
    priority:    2,
    queries: [
      '"Victor Flores" "Fuerza Popular" lang:es',
      "VictorFloresRZ congreso lang:es",
    ],
  },

  // ── Sigrid Bazán (rival con mayor presencia FB/X) ────────────────────────
  {
    candidateId: "sbazan",
    label:       "Sigrid Bazán",
    priority:    3,
    queries: [
      '"Sigrid Bazan" Peru lang:es',
      '"Sigrid Bazán" congreso lang:es',
      "sigridbazanvzla lang:es",
      "Bazan Renovacion Popular lang:es",
    ],
  },

  // ── Grupo C — enemigos comparativos ─────────────────────────────────────
  {
    candidateId: "amunante",
    label:       "Alejandro Muñante",
    priority:    3,
    queries: [
      "Munante congreso lang:es",
      '"Alejo Munante" lang:es',
    ],
  },
  {
    candidateId: "jferia",
    label:       "José Feria JP",
    priority:    3,
    queries: [
      '"Jose Feria" congreso lang:es',
      "pepeferia2026 lang:es",
    ],
  },
  {
    candidateId: "nyarrow",
    label:       "Norma Yarrow",
    priority:    3,
    queries: [
      '"Norma Yarrow" lang:es',
    ],
  },
]

interface Tweet {
  url?:          string
  text?:         string
  full_text?:    string
  createdAt?:    string
  created_at?:   string
  author?:       { userName?: string; followers?: number; name?: string }
  user?:         { screen_name?: string; followers_count?: number; name?: string }
  likeCount?:    number
  favorite_count?: number
  replyCount?:   number
  retweetCount?: number
  retweet_count?: number
  viewCount?:    number
  isRetweet?:    boolean
  isReply?:      boolean
  lang?:         string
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

async function runQuery(
  candidateId: string,
  query:       string,
  sourceId:    string,
): Promise<number> {
  log(`Query: "${query}"`)

  if (DRY_RUN) {
    log("[dry-run] saltando Apify")
    return 0
  }

  const run = await apify.actor("apidojo/tweet-scraper").call(
    {
      searchTerms:     [query],
      maxTweets:       MAX_TWEETS,
      startUrls:       [],
      twitterHandles:  [],
      start:           DATE_FROM,
      end:             DATE_TO,
    },
    { timeout: 600, memory: 1024 }
  )

  const { items } = await apify.dataset<Tweet>(run.defaultDatasetId).listItems()

  if (!items.length) {
    warn("Sin resultados")
    return 0
  }

  const from = new Date(DATE_FROM).getTime()
  const to   = new Date(DATE_TO + "T23:59:59Z").getTime()

  let saved = 0
  for (const tweet of items) {
    const publishedAt = parseDate(tweet.createdAt ?? tweet.created_at)
    if (!publishedAt) continue

    const ts = new Date(publishedAt).getTime()
    if (ts < from || ts > to) continue

    // Saltar RTs si queremos solo contenido original (opcional)
    // if (tweet.isRetweet) continue

    const text         = tweet.full_text ?? tweet.text ?? null
    const authorHandle = tweet.author?.userName ?? tweet.user?.screen_name ?? null
    const authorFollowers = tweet.author?.followers ?? tweet.user?.followers_count ?? 0
    const likes        = tweet.likeCount ?? tweet.favorite_count ?? 0
    const comments     = tweet.replyCount ?? 0
    const shares       = tweet.retweetCount ?? tweet.retweet_count ?? 0
    const views        = tweet.viewCount ?? 0

    try {
      await DB`
        INSERT INTO mentions (
          candidate_id, source_layer, source_type, platform,
          text, author_handle, author_type,
          url, published_at,
          likes, comments, shares, views, reach,
          source_id, keyword_matched,
          raw_data
        ) VALUES (
          ${candidateId},
          3,
          'tweet',
          'x',
          ${text},
          ${authorHandle},
          'citizen',
          ${tweet.url ?? null},
          ${publishedAt},
          ${likes},
          ${comments},
          ${shares},
          ${views},
          ${authorFollowers},
          ${sourceId},
          ${query},
          ${JSON.stringify(tweet)}
        )
        ON CONFLICT DO NOTHING
      `
      saved++
    } catch (e) {
      warn(`Error: ${e}`)
    }
  }

  ok(`${saved}/${items.length} tweets guardados`)
  return saved
}

async function main() {
  console.log("\n🐦 Script 12 — X/Twitter keyword search (social listening)")
  console.log(`   Modo: ${DRY_RUN ? "DRY RUN" : "REAL"}`)
  console.log(`   Período: ${DATE_FROM} → ${DATE_TO}`)
  console.log(`   Max tweets por query: ${MAX_TWEETS}\n`)

  // Obtener source_id de X keywords
  const xSources = await DB`
    SELECT id::text, name FROM sources WHERE platform = 'x' AND type = 'keyword' AND active = true
  `
  // Mapa candidateId → source_id (tomamos el primero que matchee)
  const sourceMap: Record<string, string> = {}
  for (const s of xSources) {
    // Match por nombre: "X: Bustamante" → bustamante
    const name = (s.name as string).replace("X: ", "").toLowerCase()
    for (const q of SEARCH_QUERIES) {
      if (q.label.toLowerCase().includes(name) || name.includes(q.candidateId)) {
        if (!sourceMap[q.candidateId]) sourceMap[q.candidateId] = s.id as string
      }
    }
  }

  // Fallback: usar el primer source X
  const defaultSourceId = xSources[0]?.id as string ?? ""

  const targets = ONLY_ID
    ? SEARCH_QUERIES.filter(q => q.candidateId === ONLY_ID)
    : SEARCH_QUERIES.sort((a, b) => a.priority - b.priority)

  console.log(`🎯 Candidatos/grupos a procesar: ${targets.length}`)

  let totalSaved  = 0
  let totalQueries = 0

  for (const target of targets) {
    console.log(`\n─────────────────────────────────────────`)
    console.log(`[P${target.priority}] ${target.label} (${target.candidateId})`)

    const sid = sourceMap[target.candidateId] ?? defaultSourceId

    for (const query of target.queries) {
      try {
        const saved = await runQuery(target.candidateId, query, sid)
        totalSaved += saved
        totalQueries++
      } catch (e) {
        err(`Query falló: ${query} — ${e}`)
      }
      await sleep(3_000)
    }
  }

  console.log("\n═══════════════════════════════════════════")
  console.log(`📊 RESUMEN: ${totalSaved} tweets | ${totalQueries} queries`)
  console.log("═══════════════════════════════════════════")
  console.log(`\n  Verificá:\n  SELECT candidate_id, COUNT(*) FROM mentions WHERE source_layer = 3 GROUP BY 1 ORDER BY 2 DESC;\n`)
}

main().catch(e => { console.error("💥", e); process.exit(1) })
