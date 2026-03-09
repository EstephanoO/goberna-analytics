#!/usr/bin/env tsx
// ─── Script 01: Scraping de páginas oficiales (Capa 1) ───────────────────────
// Estrategia progresiva: un candidato por vez → guarda → pausa → siguiente
// Si falla un candidato, los demás ya quedaron en DB.
//
// Uso:
//   npx tsx scripts/01_scrape_owned.ts              ← todos
//   npx tsx scripts/01_scrape_owned.ts rospigliosi  ← solo uno
//   npx tsx scripts/01_scrape_owned.ts --dry-run    ← muestra qué haría, no gasta créditos

import * as dotenv from "dotenv"
dotenv.config({ path: ".env.local" })

import { neon } from "@neondatabase/serverless"
import { ApifyClient } from "apify-client"
import { CANDIDATES } from "../lib/candidates"

// ─── Config ───────────────────────────────────────────────────────────────────
const DB         = neon(process.env.DATABASE_URL!)
const apify      = new ApifyClient({ token: process.env.APIFY_TOKEN! })
const PAUSE_MS   = 3_000   // pausa entre candidatos para no saturar Apify
const MAX_POSTS  = 25      // snapshot de hoy — backfill histórico se hace por separado
const DRY_RUN    = process.argv.includes("--dry-run")
// process.argv = ["node", "script.ts", ...rest]
const ONLY_ID    = process.argv.slice(2).find(a => !a.startsWith("-"))

// ─── Tipos del output de Apify ────────────────────────────────────────────────
interface ApifyPageResult {
  pageUrl?:        string
  url?:            string
  title?:          string
  followers?:      number
  likes?:          number
  pageName?:       string
}

interface ApifyPostResult {
  url?:            string
  text?:           string
  time?:           string
  timestamp?:      string
  date?:           string
  likes?:          number
  comments?:       number
  shares?:         number
  pageName?:       string
  pageUrl?:        string
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const sleep  = (ms: number) => new Promise(r => setTimeout(r, ms))
const log    = (msg: string) => console.log(`  ${msg}`)
const ok     = (msg: string) => console.log(`  ✅ ${msg}`)
const warn   = (msg: string) => console.log(`  ⚠️  ${msg}`)
const err    = (msg: string) => console.log(`  ❌ ${msg}`)

function parseDate(raw: string | undefined): string | null {
  if (!raw) return null
  try {
    return new Date(raw).toISOString()
  } catch {
    return null
  }
}

// ─── Paso 1A: scrapear info de la página (followers, likes) ──────────────────
async function scrapePageInfo(
  candidateId: string,
  fbUrl: string
): Promise<{ followers: number | null; likes: number | null }> {

  log(`Scrapeando info de página: ${fbUrl}`)

  if (DRY_RUN) {
    log("[dry-run] Saltando llamada a Apify")
    return { followers: null, likes: null }
  }

  const run = await apify.actor("apify/facebook-pages-scraper").call(
    { startUrls: [{ url: fbUrl }] },
    { timeout: 120, memory: 512 }
  )

  const { items } = await apify.dataset<ApifyPageResult>(run.defaultDatasetId).listItems()
  const page = items[0]

  if (!page) {
    warn("Actor no devolvió datos de página")
    return { followers: null, likes: null }
  }

  const followers = page.followers ?? null
  const likes     = page.likes     ?? null

  ok(`Página OK — followers: ${followers?.toLocaleString() ?? "N/D"}, likes: ${likes?.toLocaleString() ?? "N/D"}`)

  // Guardar snapshot de followers
  if (followers !== null) {
    await DB`
      INSERT INTO followers_snapshot (candidate_id, platform, followers, snapshot_date)
      VALUES (${candidateId}, 'facebook', ${followers}, CURRENT_DATE)
      ON CONFLICT DO NOTHING
    `
    ok(`Snapshot guardado en DB`)
  }

  return { followers, likes }
}

// ─── Paso 1B: scrapear posts recientes ────────────────────────────────────────
async function scrapePosts(
  candidateId: string,
  fbUrl: string
): Promise<number> {

  log(`Scrapeando posts (máx ${MAX_POSTS}): ${fbUrl}`)

  if (DRY_RUN) {
    log("[dry-run] Saltando llamada a Apify")
    return 0
  }

  const run = await apify.actor("apify/facebook-posts-scraper").call(
    {
      startUrls:    [{ url: fbUrl }],
      resultsLimit: MAX_POSTS,   // nombre correcto en v2+ del actor
    },
    { timeout: 180, memory: 1024 }
  )

  const { items } = await apify.dataset<ApifyPostResult>(run.defaultDatasetId).listItems()

  if (!items.length) {
    warn("No se encontraron posts en el período")
    return 0
  }

  // Guardar todos los posts de este candidato en DB
  let saved = 0
  for (const post of items) {
    const publishedAt = parseDate(post.time ?? post.timestamp ?? post.date)
    if (!publishedAt) continue

    try {
      await DB`
        INSERT INTO mentions (
          candidate_id, source_layer, source_type, platform,
          text, author_handle, author_type,
          url, published_at,
          likes, comments, shares,
          raw_data
        ) VALUES (
          ${candidateId}, 1, 'own_post', 'facebook',
          ${post.text ?? null},
          ${post.pageName ?? null},
          'official',
          ${post.url ?? null},
          ${publishedAt},
          ${post.likes    ?? 0},
          ${post.comments ?? 0},
          ${post.shares   ?? 0},
          ${JSON.stringify(post)}
        )
        ON CONFLICT DO NOTHING
      `
      saved++
    } catch (e) {
      warn(`Error guardando post: ${e}`)
    }
  }

  ok(`${saved}/${items.length} posts guardados en DB`)
  return saved
}

// ─── Runner principal ─────────────────────────────────────────────────────────
async function main() {
  console.log("\n📄 Script 01 — Páginas oficiales Facebook (Capa 1)")
  console.log(`   Modo: ${DRY_RUN ? "DRY RUN (no gasta créditos)" : "REAL"}`)
  if (ONLY_ID) console.log(`   Candidato: ${ONLY_ID}`)
  console.log("")

  // Filtrar candidatos: solo Facebook, solo los que tienen URL
  const targets = CANDIDATES
    .filter(c => !ONLY_ID || c.id === ONLY_ID)
    .map(c => ({
      ...c,
      fbAccount: c.accounts.find(a => a.platform === "facebook"),
    }))
    .filter(c => !!c.fbAccount)

  if (!targets.length) {
    err("No hay candidatos con cuenta de Facebook para scrapear")
    process.exit(1)
  }

  console.log(`🎯 Candidatos a procesar: ${targets.length}\n`)

  const results: { name: string; followers: number | null; posts: number; ok: boolean }[] = []

  for (let i = 0; i < targets.length; i++) {
    const candidate = targets[i]
    const fbUrl     = candidate.fbAccount!.url

    console.log(`─────────────────────────────────────────`)
    console.log(`[${i + 1}/${targets.length}] ${candidate.name} (${candidate.partyShort})`)

    try {
      // Paso A: info de la página + followers
      const { followers } = await scrapePageInfo(candidate.id, fbUrl)

      // Pausa breve entre las dos llamadas del mismo candidato
      await sleep(1_500)

      // Paso B: posts recientes
      const postCount = await scrapePosts(candidate.id, fbUrl)

      results.push({ name: candidate.name, followers, posts: postCount, ok: true })
    } catch (e) {
      err(`Falló ${candidate.name}: ${e}`)
      results.push({ name: candidate.name, followers: null, posts: 0, ok: false })
    }

    // Pausa entre candidatos — no agotar Apify ni FB rate limits
    if (i < targets.length - 1) {
      log(`⏳ Pausa ${PAUSE_MS / 1000}s antes del siguiente candidato...`)
      await sleep(PAUSE_MS)
    }
  }

  // ── Resumen final ──────────────────────────────────────────────────────────
  console.log("\n═══════════════════════════════════════════")
  console.log("📊 RESUMEN")
  console.log("═══════════════════════════════════════════")
  for (const r of results) {
    const icon = r.ok ? "✅" : "❌"
    const fol  = r.followers !== null ? `${r.followers.toLocaleString()} followers` : "followers: N/D"
    console.log(`  ${icon} ${r.name.padEnd(25)} ${fol.padEnd(22)} ${r.posts} posts`)
  }

  const okCount   = results.filter(r => r.ok).length
  const totalPosts = results.reduce((s, r) => s + r.posts, 0)
  console.log(`\n  Total: ${okCount}/${targets.length} candidatos OK | ${totalPosts} posts guardados`)

  if (!DRY_RUN) {
    console.log("\n  Verificá en Neon:")
    console.log("  SELECT candidate_id, COUNT(*) FROM mentions WHERE source_layer = 1 GROUP BY 1;")
  }
  console.log("")
}

main().catch(e => {
  console.error("\n💥 Error fatal:", e)
  process.exit(1)
})
