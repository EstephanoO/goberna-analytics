#!/usr/bin/env tsx
// ─── Script 09: Análisis de sentimiento con Gemini 2.5 Flash Lite ─────────────
// Analiza menciones sin sentimiento y guarda en tabla `sentiment`.
// Solo procesa tweets con contexto peruano (filtra ruido automáticamente).
//
// Uso:
//   npx tsx scripts/09_sentiment.ts                    ← todas (máx 500)
//   npx tsx scripts/09_sentiment.ts rospigliosi        ← un candidato
//   npx tsx scripts/09_sentiment.ts --layer=3          ← solo X/Twitter
//   npx tsx scripts/09_sentiment.ts --layer=6          ← solo FB search
//   npx tsx scripts/09_sentiment.ts --limit=200        ← máximo 200
//   npx tsx scripts/09_sentiment.ts --all-layers       ← todas las capas
//   npx tsx scripts/09_sentiment.ts --dry-run          ← stats sin ejecutar
//
// Capas:
//   1 = FB posts propios
//   3 = X/Twitter (filtra ruido con narrative_tags)
//   4 = TikTok
//   6 = FB search quirúrgico

import * as dotenv from "dotenv"
dotenv.config({ path: ".env.local" })

import { neon } from "@neondatabase/serverless"
import { analyzeBatchGemini, type BatchItem } from "../lib/sentiment/gemini"
import type { SentimentResult } from "../lib/sentiment/prompt"

const DB = neon(process.env.DATABASE_URL!)

const DRY_RUN    = process.argv.includes("--dry-run")
const ALL_LAYERS = process.argv.includes("--all-layers")
const ONLY_ID    = process.argv.slice(2).find(a => !a.startsWith("-"))
const LAYER_ARG  = process.argv.find(a => a.startsWith("--layer="))?.split("=")[1]
const LIMIT_ARG  = process.argv.find(a => a.startsWith("--limit="))?.split("=")[1]

const SOURCE_LAYER  = LAYER_ARG ? parseInt(LAYER_ARG) : null
const MAX_MENTIONS  = LIMIT_ARG ? parseInt(LIMIT_ARG) : 500

const CANDIDATE_NAMES: Record<string, string> = {
  bustamante:  "Ernesto Bustamante",
  rospigliosi: "Fernando Rospigliosi",
  barbaran:    "Rosangella Barbarán",
  vflores:     "Víctor Flores",
  mtorres:     "Miguel Torres",
  pjuarez:     "Patricia Juárez",
  amunante:    "Alejandro Muñante",
  nyarrow:     "Norma Yarrow",
  jferia:      "José Feria",
  sbazan:      "Sigrid Bazán",
  fp_partido:  "Fuerza Popular",
}

const LAYER_NAMES: Record<number, string> = {
  1: "FB propios",
  3: "X/Twitter",
  4: "TikTok",
  6: "FB Search",
}

const log  = (m: string) => console.log(`  ${m}`)
const ok   = (m: string) => console.log(`  ✅ ${m}`)
const warn = (m: string) => console.log(`  ⚠️  ${m}`)

async function main() {
  console.log("\n🧠 Script 09 — Sentimiento Gemini 2.5 Flash Lite")
  console.log(`   Modo:    ${DRY_RUN ? "DRY RUN" : "REAL"}`)
  console.log(`   Modelo:  gemini-2.5-flash-lite-preview-06-17`)
  if (ONLY_ID)      console.log(`   Candidato: ${ONLY_ID}`)
  if (SOURCE_LAYER) console.log(`   Layer:   ${SOURCE_LAYER} (${LAYER_NAMES[SOURCE_LAYER] ?? "?"})`)
  console.log(`   Límite:  ${MAX_MENTIONS} menciones por corrida\n`)

  // ─── Cargar menciones sin sentimiento ─────────────────────────────────────
  // Para X/Twitter (layer 3): SOLO procesar tweets con tags de relevancia confirmada
  //   → relevance:direct_mention OR relevance:peru_political
  //   → También los sin_clasificar (Gemini decidirá con su campo confidence)
  //   → EXCLUIR todo noise:* (irrelevant, extraregional, naranja_ambiguous, off_topic)
  // Para otras capas (1, 4, 6): todo es relevante (sin filtro de tags)
  const allRows = SOURCE_LAYER
    ? (ONLY_ID
        ? await DB`
            SELECT m.id::text AS id, m.candidate_id, m.text, m.source_layer
            FROM mentions m LEFT JOIN sentiment s ON s.mention_id = m.id
            WHERE s.id IS NULL AND m.text IS NOT NULL AND LENGTH(m.text) > 20
              AND m.source_layer = ${SOURCE_LAYER}
              AND m.candidate_id = ${ONLY_ID}
              AND (m.source_layer != 3
                   OR m.narrative_tags IS NULL
                   OR NOT (m.narrative_tags @> ARRAY['noise:extraregional']))
            ORDER BY CASE
              WHEN m.narrative_tags @> ARRAY['peru:confirmed'] THEN 0
              ELSE 1 END,
              m.published_at DESC
            LIMIT ${MAX_MENTIONS}
          `
        : await DB`
            SELECT m.id::text AS id, m.candidate_id, m.text, m.source_layer
            FROM mentions m LEFT JOIN sentiment s ON s.mention_id = m.id
            WHERE s.id IS NULL AND m.text IS NOT NULL AND LENGTH(m.text) > 20
              AND m.source_layer = ${SOURCE_LAYER}
              AND (m.source_layer != 3
                   OR m.narrative_tags IS NULL
                   OR NOT (m.narrative_tags @> ARRAY['noise:extraregional']))
            ORDER BY CASE
              WHEN m.narrative_tags @> ARRAY['peru:confirmed'] THEN 0
              ELSE 1 END,
              m.published_at DESC
            LIMIT ${MAX_MENTIONS}
          `)
    : (ONLY_ID
        ? await DB`
            SELECT m.id::text AS id, m.candidate_id, m.text, m.source_layer
            FROM mentions m LEFT JOIN sentiment s ON s.mention_id = m.id
            WHERE s.id IS NULL AND m.text IS NOT NULL AND LENGTH(m.text) > 20
              AND m.candidate_id = ${ONLY_ID}
              AND m.source_layer IN (1, 3, 4, 6)
              AND (m.source_layer != 3
                   OR m.narrative_tags IS NULL
                   OR NOT (m.narrative_tags @> ARRAY['noise:extraregional']))
            ORDER BY CASE
              WHEN m.narrative_tags @> ARRAY['peru:confirmed'] THEN 0
              ELSE 1 END,
              m.published_at DESC
            LIMIT ${MAX_MENTIONS}
          `
        : await DB`
            SELECT m.id::text AS id, m.candidate_id, m.text, m.source_layer
            FROM mentions m LEFT JOIN sentiment s ON s.mention_id = m.id
            WHERE s.id IS NULL AND m.text IS NOT NULL AND LENGTH(m.text) > 20
              AND m.source_layer IN (1, 3, 4, 6)
              AND (m.source_layer != 3
                   OR m.narrative_tags IS NULL
                   OR NOT (m.narrative_tags @> ARRAY['noise:extraregional']))
            ORDER BY CASE
              WHEN m.narrative_tags @> ARRAY['peru:confirmed'] THEN 0
              ELSE 1 END,
              m.published_at DESC
            LIMIT ${MAX_MENTIONS}
          `)

  const rows = allRows

  if (!rows.length) {
    console.log("✅ No hay menciones pendientes de análisis (con los filtros aplicados).")
    return
  }

  // Estadísticas previas
  console.log(`📋 Menciones a analizar: ${rows.length}`)
  const byLayer: Record<string, number> = {}
  const byCand:  Record<string, number> = {}
  for (const r of rows) {
    const l = String(r.source_layer)
    const c = r.candidate_id as string
    byLayer[l] = (byLayer[l] ?? 0) + 1
    byCand[c]  = (byCand[c] ?? 0) + 1
  }
  log("Por capa:")
  for (const [l, n] of Object.entries(byLayer)) log(`  Layer ${l} (${LAYER_NAMES[Number(l)] ?? "?"}): ${n}`)
  log("Por candidato:")
  for (const [c, n] of Object.entries(byCand).sort((a,b) => b[1]-a[1])) log(`  ${c}: ${n}`)

  if (DRY_RUN) {
    console.log("\n[dry-run] No se ejecutará análisis real.")
    return
  }

  // ─── Batch analysis ───────────────────────────────────────────────────────
  const items: BatchItem[] = rows.map(r => ({
    mentionId:     r.id as string,
    candidateName: CANDIDATE_NAMES[r.candidate_id as string] ?? r.candidate_id as string,
    text:          r.text as string,
  }))

  console.log("\n🔄 Analizando con Gemini...\n")

  let lastPct = -1
  const results = await analyzeBatchGemini(items, (done, total, errors) => {
    const pct = Math.floor(done / total * 100)
    if (pct >= lastPct + 10) {
      log(`${pct}% (${done}/${total}) · errores: ${errors}`)
      lastPct = pct
    }
  })

  // ─── Guardar resultados ───────────────────────────────────────────────────
  console.log(`\n💾 Guardando ${results.size} resultados en DB...`)

  let saved = 0, failed = 0

  for (const [mentionId, result] of results) {
    const s = result as SentimentResult
    try {
      await DB`
        INSERT INTO sentiment (
          mention_id, tone, topic, narrative, detected_entity,
          author_profile, intensity, confidence, key_phrase, model
        ) VALUES (
          ${mentionId}::uuid,
          ${s.tone},
          ${s.topic},
          ${s.narrative ?? 'otro'},
          ${s.detected_entity ?? 'otro'},
          ${s.author_profile},
          ${s.intensity},
          ${s.confidence},
          ${s.key_phrase},
          'gemini-2.5-flash-lite'
        )
        ON CONFLICT (mention_id) DO UPDATE
          SET tone            = EXCLUDED.tone,
              topic           = EXCLUDED.topic,
              narrative       = EXCLUDED.narrative,
              detected_entity = EXCLUDED.detected_entity,
              author_profile  = EXCLUDED.author_profile,
              intensity       = EXCLUDED.intensity,
              confidence      = EXCLUDED.confidence,
              key_phrase      = EXCLUDED.key_phrase,
              model           = EXCLUDED.model,
              processed_at    = NOW()
      `
      saved++
    } catch (e: unknown) {
      warn(`Error guardando ${mentionId}: ${e}`)
      failed++
    }
  }

  // ─── Resumen final ────────────────────────────────────────────────────────
  console.log("\n═══════════════════════════════════════════")
  console.log("📊 RESUMEN SENTIMIENTO")
  console.log("═══════════════════════════════════════════")
  ok(`${saved} sentimientos guardados`)
  if (failed > 0)  warn(`${failed} fallaron al guardar`)
  if (rows.length - results.size > 0)
    warn(`${rows.length - results.size} sin respuesta de Gemini`)

  // Stats de distribución de tono
  const tones: Record<string, number> = {}
  for (const r of results.values()) {
    tones[r.tone] = (tones[r.tone] ?? 0) + 1
  }
  console.log("\n  Distribución de tono:")
  for (const [t, n] of Object.entries(tones).sort((a,b)=>b[1]-a[1])) {
    const emoji = { favorable: "💚", neutro: "⚪", critico: "🟡", hostil: "🔴" }[t] ?? "❓"
    log(`  ${emoji} ${t}: ${n} (${Math.round(n/saved*100)}%)`)
  }

  console.log("\n  Verificá distribución completa:")
  console.log("  SELECT c.name, s.tone, COUNT(*)")
  console.log("  FROM sentiment s JOIN mentions m ON m.id = s.mention_id JOIN candidates c ON c.id = m.candidate_id")
  console.log("  GROUP BY 1, 2 ORDER BY 1, COUNT(*) DESC;\n")
}

main().catch(e => { console.error("💥", e); process.exit(1) })
