#!/usr/bin/env tsx
// ─── Script 16: Limpieza de ruido en menciones X/Twitter ──────────────────────
// Marca con is_noise=true los tweets que no tienen contexto peruano real.
// El dashboard y el sentimiento usarán WHERE is_noise = false (o IS NULL).
//
// Estrategia de detección de ruido:
//   - Si el texto NO contiene ningún marcador peruano → ruido
//   - Se guarda en campo `narrative_tags` con tag "noise:extraregional"
//
// Uso:
//   npx tsx scripts/16_clean_x_noise.ts             ← analiza todo
//   npx tsx scripts/16_clean_x_noise.ts rospigliosi ← solo un candidato
//   npx tsx scripts/16_clean_x_noise.ts --dry-run   ← muestra stats sin modificar

import * as dotenv from "dotenv"
dotenv.config({ path: ".env.local" })

import { neon } from "@neondatabase/serverless"

const DB      = neon(process.env.DATABASE_URL!)
const DRY_RUN = process.argv.includes("--dry-run")
const ONLY_ID = process.argv.slice(2).find(a => !a.startsWith("-"))

// ─── Señales de contexto peruano ─────────────────────────────────────────────
// Si el tweet contiene ALGUNA de estas → señal peruana → NO es ruido
const PERU_SIGNALS = [
  // País y ciudad
  "peru", "perú", "peruano", "peruana", "peruanos", "peruanas",
  "lima", "arequipa", "cusco", "trujillo", "chiclayo", "piura",
  // Instituciones
  "congreso", "congresista", "parlamento", "parlamentario",
  "ministerio", "premier", "presidente peru",
  "sunedu", "minedu", "minsa", "pnp", "sunat", "indecopi",
  "fiscalía", "fiscalia", "poder judicial", "tribunal constitucional",
  // Política peruana
  "fujimori", "fujimorismo", "fuerza popular", "keiko",
  "boluarte", "vizcarra", "castillo", "acción popular",
  "renovacion popular", "juntos por el peru", "cambio democratico",
  "alianza para el progreso", "somos peru",
  "bancada", "bancada naranja", "mafia naranja",
  // Términos locales
  "caviar", "terruco", "pituco", "provinciano",
  "chofer", "huacho", "serrano", "cholo",
  // Medios peruanos
  "rpp", "canal n", "america tv", "atv", "panamericana",
  "el comercio", "peru21", "la republica", "gestion", "el buho",
  "willax", "latina", "exitosa",
  // Candidatos propios (si se mencionan entre sí)
  "rospigliosi", "barbarán", "barbaran", "bustamante donayre",
  "patricia juarez", "patricia juárez", "miguel torres fp",
  "norma yarrow", "alejandro muñante", "alejandro munante",
  "jose feria", "sigrid bazan", "sigrid bazán",
  // Hashtags locales
  "#peru", "#perú", "#congreso", "#lima",
]

// ─── Señales de ruido explícito (content claramente no peruano) ──────────────
// Si contiene estas Y NO tiene señales peruanas → confirmado ruido
const NOISE_SIGNALS = [
  // Colombia
  "colombia", "colombiano", "bogotá", "bogota", "medellín", "medellin",
  "norte de santander", "santander", "abrego", "barranquilla", "cali",
  "petro", "uribe", "duque", "pastrana", "gustavo petro",
  // Argentina
  "argentina", "argentino", "buenos aires", "milei", "cristina",
  "macri", "kirchner", "peronismo", "menemismo",
  // México
  "mexico", "méxico", "sheinbaum", "amlo", "claudia sheinbaum",
  "cdmx", "monterrey", "guadalajara", "jalisco", "oaxaca",
  "cantón", "feria del cantón",
  // Venezuela
  "venezuela", "venezolano", "maduro", "chavez", "caracas",
  // Chile
  "chile", "chileno", "santiago", "boric", "piñera",
  // España
  "españa", "español", "madrid", "barcelona", "vox", "pp español",
  "psoe", "podemos spain",
  // Irán / contexto no LATAM
  "iran", "irán", "israel", "gaza", "ucrania", "rusia", "trump",
  // Jerga no peruana específica
  "pinche", "güey", "morro", "cantón",  // México
  "parcero", "pilo",                     // Colombia
  "pibe", "boludo", "che ",             // Argentina
]

function classifyTweet(text: string): "peru" | "noise" | "unclear" {
  if (!text) return "unclear"
  const lower = text.toLowerCase()

  // ¿Tiene señal peruana?
  const hasPeruSignal = PERU_SIGNALS.some(s => lower.includes(s))
  if (hasPeruSignal) return "peru"

  // ¿Tiene señal explícita de otro país?
  const hasNoiseSignal = NOISE_SIGNALS.some(s => lower.includes(s))
  if (hasNoiseSignal) return "noise"

  // Sin señal de ningún tipo → unclear (no marcamos como ruido por defecto)
  return "unclear"
}

async function main() {
  console.log("\n🧹 Script 16 — Limpieza de ruido en X/Twitter")
  console.log(`   Modo: ${DRY_RUN ? "DRY RUN (solo stats)" : "REAL (actualiza DB)"}`)
  if (ONLY_ID) console.log(`   Candidato: ${ONLY_ID}`)

  // Cargar todas las menciones X sin clasificar aún
  const rows = ONLY_ID
    ? await DB`
        SELECT id::text, candidate_id, text, narrative_tags as tags
        FROM mentions
        WHERE source_layer = 3 AND text IS NOT NULL AND candidate_id = ${ONLY_ID}
        ORDER BY published_at DESC
      `
    : await DB`
        SELECT id::text, candidate_id, text, narrative_tags as tags
        FROM mentions
        WHERE source_layer = 3 AND text IS NOT NULL
        ORDER BY candidate_id, published_at DESC
      `

  console.log(`\n📋 Total menciones X a analizar: ${rows.length}\n`)

  // Clasificar
  const stats: Record<string, { peru: number; noise: number; unclear: number }> = {}
  const toMarkNoise: string[]  = []
  const toMarkPeru:  string[]  = []

  for (const row of rows) {
    const cid    = row.candidate_id as string
    const text   = row.text as string
    const result = classifyTweet(text)

    if (!stats[cid]) stats[cid] = { peru: 0, noise: 0, unclear: 0 }
    stats[cid][result]++

    if (result === "noise")  toMarkNoise.push(row.id as string)
    if (result === "peru")   toMarkPeru.push(row.id as string)
  }

  // Mostrar estadísticas
  console.log("📊 Clasificación por candidato:")
  console.log("─".repeat(65))
  console.log("  Candidato       │ Perú  │ Ruido │ Unclear │ Total │ % Útil")
  console.log("─".repeat(65))

  let grandPeru = 0, grandNoise = 0, grandUnclear = 0
  for (const [cid, s] of Object.entries(stats).sort((a,b) => (b[1].peru + b[1].unclear) - (a[1].peru + a[1].unclear))) {
    const total   = s.peru + s.noise + s.unclear
    const pctUtil = Math.round((s.peru + s.unclear) / total * 100)
    console.log(`  ${cid.padEnd(15)} │ ${String(s.peru).padStart(5)} │ ${String(s.noise).padStart(5)} │ ${String(s.unclear).padStart(7)} │ ${String(total).padStart(5)} │ ${pctUtil}%`)
    grandPeru    += s.peru
    grandNoise   += s.noise
    grandUnclear += s.unclear
  }
  console.log("─".repeat(65))
  const grandTotal = grandPeru + grandNoise + grandUnclear
  console.log(`  ${"TOTAL".padEnd(15)} │ ${String(grandPeru).padStart(5)} │ ${String(grandNoise).padStart(5)} │ ${String(grandUnclear).padStart(7)} │ ${String(grandTotal).padStart(5)} │ ${Math.round((grandPeru + grandUnclear)/grandTotal*100)}%`)
  console.log(`\n  → ${toMarkNoise.length} tweets se marcarán como RUIDO`)
  console.log(`  → ${toMarkPeru.length} tweets confirmados con contexto peruano`)

  if (DRY_RUN) {
    console.log("\n[dry-run] No se modificó la DB.")
    return
  }

  // ─── Actualizar DB: marcar ruido ─────────────────────────────────────────
  // Usamos narrative_tags para no alterar el schema. Tag: "noise:extraregional"
  // También guardamos en un campo adicional si existiera. Por ahora usamos tags.

  // Helper: update en lotes usando IN con UUIDs literales en el query
  // narrative_tags es text[] — hay que usar sintaxis de array de Postgres
  async function updateBatch(ids: string[], tag: string): Promise<number> {
    const BATCH = 200  // más chico para evitar queries muy largas
    let updated = 0
    for (let i = 0; i < ids.length; i += BATCH) {
      const batch  = ids.slice(i, i + BATCH)
      // Construir lista de UUIDs como string literal para el IN
      const uuidList = batch.map(id => `'${id}'`).join(",")
      // narrative_tags es text[] — usar array_append, NO concatenar strings
      await DB.query(`
        UPDATE mentions
        SET narrative_tags = CASE
          WHEN narrative_tags IS NULL THEN ARRAY['${tag}']::text[]
          ELSE array_append(narrative_tags, '${tag}')
        END
        WHERE id IN (${uuidList})
          AND (narrative_tags IS NULL OR NOT (narrative_tags @> ARRAY['${tag}']::text[]))
      `)
      updated += batch.length
      if (updated % 1000 === 0) process.stdout.write(`  ${updated}/${ids.length}...\n`)
    }
    return updated
  }

  if (toMarkNoise.length > 0) {
    console.log(`\n💾 Marcando ${toMarkNoise.length} tweets como ruido...`)
    const updated = await updateBatch(toMarkNoise, "noise:extraregional")
    console.log(`  ✅ ${updated} tweets marcados como ruido`)
  }

  if (toMarkPeru.length > 0) {
    console.log(`💾 Marcando ${toMarkPeru.length} tweets como contexto peruano...`)
    const updated = await updateBatch(toMarkPeru, "peru:confirmed")
    console.log(`  ✅ ${updated} tweets confirmados`)
  }

  console.log("\n═══════════════════════════════════════════")
  console.log("✅ Limpieza completada")
  console.log("═══════════════════════════════════════════")
  console.log("\n  Para verificar en dashboard, filtrar WHERE narrative_tags NOT LIKE '%noise%'")
  console.log("  o WHERE narrative_tags IS NULL OR narrative_tags NOT LIKE '%noise%'\n")
}

main().catch(e => { console.error("💥", e); process.exit(1) })
