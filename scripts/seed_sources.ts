#!/usr/bin/env tsx
// Seed de fuentes curadas y keywords en la tabla sources
import * as dotenv from "dotenv"
dotenv.config({ path: ".env.local" })
import { neon } from "@neondatabase/serverless"

const sql = neon(process.env.DATABASE_URL!)

const SOURCES = [
  // ── Páginas FB de medios (prioridad 1) ────────────────────────────────────
  { name: "En Jaque Noticias",  platform: "facebook", url: "https://www.facebook.com/EnJaqueNoticias",   type: "media",   alignment: "unknown",  priority: 1, notes: "Medio digital peruano" },
  { name: "El Buho",            platform: "facebook", url: "https://www.facebook.com/ElBuho.pe",         type: "media",   alignment: "unknown",  priority: 1, notes: "Medio digital peruano" },
  { name: "La Encuesta",        platform: "facebook", url: "https://www.facebook.com/laencuestaper",     type: "media",   alignment: "neutral",  priority: 1, notes: "Encuestas y opinion publica" },
  { name: "Politica LR",        platform: "facebook", url: "https://www.facebook.com/PoliticaLR",        type: "media",   alignment: "anti_fp",  priority: 1, notes: "La Republica - seccion politica" },
  { name: "RPP Noticias",       platform: "facebook", url: "https://www.facebook.com/rpp",               type: "media",   alignment: "neutral",  priority: 1, notes: "Radio/TV medio nacional" },
  { name: "El Comercio",        platform: "facebook", url: "https://www.facebook.com/elcomercio.pe",     type: "media",   alignment: "neutral",  priority: 1, notes: "Diario nacional" },
  { name: "Peru21",             platform: "facebook", url: "https://www.facebook.com/peru21",            type: "media",   alignment: "neutral",  priority: 1, notes: "Diario nacional" },
  { name: "Gestion",            platform: "facebook", url: "https://www.facebook.com/GestionPe",         type: "media",   alignment: "neutral",  priority: 2, notes: "Diario economico" },
  { name: "Infobae Peru",       platform: "facebook", url: "https://www.facebook.com/infobae",           type: "media",   alignment: "neutral",  priority: 2, notes: "Medio digital internacional" },
  { name: "Canal N",            platform: "facebook", url: "https://www.facebook.com/CanalNPeru",        type: "media",   alignment: "neutral",  priority: 1, notes: "TV noticias" },
  { name: "ATV Noticias",       platform: "facebook", url: "https://www.facebook.com/ATVNoticias",       type: "media",   alignment: "neutral",  priority: 2, notes: "TV noticias" },
  { name: "America TV",         platform: "facebook", url: "https://www.facebook.com/americatv",         type: "media",   alignment: "neutral",  priority: 2, notes: "TV noticias" },

  // ── Keywords X/Twitter ───────────────────────────────────────────────────
  { name: "X: Bustamante",          platform: "x", url: null, type: "keyword", alignment: "unknown", priority: 1, notes: "Ernesto Bustamante Donayre" },
  { name: "X: Rospigliosi",         platform: "x", url: null, type: "keyword", alignment: "unknown", priority: 1, notes: "Fernando Rospigliosi" },
  { name: "X: Barbaran",            platform: "x", url: null, type: "keyword", alignment: "unknown", priority: 1, notes: "Rosangella Barbaran" },
  { name: "X: Fuerza Popular",      platform: "x", url: null, type: "keyword", alignment: "unknown", priority: 1, notes: "FP como marca" },
  { name: "X: mafia naranja",       platform: "x", url: null, type: "keyword", alignment: "unknown", priority: 1, notes: "Ataque a FP" },
  { name: "X: fujimorismo 2026",    platform: "x", url: null, type: "keyword", alignment: "unknown", priority: 1, notes: "FP contexto electoral" },
  { name: "X: Miguel Torres FP",   platform: "x", url: null, type: "keyword", alignment: "unknown", priority: 2, notes: "Aliado FP" },
  { name: "X: Patricia Juarez FP", platform: "x", url: null, type: "keyword", alignment: "unknown", priority: 2, notes: "Aliada FP" },
  { name: "X: Victor Flores FP",   platform: "x", url: null, type: "keyword", alignment: "unknown", priority: 2, notes: "Aliado FP" },
  { name: "X: Munante",            platform: "x", url: null, type: "keyword", alignment: "unknown", priority: 2, notes: "Enemigo comparativo RP" },
  { name: "X: Sigrid Bazan",       platform: "x", url: null, type: "keyword", alignment: "unknown", priority: 2, notes: "Enemigo comparativo CD" },
  { name: "X: Feria JP",           platform: "x", url: null, type: "keyword", alignment: "unknown", priority: 2, notes: "Enemigo comparativo JP" },

  // ── Keywords TikTok ──────────────────────────────────────────────────────
  { name: "TT: Bustamante",         platform: "tiktok", url: null, type: "keyword", alignment: "unknown", priority: 1, notes: "Ernesto Bustamante Donayre" },
  { name: "TT: Rospigliosi",        platform: "tiktok", url: null, type: "keyword", alignment: "unknown", priority: 1, notes: "Fernando Rospigliosi" },
  { name: "TT: Rosangella",         platform: "tiktok", url: null, type: "keyword", alignment: "unknown", priority: 1, notes: "Rosangella Barbaran" },
  { name: "TT: Fuerza Popular",     platform: "tiktok", url: null, type: "keyword", alignment: "unknown", priority: 1, notes: "FP como marca" },
  { name: "TT: fujimorismo",        platform: "tiktok", url: null, type: "keyword", alignment: "unknown", priority: 1, notes: "FP contexto narrativa" },
]

async function main() {
  console.log("\n🌱 Seed de fuentes curadas\n")
  let inserted = 0

  for (const s of SOURCES) {
    await sql`
      INSERT INTO sources (name, platform, url, type, alignment, priority, notes)
      VALUES (${s.name}, ${s.platform}, ${s.url}, ${s.type}, ${s.alignment}, ${s.priority}, ${s.notes})
      ON CONFLICT DO NOTHING
    `
    inserted++
    console.log(`  ✅ ${s.platform.padEnd(8)} ${s.name}`)
  }

  console.log(`\n  Total: ${inserted} fuentes cargadas`)

  const counts = await sql`
    SELECT platform, type, COUNT(*) FROM sources GROUP BY platform, type ORDER BY platform, type
  `
  console.log("\n  Resumen:")
  for (const r of counts) {
    console.log(`    ${String(r.platform).padEnd(10)} ${String(r.type).padEnd(10)} ${r.count}`)
  }
  console.log("")
}

main().catch(e => { console.error(e); process.exit(1) })
