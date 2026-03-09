#!/usr/bin/env tsx
// ─── Script 13: TikTok keyword search — social listening ─────────────────────
// Busca videos por keyword para cada candidato (3 meses)
// Actor: clockworks/tiktok-scraper (4.7★)
//
// Uso:
//   npx tsx scripts/13_scrape_tiktok.ts              ← todas las keywords
//   npx tsx scripts/13_scrape_tiktok.ts bustamante   ← solo un candidato
//   npx tsx scripts/13_scrape_tiktok.ts --dry-run

import * as dotenv from "dotenv"
dotenv.config({ path: ".env.local" })

import { neon } from "@neondatabase/serverless"
import { ApifyClient } from "apify-client"

const DB    = neon(process.env.DATABASE_URL!)
const apify = new ApifyClient({ token: process.env.APIFY_TOKEN! })

const DRY_RUN  = process.argv.includes("--dry-run")
const ONLY_ID  = process.argv.slice(2).find(a => !a.startsWith("-"))

const DATE_FROM    = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
const DATE_TO      = new Date().toISOString().split("T")[0]
const MAX_VIDEOS   = 50  // TikTok es más caro — 50 por keyword es suficiente para trending

// ─── Keywords TikTok por candidato ───────────────────────────────────────────
const TIKTOK_SEARCHES: Array<{
  candidateId: string
  label:       string
  keywords:    string[]
  priority:    number
}> = [
  // Grupo A — clientes
  {
    candidateId: "bustamante",
    label:       "Ernesto Bustamante",
    priority:    1,
    keywords: [
      "Bustamante Donayre",
      "Ernesto Bustamante congreso",
      "Bustamante machista",
    ],
  },
  {
    candidateId: "rospigliosi",
    label:       "Fernando Rospigliosi",
    priority:    1,
    keywords: [
      "Rospigliosi congreso",
      "Fernando Rospigliosi 2026",
    ],
  },
  {
    candidateId: "barbaran",
    label:       "Rosangella Barbarán",
    priority:    1,
    keywords: [
      "Rosangella Barbaran",
      "Rosangella fujimorista",
      "Barbaran Keiko",
    ],
  },
  // FP como marca
  {
    candidateId: "barbaran",  // proxy FP
    label:       "Fuerza Popular TikTok",
    priority:    1,
    keywords: [
      "Fuerza Popular 2026",
      "fujimorismo Peru",
      "mafia naranja Peru",
    ],
  },
  // Grupo B — aliados
  {
    candidateId: "mtorres",
    label:       "Miguel Torres FP",
    priority:    2,
    keywords: ["Miguel Torres Fuerza Popular"],
  },
  // Grupo C — enemigos
  {
    candidateId: "amunante",
    label:       "Muñante",
    priority:    3,
    keywords: ["Munante congreso Peru"],
  },
  {
    candidateId: "sbazan",
    label:       "Sigrid Bazán",
    priority:    3,
    keywords: ["Sigrid Bazan congreso"],
  },
]

interface TikTokVideo {
  webVideoUrl?:   string
  text?:          string
  desc?:          string
  createTime?:    number   // unix timestamp
  createTimeISO?: string
  diggCount?:     number
  commentCount?:  number
  shareCount?:    number
  playCount?:     number
  collectCount?:  number
  authorMeta?: {
    name?:      string
    nickName?:  string
    fans?:      number
    following?: number
  }
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const log   = (m: string) => console.log(`  ${m}`)
const ok    = (m: string) => console.log(`  ✅ ${m}`)
const warn  = (m: string) => console.log(`  ⚠️  ${m}`)
const err   = (m: string) => console.log(`  ❌ ${m}`)

function parseDate(video: TikTokVideo): string | null {
  if (video.createTimeISO) {
    try { return new Date(video.createTimeISO).toISOString() } catch { /* skip */ }
  }
  if (video.createTime) {
    try { return new Date(video.createTime * 1000).toISOString() } catch { /* skip */ }
  }
  return null
}

async function runSearch(
  candidateId: string,
  keyword:     string,
  sourceId:    string,
): Promise<number> {
  log(`Keyword: "${keyword}"`)

  if (DRY_RUN) {
    log("[dry-run] saltando Apify")
    return 0
  }

  const run = await apify.actor("clockworks/tiktok-scraper").call(
    {
      searchQueries:    [keyword],
      maxSearchResults: MAX_VIDEOS,
      shouldDownloadVideos: false,
      shouldDownloadCovers: false,
    },
    { timeout: 300, memory: 1024 }
  )

  const { items } = await apify.dataset<TikTokVideo>(run.defaultDatasetId).listItems()

  if (!items.length) {
    warn("Sin resultados")
    return 0
  }

  const from = new Date(DATE_FROM).getTime()
  const to   = new Date(DATE_TO + "T23:59:59Z").getTime()

  let saved = 0
  for (const video of items) {
    const publishedAt = parseDate(video)
    if (!publishedAt) continue

    const ts = new Date(publishedAt).getTime()
    if (ts < from || ts > to) continue

    const text         = video.desc ?? video.text ?? null
    const authorHandle = video.authorMeta?.name ?? null
    const authorFans   = video.authorMeta?.fans ?? 0
    const likes        = video.diggCount    ?? 0
    const comments     = video.commentCount ?? 0
    const shares       = video.shareCount   ?? 0
    const views        = video.playCount    ?? 0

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
          4,
          'tiktok_video',
          'tiktok',
          ${text},
          ${authorHandle},
          'citizen',
          ${video.webVideoUrl ?? null},
          ${publishedAt},
          ${likes},
          ${comments},
          ${shares},
          ${views},
          ${authorFans},
          ${sourceId},
          ${keyword},
          ${JSON.stringify(video)}
        )
        ON CONFLICT DO NOTHING
      `
      saved++
    } catch (e) {
      warn(`Error: ${e}`)
    }
  }

  ok(`${saved}/${items.length} videos guardados`)
  return saved
}

async function main() {
  console.log("\n🎵 Script 13 — TikTok keyword search (social listening)")
  console.log(`   Modo: ${DRY_RUN ? "DRY RUN" : "REAL"}`)
  console.log(`   Período: ${DATE_FROM} → ${DATE_TO}`)
  console.log(`   Max videos por keyword: ${MAX_VIDEOS}\n`)

  // Obtener source IDs de TikTok
  const ttSources = await DB`
    SELECT id::text, name FROM sources WHERE platform = 'tiktok' AND type = 'keyword' AND active = true
  `
  const defaultSourceId = ttSources[0]?.id as string ?? ""

  const targets = ONLY_ID
    ? TIKTOK_SEARCHES.filter(t => t.candidateId === ONLY_ID)
    : TIKTOK_SEARCHES.sort((a, b) => a.priority - b.priority)

  console.log(`🎯 Búsquedas a ejecutar: ${targets.length}\n`)

  let totalSaved = 0

  for (const target of targets) {
    console.log(`─────────────────────────────────────────`)
    console.log(`[P${target.priority}] ${target.label}`)

    for (const keyword of target.keywords) {
      try {
        const saved = await runSearch(target.candidateId, keyword, defaultSourceId)
        totalSaved += saved
      } catch (e) {
        err(`Keyword falló: ${keyword} — ${e}`)
      }
      await sleep(3_000)
    }
  }

  console.log("\n═══════════════════════════════════════════")
  console.log(`📊 RESUMEN: ${totalSaved} videos guardados`)
  console.log("═══════════════════════════════════════════")
  console.log(`\n  Verificá:\n  SELECT candidate_id, COUNT(*) FROM mentions WHERE source_layer = 4 GROUP BY 1 ORDER BY 2 DESC;\n`)
}

main().catch(e => { console.error("💥", e); process.exit(1) })
