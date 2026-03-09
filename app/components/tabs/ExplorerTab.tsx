"use client"

import { useState, useMemo } from "react"
import type { DashboardData, Mention } from "@/lib/dashboard-data"
import {
  fmtNum, fmtDate, shortName, narLabel, truncate, toneBorder,
  intensityDots, sortCandidates, ToneBadge, PlatformBadge, PartyBadge,
  EngagementRow,
} from "../shared/ui"
import { TONE_COLORS } from "../shared/constants"

// ─── Filter state ────────────────────────────────────────────────────────────

export interface FilterState {
  searchText: string
  candidate: string   // "all" or candidateId
  tone: string        // "all" or tone
  platform: string    // "all" or platform
  narrative: string   // "all" or narrative
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function ExplorerTab({
  data,
  filters,
  onFiltersChange,
  onSelectMention,
}: {
  data: DashboardData
  filters: FilterState
  onFiltersChange: (f: Partial<FilterState>) => void
  onSelectMention: (m: Mention) => void
}) {
  const [showCount, setShowCount] = useState(100)

  // ── Derived: available platforms & narratives ────────────────────────────
  const availablePlatforms = useMemo(() => {
    const set = new Set<string>()
    for (const m of data.mentions) set.add(m.platform)
    return [...set].sort()
  }, [data.mentions])

  const availableNarratives = useMemo(() => {
    const map = new Map<string, number>()
    for (const m of data.mentions) {
      if (m.narrative) map.set(m.narrative, (map.get(m.narrative) ?? 0) + 1)
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([n]) => n)
  }, [data.mentions])

  // ── Filtered mentions ───────────────────────────────────────────────────
  const filtered = useMemo(() => {
    const q = filters.searchText.toLowerCase().trim()
    return data.mentions
      .filter(m => {
        if (filters.candidate !== "all" && m.candidateId !== filters.candidate) return false
        if (filters.tone !== "all" && m.tone !== filters.tone) return false
        if (filters.platform !== "all" && m.platform !== filters.platform) return false
        if (filters.narrative !== "all" && m.narrative !== filters.narrative) return false
        if (q) {
          const haystack = [m.text, m.keyPhrase, m.candidateName]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
          if (!haystack.includes(q)) return false
        }
        return true
      })
      .sort((a, b) => {
        const ea = a.likes + a.comments + a.shares
        const eb = b.likes + b.comments + b.shares
        return eb - ea
      })
  }, [data.mentions, filters])

  // ── Tone counts for summary strip ───────────────────────────────────────
  const toneCounts = useMemo(() => {
    const counts: Record<string, number> = { hostil: 0, critico: 0, neutro: 0, favorable: 0 }
    for (const m of filtered) {
      if (m.tone && counts[m.tone] !== undefined) counts[m.tone]++
    }
    return counts
  }, [filtered])

  const isFiltered =
    filters.candidate !== "all" ||
    filters.tone !== "all" ||
    filters.platform !== "all" ||
    filters.narrative !== "all" ||
    filters.searchText.trim() !== ""

  const sorted = sortCandidates(data.candidates)
  const visible = filtered.slice(0, showCount)

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5">
      {/* Context banner */}
      <div className="rounded-xl border border-blue-200 bg-blue-50 px-5 py-3 text-sm text-blue-800">
        Explora todas las menciones recopiladas. Usa los filtros para encontrar
        menciones especificas por candidato, tono, plataforma o narrativa. Click
        en cualquier mencion para ver el detalle completo y el enlace al original.
      </div>

      {/* Visual summary strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* Total filtered */}
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className="text-[11px] text-slate-500 uppercase tracking-wider">Menciones</p>
          <p className="text-xl font-bold tabular-nums text-slate-800">
            {fmtNum(filtered.length)}
            <span className="text-sm font-normal text-slate-400"> / {fmtNum(data.mentions.length)}</span>
          </p>
        </div>

        {/* Hostile + Critical */}
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className="text-[11px] text-slate-500 uppercase tracking-wider">Hostil / Critico</p>
          <div className="flex items-center gap-2 mt-1">
            <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ backgroundColor: TONE_COLORS.hostil }} />
            <span className="text-sm font-semibold tabular-nums">{fmtNum(toneCounts.hostil)}</span>
            <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ backgroundColor: TONE_COLORS.critico }} />
            <span className="text-sm font-semibold tabular-nums">{fmtNum(toneCounts.critico)}</span>
          </div>
        </div>

        {/* Neutral + Favorable */}
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className="text-[11px] text-slate-500 uppercase tracking-wider">Neutro / Favorable</p>
          <div className="flex items-center gap-2 mt-1">
            <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ backgroundColor: TONE_COLORS.neutro }} />
            <span className="text-sm font-semibold tabular-nums">{fmtNum(toneCounts.neutro)}</span>
            <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ backgroundColor: TONE_COLORS.favorable }} />
            <span className="text-sm font-semibold tabular-nums">{fmtNum(toneCounts.favorable)}</span>
          </div>
        </div>

        {/* Filter status */}
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm flex items-center justify-center">
          {isFiltered ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
              Filtro activo
            </span>
          ) : (
            <span className="text-xs text-slate-400">Sin filtros</span>
          )}
        </div>
      </div>

      {/* Filter bar */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
          <input
            type="text"
            placeholder="Texto, frase clave, candidato..."
            value={filters.searchText}
            onChange={e => onFiltersChange({ searchText: e.target.value })}
            className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-2 text-sm
                       placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400"
          />

          {/* Candidate */}
          <select
            value={filters.candidate}
            onChange={e => onFiltersChange({ candidate: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white
                       focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="all">Todos los candidatos</option>
            {sorted.map(c => (
              <option key={c.id} value={c.id}>
                {shortName(c.id)} ({c.partyShort})
              </option>
            ))}
          </select>

          {/* Tone */}
          <select
            value={filters.tone}
            onChange={e => onFiltersChange({ tone: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white
                       focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="all">Todos los tonos</option>
            <option value="favorable">Favorable</option>
            <option value="neutro">Neutro</option>
            <option value="critico">Critico</option>
            <option value="hostil">Hostil</option>
          </select>

          {/* Platform */}
          <select
            value={filters.platform}
            onChange={e => onFiltersChange({ platform: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white
                       focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="all">Todas las plataformas</option>
            {availablePlatforms.map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          {/* Narrative */}
          <select
            value={filters.narrative}
            onChange={e => onFiltersChange({ narrative: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white
                       focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="all">Todas las narrativas</option>
            {availableNarratives.map(n => (
              <option key={n} value={n}>{narLabel(n)}</option>
            ))}
          </select>

          {/* Reset */}
          <button
            onClick={() =>
              onFiltersChange({
                searchText: "",
                candidate: "all",
                tone: "all",
                platform: "all",
                narrative: "all",
              })
            }
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600
                       hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            Limpiar
          </button>
        </div>

        <p className="text-xs text-slate-500">
          <span className="font-semibold">{fmtNum(filtered.length)}</span> menciones encontradas de{" "}
          <span className="font-semibold">{fmtNum(data.mentions.length)}</span> totales
        </p>
      </div>

      {/* Mention cards */}
      <div className="space-y-3">
        {visible.map(m => (
          <button
            key={m.id}
            onClick={() => onSelectMention(m)}
            className={`w-full text-left rounded-xl border border-slate-200 bg-white shadow-sm
                        p-4 border-l-4 ${toneBorder(m.tone)} hover:shadow-md transition-shadow
                        focus:outline-none focus:ring-2 focus:ring-blue-400`}
          >
            {/* Top row */}
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="text-sm font-semibold text-slate-800">{m.candidateName}</span>
              <PartyBadge partyShort={m.partyShort} />
              <ToneBadge tone={m.tone} />
              <PlatformBadge platform={m.platform} />
              {m.narrative && (
                <span className="inline-block px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 text-[10px] font-medium">
                  {narLabel(m.narrative)}
                </span>
              )}
              {m.intensity != null && (
                <span className="text-xs text-slate-400 tracking-wider" title={`Intensidad: ${m.intensity}/5`}>
                  {intensityDots(m.intensity)}
                </span>
              )}
              <span className="ml-auto text-xs text-slate-400">{fmtDate(m.publishedAt)}</span>
            </div>

            {/* Key phrase */}
            {m.keyPhrase && (
              <blockquote className="border-l-2 border-slate-300 pl-3 mb-2 text-xs italic text-slate-600">
                {m.keyPhrase}
              </blockquote>
            )}

            {/* Text excerpt */}
            {m.text && (
              <p className="text-sm text-slate-700 mb-2 leading-relaxed">
                {truncate(m.text, 250)}
              </p>
            )}

            {/* Engagement */}
            <EngagementRow
              likes={m.likes}
              comments={m.comments}
              shares={m.shares}
              views={m.views}
            />
          </button>
        ))}
      </div>

      {/* Show more */}
      {showCount < filtered.length && (
        <div className="flex justify-center">
          <button
            onClick={() => setShowCount(prev => prev + 100)}
            className="rounded-lg border border-slate-300 bg-white px-6 py-2.5 text-sm font-medium
                       text-slate-700 hover:bg-slate-50 shadow-sm
                       focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            Mostrar mas ({fmtNum(filtered.length - showCount)} restantes)
          </button>
        </div>
      )}
    </div>
  )
}

export type { FilterState as ExplorerFilterState }
