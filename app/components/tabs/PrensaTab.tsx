"use client"

import { useState, useMemo } from "react"
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, Legend, Cell,
  ResponsiveContainer, PieChart, Pie,
} from "recharts"
import type { DashboardData, NewsArticle } from "@/lib/dashboard-data"
import {
  fmtNum, fmtDate, shortName, topicLabel, truncate, toneColor,
  ToneBadge,
} from "../shared/ui"
import {
  TONE_COLORS, TONE_ORDER, PARTY_COLORS,
  CANDIDATE_ORDER, PIE_COLORS, TOPIC_LABELS,
} from "../shared/constants"

// ─── Props ───────────────────────────────────────────────────────────────────

interface PrensaTabProps {
  data: DashboardData
  onNavigate: (opts: { candidate?: string }) => void
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function toneSortKey(t: string): number {
  return TONE_ORDER.indexOf(t as (typeof TONE_ORDER)[number])
}

// ─── Main component ──────────────────────────────────────────────────────────

export default function PrensaTab({ data, onNavigate }: PrensaTabProps) {
  const [candidateFilter, setCandidateFilter] = useState("all")
  const [sourceFilter, setSourceFilter] = useState("all")

  // ── Filtered articles ──────────────────────────────────────────────────
  const filteredArticles = useMemo(() => {
    let arts = data.newsArticles
    if (candidateFilter !== "all") arts = arts.filter(a => a.candidateId === candidateFilter)
    if (sourceFilter !== "all") arts = arts.filter(a => a.source === sourceFilter)
    return arts
  }, [data.newsArticles, candidateFilter, sourceFilter])

  // ── Unique sources for filter ──────────────────────────────────────────
  const sources = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of data.newsArticles) {
      map.set(a.source, (map.get(a.source) ?? 0) + 1)
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1])
  }, [data.newsArticles])

  // ── Coverage by candidate (bar chart data) ─────────────────────────────
  const coverageData = useMemo(() => {
    return data.newsByCandidates
      .sort((a, b) => b.total - a.total)
      .map(c => ({
        name: shortName(c.candidateId),
        candidateId: c.candidateId,
        partyShort: c.partyShort,
        favorable: c.favorable,
        neutro:    c.neutro,
        critico:   c.critico,
        hostil:    c.hostil,
        total:     c.total,
      }))
  }, [data.newsByCandidates])

  // ── Source breakdown (horizontal bar chart) ────────────────────────────
  const sourceData = useMemo(() => {
    return data.newsBySources.slice(0, 12).map(s => ({
      name:      s.source.length > 20 ? s.source.slice(0, 18) + "..." : s.source,
      fullName:  s.source,
      favorable: s.favorable,
      neutro:    s.neutro,
      critico:   s.critico,
      hostil:    s.hostil,
      total:     s.total,
    }))
  }, [data.newsBySources])

  // ── Topics pie chart ───────────────────────────────────────────────────
  const topicsData = useMemo(() => {
    return data.newsTopics.map(t => ({
      name:  topicLabel(t.topic),
      value: t.total,
      tone:  t.dominantTone,
    }))
  }, [data.newsTopics])

  // ── Tone distribution for filtered articles ────────────────────────────
  const toneStats = useMemo(() => {
    const m = { favorable: 0, neutro: 0, critico: 0, hostil: 0 }
    for (const a of filteredArticles) {
      const t = a.tone as keyof typeof m
      if (t in m) m[t]++
    }
    return m
  }, [filteredArticles])

  const totalFiltered = filteredArticles.length

  return (
    <div className="space-y-8">
      {/* ── KPI cards ─────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <KPI label="Articulos de prensa" value={fmtNum(data.newsArticles.length)} />
        <KPI label="Medios cubiertos" value={String(data.newsBySources.length)} />
        <KPI label="Candidatos en prensa" value={String(data.newsByCandidates.length)} />
        <KPI
          label="Tono predominante"
          value={toneStats.neutro >= toneStats.critico ? "Neutro" : "Critico"}
          color={toneStats.neutro >= toneStats.critico ? TONE_COLORS.neutro : TONE_COLORS.critico}
        />
      </div>

      {/* ── Coverage by candidate (stacked bar) ───────────────────────────── */}
      <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <h3 className="text-lg font-semibold text-slate-800 mb-1">Cobertura mediatica por candidato</h3>
        <p className="text-sm text-slate-500 mb-4">Articulos de prensa por tono de cobertura</p>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={coverageData} layout="vertical" margin={{ left: 90, right: 20, top: 5, bottom: 5 }}>
              <XAxis type="number" tick={{ fontSize: 12 }} />
              <YAxis
                type="category"
                dataKey="name"
                width={85}
                tick={{ fontSize: 12 }}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const d = payload[0]?.payload
                  return (
                    <div className="bg-slate-900 text-white rounded-lg px-3 py-2 text-xs shadow-xl">
                      <p className="font-semibold mb-1">{d.name}</p>
                      {TONE_ORDER.map(t => (
                        <div key={t} className="flex justify-between gap-3">
                          <span className="capitalize">{t}</span>
                          <span className="tabular-nums">{d[t]}</span>
                        </div>
                      ))}
                      <div className="mt-1 pt-1 border-t border-slate-700 flex justify-between font-semibold">
                        <span>Total</span>
                        <span>{d.total}</span>
                      </div>
                    </div>
                  )
                }}
              />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              {TONE_ORDER.map(t => (
                <Bar
                  key={t}
                  dataKey={t}
                  stackId="tone"
                  fill={TONE_COLORS[t]}
                  name={t.charAt(0).toUpperCase() + t.slice(1)}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* ── Two columns: Sources + Topics ─────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sources breakdown */}
        <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <h3 className="text-lg font-semibold text-slate-800 mb-1">Medios de comunicacion</h3>
          <p className="text-sm text-slate-500 mb-4">Top medios por volumen de cobertura</p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sourceData} layout="vertical" margin={{ left: 110, right: 20, top: 5, bottom: 5 }}>
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={105}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const d = payload[0]?.payload
                    return (
                      <div className="bg-slate-900 text-white rounded-lg px-3 py-2 text-xs shadow-xl">
                        <p className="font-semibold mb-1">{d.fullName}</p>
                        {TONE_ORDER.map(t => (
                          <div key={t} className="flex justify-between gap-3">
                            <span className="capitalize">{t}</span>
                            <span className="tabular-nums">{d[t]}</span>
                          </div>
                        ))}
                      </div>
                    )
                  }}
                />
                {TONE_ORDER.map(t => (
                  <Bar
                    key={t}
                    dataKey={t}
                    stackId="tone"
                    fill={TONE_COLORS[t]}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Topics pie chart */}
        <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <h3 className="text-lg font-semibold text-slate-800 mb-1">Temas en prensa</h3>
          <p className="text-sm text-slate-500 mb-4">Distribucion tematica de la cobertura</p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={topicsData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  label={({ name, percent }: { name?: string; percent?: number }) =>
                    (percent ?? 0) > 0.05 ? `${name ?? ""} ${((percent ?? 0) * 100).toFixed(0)}%` : ""
                  }
                  labelLine={false}
                >
                  {topicsData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [fmtNum(Number(value)), ""]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* ── Candidate topic breakdown table ────────────────────────────────── */}
      <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <h3 className="text-lg font-semibold text-slate-800 mb-1">Temas por candidato</h3>
        <p className="text-sm text-slate-500 mb-4">De que se habla en prensa sobre cada candidato</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2 pr-4 font-medium">Candidato</th>
                <th className="py-2 pr-2 font-medium text-center">Total</th>
                <th className="py-2 pr-2 font-medium text-center">Neutro</th>
                <th className="py-2 pr-2 font-medium text-center">Critico</th>
                <th className="py-2 pr-2 font-medium text-center">Hostil</th>
                <th className="py-2 font-medium">Temas principales</th>
              </tr>
            </thead>
            <tbody>
              {data.newsByCandidates.map(c => (
                <tr key={c.candidateId} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: PARTY_COLORS[c.partyShort] ?? "#64748B" }}
                      />
                      <span className="font-medium text-slate-800">{shortName(c.candidateId)}</span>
                      <span className="text-xs text-slate-400">{c.partyShort}</span>
                    </div>
                  </td>
                  <td className="py-3 pr-2 text-center tabular-nums font-semibold">{c.total}</td>
                  <td className="py-3 pr-2 text-center tabular-nums" style={{ color: TONE_COLORS.neutro }}>{c.neutro}</td>
                  <td className="py-3 pr-2 text-center tabular-nums" style={{ color: TONE_COLORS.critico }}>{c.critico}</td>
                  <td className="py-3 pr-2 text-center tabular-nums" style={{ color: TONE_COLORS.hostil }}>{c.hostil}</td>
                  <td className="py-3">
                    <div className="flex flex-wrap gap-1">
                      {c.topTopics.map(t => (
                        <span
                          key={t.topic}
                          className="inline-block px-2 py-0.5 rounded-full bg-slate-100 text-xs text-slate-600"
                        >
                          {topicLabel(t.topic)} ({t.count})
                        </span>
                      ))}
                      {c.topTopics.length === 0 && (
                        <span className="text-xs text-slate-300">sin datos</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── Article list with filters ──────────────────────────────────────── */}
      <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-800">Articulos recientes</h3>
            <p className="text-sm text-slate-500">
              {fmtNum(totalFiltered)} articulo{totalFiltered !== 1 ? "s" : ""}
              {candidateFilter !== "all" || sourceFilter !== "all" ? " (filtrados)" : ""}
            </p>
          </div>
          <div className="flex gap-2">
            <select
              value={candidateFilter}
              onChange={e => setCandidateFilter(e.target.value)}
              className="text-sm border border-slate-300 rounded-lg px-3 py-1.5 bg-white"
            >
              <option value="all">Todos los candidatos</option>
              {data.newsByCandidates.map(c => (
                <option key={c.candidateId} value={c.candidateId}>
                  {shortName(c.candidateId)} ({c.total})
                </option>
              ))}
            </select>
            <select
              value={sourceFilter}
              onChange={e => setSourceFilter(e.target.value)}
              className="text-sm border border-slate-300 rounded-lg px-3 py-1.5 bg-white"
            >
              <option value="all">Todos los medios</option>
              {sources.slice(0, 20).map(([s, n]) => (
                <option key={s} value={s}>{s} ({n})</option>
              ))}
            </select>
          </div>
        </div>

        {/* Tone summary bar for current filter */}
        <div className="flex items-center gap-3 mb-4 text-xs">
          {TONE_ORDER.map(t => {
            const n = toneStats[t as keyof typeof toneStats]
            const pct = totalFiltered > 0 ? Math.round(n / totalFiltered * 100) : 0
            return (
              <div key={t} className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: TONE_COLORS[t] }} />
                <span className="text-slate-600 capitalize">{t}</span>
                <span className="tabular-nums font-medium">{n}</span>
                <span className="text-slate-400">({pct}%)</span>
              </div>
            )
          })}
        </div>

        {/* Article cards */}
        <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
          {filteredArticles.slice(0, 100).map(a => (
            <ArticleCard key={a.id} article={a} />
          ))}
          {filteredArticles.length === 0 && (
            <p className="text-center text-slate-400 py-8">Sin articulos con estos filtros</p>
          )}
        </div>
      </section>
    </div>
  )
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function KPI({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
      <p className="text-xs text-slate-500 uppercase tracking-wide">{label}</p>
      <p className="text-2xl font-bold mt-1" style={color ? { color } : undefined}>{value}</p>
    </div>
  )
}

function ArticleCard({ article }: { article: NewsArticle }) {
  const tColor = toneColor(article.tone)
  return (
    <div className="flex items-start gap-3 py-3 px-3 rounded-lg hover:bg-slate-50 border-l-3 transition-colors"
         style={{ borderLeftColor: tColor, borderLeftWidth: 3 }}>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
            {article.source}
          </span>
          <span className="text-xs text-slate-400">{fmtDate(article.publishedAt)}</span>
          {article.tone && <ToneBadge tone={article.tone} />}
        </div>
        <p className="text-sm text-slate-800 leading-snug">
          {article.url ? (
            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-blue-600 hover:underline"
            >
              {truncate(article.title, 200)}
            </a>
          ) : (
            truncate(article.title, 200)
          )}
        </p>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-xs text-slate-400">
            {shortName(article.candidateId)}
            {article.partyShort && ` (${article.partyShort})`}
          </span>
          {article.topic && article.topic !== "otro" && (
            <span className="text-xs bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded">
              {topicLabel(article.topic)}
            </span>
          )}
          {article.keyPhrase && (
            <span className="text-xs text-slate-400 italic">
              {truncate(article.keyPhrase, 60)}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
