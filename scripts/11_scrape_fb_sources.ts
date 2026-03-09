#!/usr/bin/env tsx
// ─── Script 11: Páginas FB de medios curadas (social listening) ───────────────
// Scrapea posts de las 12 páginas de medios/noticias
// y los guarda en mentions con source_id + keyword_matched (nombre del candidato detectado)
//
// Uso:
//   npx tsx scripts/11_scrape_fb_sources.ts              ← todas las fuentes
//   npx tsx scripts/11_scrape_fb_sources.ts "RPP Noticias" ← solo una
//   npx tsx scripts/11_scrape_fb_sources.ts --dry-run

import * as dotenv from "dotenv"
dotenv.config({ path: ".env.local" })

import { neon } from "@neondatabase/serverless"
import { ApifyClient } from "apify-client"

const DB    = neon(process.env.DATABASE_URL!)
const apify = new ApifyClient({ token: process.env.APIFY_TOKEN! })

const DRY_RUN  = process.argv.includes("--dry-run")
const ONLY_SRC = process.argv.slice(2).find(a => !a.startsWith("-"))

// 3 meses hacia atrás desde hoy
const DATE_FROM = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
const DATE_TO   = new Date().toISOString().split("T")[0]
const MAX_POSTS = 200  // por página — 3 meses de actividad

// Keywords por candidato para detectar de qué candidato habla cada post
const CANDIDATE_KEYWORDS: Record<string, string[]> = {
  bustamante:  ["Bustamante", "Bustamante Donayre", "Ernesto Bustamante"],
  rospigliosi: ["Rospigliosi", "Fernando Rospigliosi", "Rospifujimori"],
  barbaran:    ["Barbaran", "Barbarán", "Rosangella", "Rosangella Barbaran"],
  vflores:     ["Victor Flores", "Flores Ruiz", "VictorFloresRZ"],
  mtorres:     ["Miguel Torres", "Miki Torres", "mikitorresfp"],
  pjuarez:     ["Patricia Juarez", "Patricia Juárez"],
  amunante:    ["Munante", "Muñante", "Alejo Munante", "AlejoMunante"],
  nyarrow:     ["Norma Yarrow", "normayarrow"],
  jferia:      ["Jose Feria", "Feria Madrid", "Pepe Feria", "pepeferia"],
  sbazan:      ["Sigrid Bazan", "Sigrid Bazán"],
  // Partido
  fp_partido:  ["Fuerza Popular", "fujimorismo", "mafia naranja", "fujitrolls",
                "bancada naranja", "keikistas", "naranjas", "FujimorismoNuncaMas",
                "KeikoNuncaMas", "fujis", "naranjitas"],
}

function detectCandidates(text: string): string[] {
  if (!text) return []
  const lower = text.toLowerCase()
  const found: string[] = []
  for (const [candidateId, keywords] of Object.entries(CANDIDATE_KEYWORDS)) {
    if (keywords.some(k => lower.includes(k.toLowerCase()))) {
      found.push(candidateId)
    }
  }
  return found
}

interface FbPost {
  url?:       string
  text?:      string
  time?:      string
  timestamp?: string
  date?:      string
  likes?:     number
  comments?:  number
  shares?:    number
  pageName?:  string
  pageUrl?:   string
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

async function scrapeSource(sourceId: string, sourceName: string, fbUrl: string): Promise<number> {
  log(`Scrapeando: ${sourceName} (${fbUrl})`)

  if (DRY_RUN) {
    log("[dry-run] saltando Apify")
    return 0
  }

  const run = await apify.actor("apify/facebook-posts-scraper").call(
    { startUrls: [{ url: fbUrl }], resultsLimit: MAX_POSTS },
    { timeout: 300, memory: 1024 }
  )

  const { items } = await apify.dataset<FbPost>(run.defaultDatasetId).listItems()

  if (!items.length) {
    warn("Sin posts")
    return 0
  }

  // Filtrar por rango de fechas (el actor no filtra bien, lo hacemos nosotros)
  const from = new Date(DATE_FROM).getTime()
  const to   = new Date(DATE_TO + "T23:59:59Z").getTime()

  let saved = 0
  for (const post of items) {
    const publishedAt = parseDate(post.time ?? post.timestamp ?? post.date)
    if (!publishedAt) continue

    const ts = new Date(publishedAt).getTime()
    if (ts < from || ts > to) continue

    const text       = post.text ?? null
    const candidates = detectCandidates(text ?? "")

    // Si no menciona a nadie relevante, igual guardamos como contexto general de la fuente
    // pero lo marcamos sin candidato (candidate_id = 'fp_partido' si menciona FP, sino skip)
    if (!candidates.length) continue

    // Guardar una fila por cada candidato mencionado
    for (const candidateId of candidates) {
      // Normalizar: fp_partido no es un candidato real — lo guardamos con candidate_id del partido
      // Usamos "bustamante" como proxy del partido FP para análisis de contexto
      // En realidad para menciones de partido puro no hay FK válida, skip por ahora
      if (candidateId === "fp_partido") continue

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
            'media_post',
            'facebook',
            ${text},
            ${post.pageName ?? sourceName},
            'media',
            ${post.url ?? null},
            ${publishedAt},
            ${post.likes    ?? 0},
            ${post.comments ?? 0},
            ${post.shares   ?? 0},
            ${sourceId},
            ${candidates.join(",")},
            ${JSON.stringify(post)}
          )
          ON CONFLICT DO NOTHING
        `
        saved++
      } catch (e) {
        warn(`Error guardando post: ${e}`)
      }
    }
  }

  ok(`${saved} menciones guardadas de ${items.length} posts (${DATE_FROM} → ${DATE_TO})`)
  return saved
}

async function main() {
  console.log("\n📰 Script 11 — Páginas FB de medios (social listening)")
  console.log(`   Modo: ${DRY_RUN ? "DRY RUN" : "REAL"}`)
  console.log(`   Período: ${DATE_FROM} → ${DATE_TO}\n`)

  // Cargar fuentes activas de FB tipo media
  const sources = await DB`
    SELECT id::text, name, url
    FROM sources
    WHERE platform = 'facebook'
      AND type = 'media'
      AND active = true
      AND url IS NOT NULL
    ORDER BY priority ASC, name ASC
  `

  const targets = ONLY_SRC
    ? sources.filter(s => s.name === ONLY_SRC)
    : sources

  if (!targets.length) {
    console.log("❌ No hay fuentes FB activas en la DB")
    process.exit(1)
  }

  console.log(`🎯 Fuentes a procesar: ${targets.length}\n`)

  let totalSaved = 0

  for (let i = 0; i < targets.length; i++) {
    const src = targets[i]
    console.log(`─────────────────────────────────────────`)
    console.log(`[${i + 1}/${targets.length}] ${src.name}`)

    try {
      const saved = await scrapeSource(src.id as string, src.name as string, src.url as string)
      totalSaved += saved
    } catch (e) {
      err(`Falló ${src.name}: ${e}`)
    }

    if (i < targets.length - 1) {
      log("⏳ Pausa 5s...")
      await sleep(5_000)
    }
  }

  console.log("\n═══════════════════════════════════════════")
  console.log(`📊 RESUMEN: ${totalSaved} menciones guardadas`)
  console.log("═══════════════════════════════════════════")
  console.log(`\n  Verificá:\n  SELECT candidate_id, COUNT(*) FROM mentions WHERE source_layer = 6 GROUP BY 1;\n`)
}

main().catch(e => { console.error("💥", e); process.exit(1) })
