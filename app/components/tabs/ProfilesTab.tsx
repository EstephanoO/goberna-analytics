"use client"

import { useMemo } from "react"
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts"
import type { DashboardData, Mention, CandidateStats, AccountInfo } from "@/lib/dashboard-data"
import {
  fmtNum, fmtK, fmtDate, shortName, narLabel, topicLabel,
  partyColor, toneColor, intensityDots, sortCandidates,
  ToneBadge, PlatformBadge, PartyBadge, MiniToneBar,
} from "../shared/ui"
import {
  TONE_COLORS, TONE_ORDER, PLATFORM_COLORS, PLATFORM_ICONS, CANDIDATE_ORDER,
} from "../shared/constants"

// ─── Props ───────────────────────────────────────────────────────────────────

interface ProfilesTabProps {
  data: DashboardData
  onNavigate: (opts: { candidate?: string; narrative?: string; tone?: string }) => void
}

// ─── Custom pie label ────────────────────────────────────────────────────────

function renderCenterLabel(total: number) {
  return function CenterLabel({ viewBox }: { viewBox?: { cx?: number; cy?: number } }) {
    const cx = viewBox?.cx ?? 0
    const cy = viewBox?.cy ?? 0
    return (
      <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central">
        <tspan x={cx} dy="-6" className="fill-slate-800 text-lg font-bold">
          {fmtNum(total)}
        </tspan>
        <tspan x={cx} dy="16" className="fill-slate-400 text-[10px]">
          menciones
        </tspan>
      </text>
    )
  }
}

// ─── Source layer label helper ────────────────────────────────────────────────

function sourceLabel(layer: number): string {
  switch (layer) {
    case 1: return "FB Posts"
    case 3: return "X Mentions"
    case 4: return "TikTok"
    case 6: return "FB Search"
    case 7: return "FB Comments"
    default: return `Layer ${layer}`
  }
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function ProfilesTab({ data, onNavigate }: ProfilesTabProps) {
  const sorted = useMemo(() => sortCandidates(data.candidates), [data.candidates])

  return (
    <div className="space-y-4">
      {/* Context banner */}
      <div className="rounded-xl bg-slate-50 border border-slate-200 px-5 py-3 text-sm text-slate-600">
        Perfil completo de cada candidato y entidad monitoreada. Incluye presencia en redes
        sociales, analisis de sentimiento, narrativas dominantes y metricas de engagement.
        Los datos se actualizan con cada ciclo de scraping.
      </div>

      {/* Candidate cards */}
      {sorted.map(c => {
        const isBustamante = c.id === "bustamante"
        const isFP = c.partyShort === "FP"

        // Accounts for this candidate
        const candidateAccounts = data.accounts.filter(a => a.candidateId === c.id)
        const totalFollowers = candidateAccounts.reduce(
          (sum, a) => sum + (a.followers ?? 0), 0,
        )

        // Pie data
        const pieData = TONE_ORDER.map(t => ({ name: t, value: c[t] })).filter(d => d.value > 0)
        const hasSentiment = c.sentimentTotal > 0

        // Border styling
        const borderCls = isBustamante
          ? "border-orange-400 ring-2 ring-orange-200"
          : isFP
            ? "border-orange-200"
            : "border-slate-200"

        return (
          <div
            key={c.id}
            className={`bg-white rounded-2xl border shadow-sm p-6 ${borderCls}`}
          >
            {/* Grid layout: 12 cols */}
            <div className="grid grid-cols-12 gap-6">

              {/* ─── LEFT: col-span-3 ─────────────────────────────── */}
              <div className="col-span-3 space-y-4">
                {/* Name + party */}
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{c.name}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <PartyBadge partyShort={c.partyShort} />
                    {isBustamante && (
                      <span className="inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-orange-500 text-white tracking-wide">
                        CLIENTE PRINCIPAL
                      </span>
                    )}
                  </div>
                </div>

                {/* Social accounts */}
                <div className="space-y-2">
                  <p className="text-[10px] font-semibold uppercase text-slate-400 tracking-wider">
                    Cuentas registradas
                  </p>
                  {candidateAccounts.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">Sin cuentas registradas</p>
                  ) : (
                    candidateAccounts.map((acc, i) => (
                      <div key={`${acc.platform}-${acc.handle}-${i}`} className="flex items-start gap-2">
                        {/* Platform icon circle */}
                        <div
                          className="flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-white text-[10px] font-bold mt-0.5"
                          style={{ backgroundColor: PLATFORM_COLORS[acc.platform] ?? "#64748B" }}
                        >
                          {PLATFORM_ICONS[acc.platform] ?? acc.platform.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-medium text-slate-700 truncate">
                              @{acc.handle}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {acc.followers != null ? fmtK(acc.followers) : "sin datos"}
                            </span>
                          </div>
                          {acc.url && (
                            <a
                              href={acc.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] text-blue-500 hover:underline truncate block"
                            >
                              {acc.url.replace(/^https?:\/\//, "").slice(0, 40)}
                            </a>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Total followers */}
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-[10px] font-semibold uppercase text-slate-400 tracking-wider">
                    Total seguidores
                  </p>
                  <p className="text-xl font-bold text-slate-800 tabular-nums">
                    {totalFollowers > 0 ? fmtK(totalFollowers) : "—"}
                  </p>
                </div>
              </div>

              {/* ─── MIDDLE: col-span-5 ───────────────────────────── */}
              <div className="col-span-5 space-y-3">
                {hasSentiment ? (
                  <>
                    {/* Pie chart */}
                    <div className="h-[200px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieData}
                            dataKey="value"
                            cx="50%"
                            cy="50%"
                            innerRadius={45}
                            outerRadius={80}
                            paddingAngle={2}
                            label={({ percent }: { percent?: number }) =>
                              (percent ?? 0) > 0 ? `${Math.round((percent ?? 0) * 100)}%` : ""
                            }
                            labelLine={false}
                          >
                            {pieData.map((d, idx) => (
                              <Cell
                                key={`cell-${idx}`}
                                fill={TONE_COLORS[d.name] ?? "#94A3B8"}
                              />
                            ))}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                      {/* Center total overlay */}
                      <div className="relative -mt-[130px] flex flex-col items-center justify-center pointer-events-none">
                        <span className="text-lg font-bold text-slate-800">{fmtNum(c.sentimentTotal)}</span>
                        <span className="text-[10px] text-slate-400">analizadas</span>
                      </div>
                      <div className="h-[18px]" /> {/* spacer to restore flow */}
                    </div>

                    {/* Tone stat boxes */}
                    <div className="grid grid-cols-4 gap-2">
                      {TONE_ORDER.map(t => {
                        const val = c[t]
                        const pct = c.sentimentTotal > 0
                          ? Math.round((val / c.sentimentTotal) * 100)
                          : 0
                        return (
                          <button
                            key={t}
                            onClick={() => onNavigate({ candidate: c.id, tone: t })}
                            className="rounded-lg border border-slate-100 px-2 py-1.5 text-center hover:bg-slate-50 transition-colors"
                          >
                            <div
                              className="w-2 h-2 rounded-full mx-auto mb-1"
                              style={{ backgroundColor: TONE_COLORS[t] }}
                            />
                            <p className="text-xs font-bold text-slate-800 tabular-nums">
                              {fmtNum(val)}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              {pct}% {t}
                            </p>
                          </button>
                        )
                      })}
                    </div>

                    {/* Tone bar */}
                    <MiniToneBar c={c} />

                    {/* Key metrics */}
                    <div className="flex items-center gap-4 text-xs text-slate-600">
                      <span>
                        Intensidad promedio:{" "}
                        <strong className="text-slate-800">
                          {c.avgIntensity > 0 ? c.avgIntensity.toFixed(1) : "—"}/5
                        </strong>
                      </span>
                      <span>
                        % Hostilidad:{" "}
                        <strong className={c.hostilPct >= 30 ? "text-red-600" : "text-slate-800"}>
                          {c.hostilPct}%
                        </strong>
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-center h-[200px] rounded-xl bg-slate-50 border border-dashed border-slate-200">
                    <p className="text-sm text-slate-400">Sin datos de sentimiento</p>
                  </div>
                )}
              </div>

              {/* ─── RIGHT: col-span-4 ────────────────────────────── */}
              <div className="col-span-4 space-y-4">
                {/* Mention sources */}
                <div>
                  <p className="text-[10px] font-semibold uppercase text-slate-400 tracking-wider mb-2">
                    Fuentes de menciones
                  </p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">FB Posts</span>
                      <span className="text-slate-700 tabular-nums font-medium">{fmtNum(c.ownPosts)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">X Mentions</span>
                      <span className="text-slate-700 tabular-nums font-medium">{fmtNum(c.xMentions)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">FB Comments</span>
                      <span className="text-slate-700 tabular-nums font-medium">{fmtNum(c.fbComments)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">TikTok</span>
                      <span className="text-slate-700 tabular-nums font-medium">{fmtNum(c.tiktokPosts)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">FB Search</span>
                      <span className="text-slate-700 tabular-nums font-medium">{fmtNum(c.fbSearchPosts)}</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-100 pt-1">
                      <span className="text-slate-700 font-bold">Total</span>
                      <span className="text-slate-900 tabular-nums font-bold">{fmtNum(c.totalMentions)}</span>
                    </div>
                  </div>
                </div>

                {/* Top narratives */}
                {c.topNarratives.length > 0 && (
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400 tracking-wider mb-1.5">
                      Narrativas principales
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {c.topNarratives.slice(0, 4).map(n => (
                        <button
                          key={n.narrative}
                          onClick={() => onNavigate({ candidate: c.id, narrative: n.narrative })}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-slate-50 border border-slate-200 text-[11px] text-slate-700 hover:bg-slate-100 transition-colors"
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                            style={{
                              backgroundColor:
                                n.hostilPct >= 50 ? "#EF4444" :
                                n.hostilPct >= 25 ? "#F59E0B" :
                                "#10B981",
                            }}
                          />
                          {narLabel(n.narrative)}
                          <span className="text-slate-400 tabular-nums">{n.count}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Top topics */}
                {c.topTopics.length > 0 && (
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400 tracking-wider mb-1.5">
                      Temas principales
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {c.topTopics.slice(0, 3).map(t => (
                        <span
                          key={t.topic}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-blue-50 border border-blue-100 text-[11px] text-blue-700"
                        >
                          {topicLabel(t.topic)}
                          <span className="text-blue-400 tabular-nums">{t.count}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Engagement summary */}
                <div>
                  <p className="text-[10px] font-semibold uppercase text-slate-400 tracking-wider mb-1">
                    Engagement total
                  </p>
                  <div className="flex items-center gap-3 text-xs text-slate-600">
                    <span>
                      <span className="font-medium text-slate-800">{fmtK(c.totalLikes)}</span> likes
                    </span>
                    <span>
                      <span className="font-medium text-slate-800">{fmtK(c.totalComments)}</span> comentarios
                    </span>
                    <span>
                      <span className="font-medium text-slate-800">{fmtK(c.totalShares)}</span> shares
                    </span>
                  </div>
                </div>

                {/* CTA */}
                <button
                  onClick={() => onNavigate({ candidate: c.id })}
                  className="w-full text-center px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors"
                >
                  Explorar menciones &rarr;
                </button>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
