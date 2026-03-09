#!/usr/bin/env tsx
// ─── Verifica que el setup esté correcto antes de arrancar ───────────────────
// Uso: npx tsx scripts/00_check_setup.ts

import * as dotenv from "dotenv"
dotenv.config({ path: ".env.local" })

import { neon } from "@neondatabase/serverless"
import { CANDIDATES, PENDING_VERIFICATION } from "../lib/candidates"

async function main() {
  console.log("\n🔍 Verificando setup...\n")

  // ── 1. Variables de entorno ───────────────────────────────────────────────
  const vars = ["DATABASE_URL", "APIFY_TOKEN", "OPENAI_API_KEY"]
  let envOk = true
  for (const v of vars) {
    const ok = !!process.env[v]
    console.log(`  ${ok ? "✅" : "❌"} ${v}`)
    if (!ok) envOk = false
  }

  if (!envOk) {
    console.error("\n❌ Completá las variables de entorno en .env.local antes de continuar.\n")
    process.exit(1)
  }

  // ── 2. Conexión a Neon ────────────────────────────────────────────────────
  console.log("\n📡 Conectando a Neon...")
  try {
    const sql = neon(process.env.DATABASE_URL!)
    const rows = await sql`SELECT COUNT(*) as total FROM candidates`
    console.log(`  ✅ Neon OK — ${rows[0].total} candidatos en DB`)
  } catch (err) {
    console.error("  ❌ Error conectando a Neon:", err)
    process.exit(1)
  }

  // ── 3. Estado de candidatos ───────────────────────────────────────────────
  console.log("\n👥 Candidatos cargados:")
  for (const c of CANDIDATES) {
    const scrappable = c.accounts.filter((a) => !a.pendingVerification)
    const pending    = c.accounts.filter((a) => a.pendingVerification)
    console.log(`  ${pending.length > 0 ? "⚠️ " : "✅"} ${c.name} (${c.partyShort}) — ${scrappable.length} cuenta(s) lista(s)${pending.length > 0 ? `, ${pending.length} pendiente(s)` : ""}`)
  }

  // ── 4. URLs pendientes de verificar ──────────────────────────────────────
  if (PENDING_VERIFICATION.length > 0) {
    console.log("\n⚠️  URLs PENDIENTES DE VERIFICAR (no se scrapeará hasta confirmar):")
    for (const p of PENDING_VERIFICATION) {
      console.log(`  → ${p.candidate} / ${p.platform}: ${p.url}`)
    }
  }

  // ── 5. Seguidores manuales cargados ──────────────────────────────────────
  console.log("\n📊 Snapshots de seguidores en DB:")
  const sql = neon(process.env.DATABASE_URL!)
  const snaps = await sql`
    SELECT c.name, fs.platform, fs.followers, fs.snapshot_date
    FROM followers_snapshot fs
    JOIN candidates c ON c.id = fs.candidate_id
    ORDER BY fs.snapshot_date DESC
  `
  if (snaps.length === 0) {
    console.log("  (ninguno aún)")
  } else {
    for (const s of snaps) {
      console.log(`  📌 ${s.name} / ${s.platform}: ${s.followers?.toLocaleString()} seguidores (${s.snapshot_date})`)
    }
  }

  console.log("\n✅ Setup verificado. Podés arrancar con los scripts de scraping.\n")
  console.log("Próximos pasos:")
  console.log("  npx tsx scripts/01_scrape_owned.ts    ← páginas oficiales")
  console.log("  npx tsx scripts/02_scrape_press.ts    ← prensa digital")
  console.log("  npx tsx scripts/03_scrape_x.ts        ← Twitter menciones")
  console.log("  npx tsx scripts/04_scrape_tiktok.ts   ← TikTok")
  console.log("  npx tsx scripts/05_scrape_ig.ts       ← Instagram\n")
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
