"use client"

import { useState, useMemo } from "react"
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, Legend, Cell,
  ResponsiveContainer, AreaChart, Area, CartesianGrid, ReferenceLine,
} from "recharts"
import type { DashboardData, Mention } from "@/lib/dashboard-data"
import {
  fmtNum, fmtK, shortName, narLabel, truncate,
  toneColor, toneBorder, engagement, sortCandidates,
  ToneBadge, PlatformBadge, EngagementRow,
} from "../shared/ui"
import { TONE_COLORS, TONE_ORDER, CANDIDATE_ORDER } from "../shared/constants"

// ─── Props ───────────────────────────────────────────────────────────────────

interface PanoramaTabProps {
  data: DashboardData
  onSelectMention: (m: Mention) => void
  onNavigate: (opts: { candidate?: string; narrative?: string; tone?: string }) => void
}

// ─── Custom tooltip for timeline ─────────────────────────────────────────────

function TimelineTooltip({ active, payload, label }: {
  active?: boolean; payload?: Array<{ name: string; value: number; color: string }>; label?: string
}) {
  if (!active || !payload?.length) return null
  const total = payload.reduce((s, p) => s + (p.value ?? 0), 0)
  return (
    <div className="bg-slate-900 text-white rounded-lg px-4 py-3 shadow-xl text-xs border border-slate-700">
      <p className="font-semibold mb-2 text-slate-300">{label}</p>
      <div className="space-y-1">
        {[...payload].reverse().map(p => {
          const pct = total > 0 ? Math.round((p.value / total) * 100) : 0
          return (
            <div key={p.name} className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: p.color }} />
                <span>{p.name}</span>
              </div>
              <span className="tabular-nums font-medium">{fmtNum(p.value)} <span className="text-slate-400">({pct}%)</span></span>
            </div>
          )
        })}
      </div>
      <div className="mt-2 pt-2 border-t border-slate-700 flex justify-between font-semibold">
        <span>Total</span>
        <span className="tabular-nums">{fmtNum(total)}</span>
      </div>
    </div>
  )
}

// ─── Custom tooltip for sentiment bars ───────────────────────────────────────

function SentimentBarTooltip({ active, payload, label }: {
  active?: boolean; payload?: Array<{ name: string; value: number; color: string; payload: Record<string, number> }>; label?: string
}) {
  if (!active || !payload?.length) return null
  const d = payload[0]?.payload
  if (!d) return null
  const total = (d.favorable ?? 0) + (d.neutro ?? 0) + (d.critico ?? 0) + (d.hostil ?? 0)
  return (
    <div className="bg-slate-900 text-white rounded-lg px-4 py-3 shadow-xl text-xs border border-slate-700">
      <p className="font-semibold mb-2">{label}</p>
      {TONE_ORDER.map(t => {
        const v = d[t] ?? 0
        const pct = total > 0 ? Math.round((v / total) * 100) : 0
        return (
          <div key={t} className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: TONE_COLORS[t] }} />
              <span className="capitalize">{t}</span>
            </div>
            <span className="tabular-nums font-medium">{fmtNum(v)} <span className="text-slate-400">({pct}%)</span></span>
          </div>
        )
      })}
      <div className="mt-2 pt-2 border-t border-slate-700 flex justify-between font-semibold">
        <span>Total</span>
        <span className="tabular-nums">{fmtNum(total)}</span>
      </div>
    </div>
  )
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function PanoramaTab({ data, onSelectMention, onNavigate }: PanoramaTabProps) {
  const { candidates, narratives, mentions, timeline, meta } = data
  const [showWeeklyTable, setShowWeeklyTable] = useState(false)

  // ── Bustamante spotlight ──────────────────────────────────────────────────
  const bustamante = useMemo(() => candidates.find(c => c.id === "bustamante"), [candidates])

  // ── Most attacked ─────────────────────────────────────────────────────────
  const mostAttacked = useMemo(() => {
    const eligible = candidates.filter(c => c.sentimentTotal >= 30)
    return eligible.length > 0 ? eligible.reduce((a, b) => (a.hostilPct > b.hostilPct ? a : b)) : null
  }, [candidates])

  // ── Top narrative ─────────────────────────────────────────────────────────
  const topNarrative = narratives[0] ?? null

  // ── Global tone breakdown ─────────────────────────────────────────────────
  const globalTones = useMemo(() => {
    const t = { favorable: 0, neutro: 0, critico: 0, hostil: 0 }
    for (const c of candidates) {
      t.favorable += c.favorable
      t.neutro += c.neutro
      t.critico += c.critico
      t.hostil += c.hostil
    }
    return t
  }, [candidates])

  // ── Sentiment bar chart data — sorted by hostilPct desc ───────────────────
  const sentimentBars = useMemo(() => {
    return candidates
      .filter(c => c.sentimentTotal > 0)
      .sort((a, b) => b.hostilPct - a.hostilPct)
      .map(c => ({
        name: shortName(c.id),
        id: c.id,
        favorable: c.favorable,
        neutro: c.neutro,
        critico: c.critico,
        hostil: c.hostil,
        total: c.sentimentTotal,
        hostilPct: c.hostilPct,
        isBustamante: c.id === "bustamante",
      }))
  }, [candidates])

  // ── Top hostile/critical alerts ────────────────────────────────────────────
  const hostileAlerts = useMemo(() => {
    return mentions
      .filter(m => m.tone === "hostil" || m.tone === "critico")
      .sort((a, b) => engagement(b) - engagement(a))
      .slice(0, 8)
  }, [mentions])

  // ── Weekly summary with deltas ─────────────────────────────────────────────
  const weeklySummary = useMemo(() => {
    return timeline.map((w, i) => {
      const prev = i > 0 ? timeline[i - 1] : null
      return { ...w, delta: prev ? w.hostilPct - prev.hostilPct : 0 }
    })
  }, [timeline])

  // ── Last week vs previous (for trend indicator) ────────────────────────────
  const trend = useMemo(() => {
    if (weeklySummary.length < 2) return null
    const last = weeklySummary[weeklySummary.length - 2] // second to last (last may be partial)
    const prev = weeklySummary[weeklySummary.length - 3]
    if (!last || !prev) return null
    return { current: last.hostilPct, delta: last.hostilPct - prev.hostilPct }
  }, [weeklySummary])

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">

      {/* ══════════════════════════════════════════════════════════════════════
          SECTION 1: Hero KPIs — 4 compact metric cards
          ══════════════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Mentions */}
        <div className="rounded-xl bg-white border border-slate-200 px-5 py-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-100 text-slate-600 text-sm">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" /></svg>
            </span>
            <p className="text-[11px] text-slate-500 uppercase tracking-wider font-medium">Menciones</p>
          </div>
          <p className="text-3xl font-extrabold tabular-nums text-slate-900">{fmtNum(meta.totalMentions)}</p>
          <p className="text-[11px] text-slate-400 mt-1">{meta.totalSentiment > 0 ? `${fmtNum(meta.totalSentiment)} con sentimiento (${Math.round(meta.totalSentiment / meta.totalMentions * 100)}%)` : "Sin sentimiento"}</p>
        </div>

        {/* Hostility rate */}
        <div className="rounded-xl bg-white border border-slate-200 px-5 py-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-red-50 text-red-500 text-sm">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.5 0L4.268 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
            </span>
            <p className="text-[11px] text-slate-500 uppercase tracking-wider font-medium">Hostilidad</p>
          </div>
          <div className="flex items-baseline gap-2">
            <p className="text-3xl font-extrabold tabular-nums text-red-600">{meta.hostilPctGlobal}%</p>
            {trend && (
              <span className={`text-xs font-semibold tabular-nums ${trend.delta > 0 ? "text-red-500" : trend.delta < 0 ? "text-emerald-500" : "text-slate-400"}`}>
                {trend.delta > 0 ? `▲ +${trend.delta}pp` : trend.delta < 0 ? `▼ ${trend.delta}pp` : "—"}
              </span>
            )}
          </div>
          {/* Mini tone bar */}
          <div className="flex h-2 rounded-full overflow-hidden mt-2 bg-slate-100">
            {TONE_ORDER.map(t => {
              const v = globalTones[t]
              const pct = meta.totalSentiment > 0 ? (v / meta.totalSentiment) * 100 : 0
              if (pct < 0.5) return null
              return <div key={t} style={{ width: `${pct}%`, backgroundColor: TONE_COLORS[t] }} />
            })}
          </div>
          <div className="flex items-center gap-3 mt-1.5">
            {TONE_ORDER.map(t => {
              const v = globalTones[t]
              const pct = meta.totalSentiment > 0 ? Math.round((v / meta.totalSentiment) * 100) : 0
              return (
                <span key={t} className="flex items-center gap-1 text-[10px] text-slate-500">
                  <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: TONE_COLORS[t] }} />
                  {pct}%
                </span>
              )
            })}
          </div>
        </div>

        {/* Most attacked */}
        <div className="rounded-xl bg-white border border-slate-200 px-5 py-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-amber-50 text-amber-600 text-sm">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" /><path strokeLinecap="round" strokeLinejoin="round" d="M9.879 16.121A3 3 0 1012.015 11L11 14H9c0 .768.293 1.536.879 2.121z" /></svg>
            </span>
            <p className="text-[11px] text-slate-500 uppercase tracking-wider font-medium">Mas atacado</p>
          </div>
          {mostAttacked ? (
            <>
              <p className="text-xl font-extrabold text-slate-900">{shortName(mostAttacked.id)}</p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs font-bold text-red-600 tabular-nums">{mostAttacked.hostilPct}% hostil</span>
                <span className="text-[11px] text-slate-400">n={fmtNum(mostAttacked.sentimentTotal)}</span>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-400 mt-2">Datos insuficientes</p>
          )}
        </div>

        {/* Dominant narrative */}
        <div className="rounded-xl bg-white border border-slate-200 px-5 py-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-violet-50 text-violet-600 text-sm">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" /></svg>
            </span>
            <p className="text-[11px] text-slate-500 uppercase tracking-wider font-medium">Narrativa #1</p>
          </div>
          {topNarrative ? (
            <>
              <button
                onClick={() => onNavigate({ narrative: topNarrative.narrative })}
                className="text-lg font-extrabold text-slate-900 hover:text-orange-600 transition-colors text-left leading-tight"
              >
                {narLabel(topNarrative.narrative)}
              </button>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs font-medium text-slate-600 tabular-nums">{fmtNum(topNarrative.total)} menciones</span>
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: toneColor(topNarrative.dominantTone) }} />
                <span className="text-[11px] text-slate-400">{topNarrative.dominantTone}</span>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-400 mt-2">Sin datos</p>
          )}
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          SECTION 2: Bustamante Spotlight — client quick view
          ══════════════════════════════════════════════════════════════════ */}
      {bustamante && bustamante.sentimentTotal > 0 && (
        <div className="rounded-xl border-2 border-orange-300 bg-gradient-to-r from-orange-50 via-white to-white p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-orange-500 text-white font-bold text-lg shadow-md">
                EB
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">Ernesto Bustamante</h3>
                  <span className="inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-orange-500 text-white tracking-wide">
                    Cliente
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {fmtNum(bustamante.totalMentions)} menciones · {fmtNum(bustamante.sentimentTotal)} con sentimiento
                </p>
              </div>
            </div>

            <div className="flex items-center gap-6">
              {/* Tone mini-stats */}
              {TONE_ORDER.map(t => {
                const v = bustamante[t]
                const pct = bustamante.sentimentTotal > 0 ? Math.round((v / bustamante.sentimentTotal) * 100) : 0
                return (
                  <button
                    key={t}
                    onClick={() => onNavigate({ candidate: "bustamante", tone: t })}
                    className="text-center group hover:scale-105 transition-transform"
                  >
                    <p className="text-lg font-bold tabular-nums group-hover:underline" style={{ color: TONE_COLORS[t] }}>{pct}%</p>
                    <p className="text-[10px] text-slate-400 capitalize">{t}</p>
                  </button>
                )
              })}
            </div>

            <button
              onClick={() => onNavigate({ candidate: "bustamante" })}
              className="px-4 py-2 rounded-lg bg-orange-500 text-white text-xs font-semibold hover:bg-orange-600 transition-colors shadow-sm whitespace-nowrap"
            >
              Ver menciones →
            </button>
          </div>

          {/* Bustamante top narratives */}
          {bustamante.topNarratives.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-orange-200">
              <span className="text-[10px] text-orange-600 font-semibold uppercase tracking-wider">Narrativas:</span>
              {bustamante.topNarratives.slice(0, 5).map(n => (
                <button
                  key={n.narrative}
                  onClick={() => onNavigate({ candidate: "bustamante", narrative: n.narrative })}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-orange-200 text-[11px] text-slate-700 hover:bg-orange-50 transition-colors"
                >
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: n.hostilPct >= 50 ? "#EF4444" : n.hostilPct >= 25 ? "#F59E0B" : "#10B981" }} />
                  {narLabel(n.narrative)} <span className="text-slate-400 tabular-nums">{n.count}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          SECTION 3: Timeline — stacked area chart
          ══════════════════════════════════════════════════════════════════ */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {/* Header */}
        <div className="px-5 pt-5 pb-0">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-sm font-bold text-slate-900">Evolucion semanal</h3>
            <div className="flex items-center gap-3">
              {TONE_ORDER.map(t => (
                <span key={t} className="flex items-center gap-1 text-[10px] text-slate-500">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: TONE_COLORS[t] }} />
                  <span className="capitalize">{t}</span>
                </span>
              ))}
            </div>
          </div>
          <p className="text-[11px] text-slate-400 mb-3">
            Menciones con sentimiento por semana (ultimos 3 meses). El pico refleja concentracion de datos scrapeados.
          </p>
        </div>

        {/* Chart */}
        {timeline.length > 0 ? (
          <div className="px-2">
            <ResponsiveContainer width="100%" height={320}>
              <AreaChart data={timeline} margin={{ top: 8, right: 16, left: 0, bottom: 24 }}>
                <defs>
                  <linearGradient id="gFav" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity={0.6} />
                    <stop offset="100%" stopColor="#10B981" stopOpacity={0.05} />
                  </linearGradient>
                  <linearGradient id="gNeu" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#94A3B8" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#94A3B8" stopOpacity={0.05} />
                  </linearGradient>
                  <linearGradient id="gCri" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F59E0B" stopOpacity={0.6} />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity={0.05} />
                  </linearGradient>
                  <linearGradient id="gHos" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#EF4444" stopOpacity={0.7} />
                    <stop offset="100%" stopColor="#EF4444" stopOpacity={0.1} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                <XAxis
                  dataKey="weekLabel"
                  tick={{ fontSize: 10, fill: "#94A3B8" }}
                  tickLine={false}
                  axisLine={false}
                  angle={-35}
                  textAnchor="end"
                  height={40}
                  interval={0}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "#94A3B8" }}
                  tickLine={false}
                  axisLine={false}
                  width={45}
                  tickFormatter={(v: number) => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v)}
                />
                <Tooltip content={<TimelineTooltip />} cursor={{ stroke: "#CBD5E1", strokeDasharray: "4 4" }} />
                <Area type="monotone" dataKey="favorable" name="Favorable" stackId="s" stroke="#10B981" strokeWidth={1.5} fill="url(#gFav)" />
                <Area type="monotone" dataKey="neutro" name="Neutro" stackId="s" stroke="#94A3B8" strokeWidth={1.5} fill="url(#gNeu)" />
                <Area type="monotone" dataKey="critico" name="Critico" stackId="s" stroke="#F59E0B" strokeWidth={1.5} fill="url(#gCri)" />
                <Area type="monotone" dataKey="hostil" name="Hostil" stackId="s" stroke="#EF4444" strokeWidth={1.5} fill="url(#gHos)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-[320px] flex items-center justify-center text-sm text-slate-400">Sin datos</div>
        )}

        {/* Collapsible weekly table */}
        {weeklySummary.length > 0 && (
          <div className="border-t border-slate-100">
            <button
              onClick={() => setShowWeeklyTable(p => !p)}
              className="w-full flex items-center justify-between px-5 py-2.5 text-xs text-slate-500 hover:bg-slate-50 transition-colors"
            >
              <span className="font-medium">Detalle semanal</span>
              <svg className={`w-4 h-4 transition-transform ${showWeeklyTable ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {showWeeklyTable && (
              <div className="px-5 pb-4 overflow-x-auto">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-400 uppercase tracking-wider">
                      <th className="py-1.5 text-left font-medium">Semana</th>
                      <th className="py-1.5 text-right font-medium">Total</th>
                      <th className="py-1.5 text-right font-medium">
                        <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />Fav</span>
                      </th>
                      <th className="py-1.5 text-right font-medium">
                        <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-slate-400" />Neu</span>
                      </th>
                      <th className="py-1.5 text-right font-medium">
                        <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-amber-500" />Cri</span>
                      </th>
                      <th className="py-1.5 text-right font-medium">
                        <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-red-500" />Hos</span>
                      </th>
                      <th className="py-1.5 text-right font-medium">%Hos</th>
                      <th className="py-1.5 text-right font-medium">Δ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {weeklySummary.map(w => (
                      <tr key={w.week} className="border-b border-slate-50 hover:bg-slate-50/50">
                        <td className="py-1.5 text-slate-600 font-medium">{w.weekLabel}</td>
                        <td className="py-1.5 text-right tabular-nums font-semibold text-slate-700">{fmtNum(w.total)}</td>
                        <td className="py-1.5 text-right tabular-nums text-emerald-600">{fmtNum(w.favorable)}</td>
                        <td className="py-1.5 text-right tabular-nums text-slate-400">{fmtNum(w.neutro)}</td>
                        <td className="py-1.5 text-right tabular-nums text-amber-600">{fmtNum(w.critico)}</td>
                        <td className="py-1.5 text-right tabular-nums text-red-600">{fmtNum(w.hostil)}</td>
                        <td className="py-1.5 text-right tabular-nums font-semibold">{w.hostilPct}%</td>
                        <td className="py-1.5 text-right tabular-nums">
                          {w.delta > 0 && <span className="text-red-500 font-medium">+{w.delta}</span>}
                          {w.delta < 0 && <span className="text-emerald-500 font-medium">{w.delta}</span>}
                          {w.delta === 0 && <span className="text-slate-300">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          SECTION 4: Sentiment bars + Alerts (side by side)
          ══════════════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">

        {/* ── Sentiment stacked bar chart — 7/12 ─────────────────────── */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-5 pt-5">
            <h3 className="text-sm font-bold text-slate-900 mb-0.5">Perfil tonal por candidato</h3>
            <p className="text-[11px] text-slate-400 mb-4">
              Composicion porcentual del sentimiento. Ordenados por % hostilidad descendente. Click para explorar.
            </p>
          </div>

          {sentimentBars.length > 0 ? (
            <div className="px-2 pb-4">
              <ResponsiveContainer width="100%" height={sentimentBars.length * 38 + 30}>
                <BarChart
                  data={sentimentBars}
                  layout="vertical"
                  margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                  barSize={24}
                >
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={(props: Record<string, unknown>) => {
                      const x = Number(props.x ?? 0)
                      const y = Number(props.y ?? 0)
                      const value = String((props.payload as Record<string, unknown>)?.value ?? "")
                      const item = sentimentBars.find(b => b.name === value)
                      const isBust = item?.isBustamante
                      return (
                        <text x={x} y={y} dy={4} textAnchor="end" fontSize={11} fill={isBust ? "#EA580C" : "#334155"} fontWeight={isBust ? 700 : 500}>
                          {isBust ? `★ ${value}` : value}
                        </text>
                      )
                    }}
                    tickLine={false}
                    axisLine={false}
                    width={100}
                  />
                  <Tooltip content={<SentimentBarTooltip />} cursor={{ fill: "#F8FAFC" }} />
                  <Bar dataKey="favorable" name="Favorable" stackId="a" fill={TONE_COLORS.favorable} radius={[0, 0, 0, 0]}
                    onClick={(d) => d?.id && onNavigate({ candidate: d.id, tone: "favorable" })}
                    className="cursor-pointer"
                  />
                  <Bar dataKey="neutro" name="Neutro" stackId="a" fill={TONE_COLORS.neutro}
                    onClick={(d) => d?.id && onNavigate({ candidate: d.id, tone: "neutro" })}
                    className="cursor-pointer"
                  />
                  <Bar dataKey="critico" name="Critico" stackId="a" fill={TONE_COLORS.critico}
                    onClick={(d) => d?.id && onNavigate({ candidate: d.id, tone: "critico" })}
                    className="cursor-pointer"
                  />
                  <Bar dataKey="hostil" name="Hostil" stackId="a" fill={TONE_COLORS.hostil} radius={[0, 4, 4, 0]}
                    onClick={(d) => d?.id && onNavigate({ candidate: d.id, tone: "hostil" })}
                    className="cursor-pointer"
                  />
                </BarChart>
              </ResponsiveContainer>

              {/* Custom inline legend */}
              <div className="flex items-center justify-center gap-4 mt-2 px-5">
                {TONE_ORDER.map(t => (
                  <span key={t} className="flex items-center gap-1.5 text-[10px] text-slate-500">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: TONE_COLORS[t] }} />
                    <span className="capitalize">{t}</span>
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-40 flex items-center justify-center text-sm text-slate-400">Sin datos</div>
          )}
        </div>

        {/* ── Alerts — 5/12 ───────────────────────────────────────────── */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 pt-5 pb-3">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="flex items-center justify-center w-6 h-6 rounded-md bg-red-50 text-red-500">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6 6 0 00-5-5.917V5a1 1 0 10-2 0v.083A6 6 0 006 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
              </span>
              <h3 className="text-sm font-bold text-slate-900">Alertas de impacto</h3>
            </div>
            <p className="text-[11px] text-slate-400">Top menciones hostiles/criticas por engagement</p>
          </div>

          <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-1.5 max-h-[520px]">
            {hostileAlerts.map((m, idx) => (
              <button
                key={m.id}
                onClick={() => onSelectMention(m)}
                className={`w-full text-left rounded-lg border-l-[3px] ${toneBorder(m.tone)} bg-slate-50/80 hover:bg-white hover:shadow-md p-3 transition-all group`}
              >
                <div className="flex items-start gap-2.5">
                  {/* Rank number */}
                  <span className="flex-shrink-0 w-5 h-5 rounded-full bg-slate-200/80 text-slate-500 text-[10px] font-bold flex items-center justify-center mt-0.5 group-hover:bg-slate-300">
                    {idx + 1}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 mb-1">
                      <ToneBadge tone={m.tone} />
                      <PlatformBadge platform={m.platform} />
                      <span className="text-[10px] text-slate-400 ml-auto font-medium">{shortName(m.candidateId)}</span>
                    </div>

                    {m.keyPhrase && (
                      <p className="text-[11px] font-semibold text-slate-700 leading-snug mb-0.5">
                        &ldquo;{truncate(m.keyPhrase, 70)}&rdquo;
                      </p>
                    )}

                    {m.text && !m.keyPhrase && (
                      <p className="text-[11px] text-slate-500 leading-snug mb-0.5">
                        {truncate(m.text, 100)}
                      </p>
                    )}

                    <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-1">
                      {m.likes > 0 && <span>{fmtK(m.likes)} likes</span>}
                      {m.comments > 0 && <span>{fmtK(m.comments)} com.</span>}
                      {m.shares > 0 && <span>{fmtK(m.shares)} shares</span>}
                    </div>
                  </div>
                </div>
              </button>
            ))}

            {hostileAlerts.length === 0 && (
              <div className="h-40 flex items-center justify-center text-sm text-slate-400">Sin alertas</div>
            )}
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          SECTION 5: Quick narrative glance (top 5)
          ══════════════════════════════════════════════════════════════════ */}
      {narratives.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Narrativas principales</h3>
              <p className="text-[11px] text-slate-400">Top 5 por volumen. Click para explorar en detalle.</p>
            </div>
            <button
              onClick={() => onNavigate({})}
              className="text-xs text-slate-500 hover:text-slate-800 transition-colors font-medium"
            >
              Ver todas →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            {narratives.slice(0, 5).map((n, i) => {
              const maxTotal = narratives[0].total
              const pct = maxTotal > 0 ? (n.total / maxTotal) * 100 : 0
              return (
                <button
                  key={n.narrative}
                  onClick={() => onNavigate({ narrative: n.narrative })}
                  className="rounded-lg border border-slate-100 bg-slate-50/50 hover:bg-white hover:shadow-md p-3 transition-all text-left group"
                >
                  <div className="flex items-center gap-1.5 mb-2">
                    <span className="text-[10px] font-bold text-slate-400 tabular-nums">#{i + 1}</span>
                    <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: toneColor(n.dominantTone) }} />
                  </div>
                  <p className="text-xs font-bold text-slate-800 group-hover:text-orange-600 transition-colors leading-tight mb-1.5">
                    {narLabel(n.narrative)}
                  </p>
                  <p className="text-lg font-extrabold tabular-nums text-slate-900">{fmtNum(n.total)}</p>
                  <div className="h-1 rounded-full bg-slate-200 mt-2 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: toneColor(n.dominantTone) }}
                    />
                  </div>
                  {n.topPhrase && (
                    <p className="text-[10px] italic text-slate-400 mt-2 leading-snug line-clamp-2">
                      &ldquo;{truncate(n.topPhrase, 60)}&rdquo;
                    </p>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
