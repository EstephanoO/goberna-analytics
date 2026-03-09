"use client"

import type { Mention, CandidateStats } from "@/lib/dashboard-data"
import {
  TONE_COLORS, TONE_ORDER, PARTY_COLORS, SHORT_NAMES,
  NARRATIVE_LABELS, TOPIC_LABELS, PLATFORM_ICONS, CANDIDATE_ORDER,
} from "./constants"

// ─── Formatters ──────────────────────────────────────────────────────────────

export function fmtNum(n: number): string {
  return n.toLocaleString("es-PE")
}

export function fmtK(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return String(n)
}

export function fmtDate(iso: string | null): string {
  if (!iso) return "--"
  try {
    return new Date(iso).toLocaleDateString("es-PE", {
      day: "2-digit", month: "short", year: "numeric",
    })
  } catch {
    return iso
  }
}

export function narLabel(key: string): string {
  return NARRATIVE_LABELS[key] ?? key.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())
}

export function topicLabel(key: string): string {
  return TOPIC_LABELS[key] ?? key.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())
}

export function shortName(id: string): string {
  return SHORT_NAMES[id] ?? id
}

export function partyColor(ps: string): string {
  return PARTY_COLORS[ps] ?? "#64748B"
}

export function toneColor(t: string | null): string {
  return TONE_COLORS[t ?? "neutro"] ?? "#94A3B8"
}

export function truncate(s: string | null, max: number): string {
  if (!s) return ""
  return s.length > max ? s.slice(0, max) + "..." : s
}

export function engagement(m: Mention): number {
  return m.likes + m.comments + m.shares
}

export function sortCandidates(candidates: CandidateStats[]): CandidateStats[] {
  const order = new Map(CANDIDATE_ORDER.map((id, i) => [id, i]))
  return [...candidates].sort((a, b) => {
    const ai = order.get(a.id) ?? 99
    const bi = order.get(b.id) ?? 99
    return ai - bi
  })
}

export function intensityDots(n: number | null): string {
  if (n == null) return ""
  const filled = Math.round(n)
  return Array.from({ length: 5 }, (_, i) => (i < filled ? "\u25CF" : "\u25CB")).join("")
}

// ─── Badge Components ────────────────────────────────────────────────────────

function toneBadgeCls(t: string | null): string {
  switch (t) {
    case "hostil": return "bg-red-100 text-red-700"
    case "critico": return "bg-amber-100 text-amber-700"
    case "favorable": return "bg-emerald-100 text-emerald-700"
    default: return "bg-slate-100 text-slate-600"
  }
}

export function toneBorder(t: string | null): string {
  switch (t) {
    case "hostil": return "border-l-red-500"
    case "critico": return "border-l-amber-500"
    case "favorable": return "border-l-emerald-500"
    default: return "border-l-slate-300"
  }
}

export function ToneBadge({ tone }: { tone: string | null }) {
  return (
    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${toneBadgeCls(tone)}`}>
      {tone ?? "sin analisis"}
    </span>
  )
}

export function PlatformBadge({ platform }: { platform: string }) {
  const bg =
    platform === "x" ? "bg-slate-800 text-white" :
    platform === "facebook" ? "bg-blue-600 text-white" :
    platform === "tiktok" ? "bg-slate-900 text-white" :
    platform === "instagram" ? "bg-pink-600 text-white" :
    platform === "youtube" ? "bg-red-600 text-white" :
    platform === "whatsapp" ? "bg-emerald-600 text-white" :
    "bg-slate-200 text-slate-700"
  return (
    <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${bg}`}>
      {PLATFORM_ICONS[platform] ?? platform}
    </span>
  )
}

export function PartyBadge({ partyShort }: { partyShort: string }) {
  return (
    <span
      className="inline-block px-2 py-0.5 rounded text-[10px] font-bold text-white"
      style={{ backgroundColor: partyColor(partyShort) }}
    >
      {partyShort}
    </span>
  )
}

export function EngagementRow({ likes, comments, shares, views }: {
  likes: number; comments: number; shares: number; views: number
}) {
  return (
    <div className="flex items-center gap-3 text-xs text-slate-500">
      {likes > 0 && <span title="Likes">{fmtNum(likes)} likes</span>}
      {comments > 0 && <span title="Comentarios">{fmtNum(comments)} com.</span>}
      {shares > 0 && <span title="Shares">{fmtNum(shares)} shares</span>}
      {views > 0 && <span title="Views">{fmtNum(views)} views</span>}
    </div>
  )
}

// ─── KPI Card ────────────────────────────────────────────────────────────────

export function KpiCard({ label, value, sub, accent }: {
  label: string; value: React.ReactNode; sub?: string
  accent?: "red" | "emerald" | "amber" | "orange" | "slate"
}) {
  const cls =
    accent === "red" ? "text-red-600" :
    accent === "emerald" ? "text-emerald-600" :
    accent === "amber" ? "text-amber-600" :
    accent === "orange" ? "text-orange-600" :
    "text-slate-800"
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
      <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{label}</p>
      <p className={`text-2xl font-bold tabular-nums ${cls}`}>{value}</p>
      {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
    </div>
  )
}

// ─── Mini Tone Bar ───────────────────────────────────────────────────────────

export function MiniToneBar({ c }: { c: CandidateStats }) {
  const total = c.sentimentTotal
  if (total === 0) return <div className="h-3 bg-slate-100 rounded-full" />
  return (
    <div className="flex h-3 rounded-full overflow-hidden">
      {TONE_ORDER.map(t => {
        const val = c[t]
        const pct = (val / total) * 100
        if (pct < 0.5) return null
        return (
          <div
            key={t}
            style={{ width: `${pct}%`, backgroundColor: TONE_COLORS[t] }}
            title={`${t}: ${val} (${Math.round(pct)}%)`}
          />
        )
      })}
    </div>
  )
}

// ─── Heatmap ─────────────────────────────────────────────────────────────────

export function heatColor(hostilPct: number): string {
  if (hostilPct >= 60) return "bg-red-200 text-red-900"
  if (hostilPct >= 40) return "bg-red-100 text-red-800"
  if (hostilPct >= 25) return "bg-amber-100 text-amber-800"
  if (hostilPct >= 10) return "bg-emerald-50 text-emerald-800"
  return "bg-emerald-100 text-emerald-900"
}
