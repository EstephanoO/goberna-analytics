"use client"

import { useState, useCallback } from "react"
import type { DashboardData, Mention } from "@/lib/dashboard-data"
import { TABS, type TabKey } from "./shared/constants"
import { fmtDate } from "./shared/ui"
import type { FilterState } from "./tabs/ExplorerTab"
import MentionModal from "./shared/MentionModal"
import PanoramaTab from "./tabs/PanoramaTab"
import ProfilesTab from "./tabs/ProfilesTab"
import NarrativasTab from "./tabs/NarrativasTab"
import ExplorerTab from "./tabs/ExplorerTab"
import PrensaTab from "./tabs/PrensaTab"

// ─── Default filter state ────────────────────────────────────────────────────

const DEFAULT_FILTERS: FilterState = {
  searchText: "",
  candidate: "all",
  tone: "all",
  platform: "all",
  narrative: "all",
}

// ─── Main Dashboard shell ────────────────────────────────────────────────────

export default function Dashboard({ data }: { data: DashboardData }) {
  const [activeTab, setActiveTab] = useState<TabKey>("resumen")
  const [selectedMention, setSelectedMention] = useState<Mention | null>(null)
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS)

  // Navigate to Explorer with pre-set filters
  const goToExplorerFiltered = useCallback(
    (opts: { candidate?: string; narrative?: string; tone?: string }) => {
      setFilters(prev => ({
        ...DEFAULT_FILTERS,
        candidate: opts.candidate ?? "all",
        narrative: opts.narrative ?? "all",
        tone: opts.tone ?? "all",
      }))
      setActiveTab("listening")
    },
    [],
  )

  const handleFiltersChange = useCallback((partial: Partial<FilterState>) => {
    setFilters(prev => ({ ...prev, ...partial }))
  }, [])

  const handleSelectMention = useCallback((m: Mention) => {
    setSelectedMention(m)
  }, [])

  const handleCloseModal = useCallback(() => {
    setSelectedMention(null)
  }, [])

  return (
    <div className="min-h-screen bg-slate-50">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <header className="bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                Fuerza Popular — Social Listening 2026
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                {data.meta.totalMentions.toLocaleString("es-PE")} menciones analizadas
                {" · "}
                {data.meta.dateRange.from && data.meta.dateRange.to
                  ? `${fmtDate(data.meta.dateRange.from)} — ${fmtDate(data.meta.dateRange.to)}`
                  : "sin rango"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs text-slate-400">
                Ultima actualizacion: {fmtDate(data.meta.lastUpdate)}
              </span>
            </div>
          </div>

          {/* Tab bar */}
          <nav className="flex gap-1 mt-5 -mb-px" role="tablist">
            {TABS.map(tab => {
              const isActive = activeTab === tab.key
              return (
                <button
                  key={tab.key}
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-5 py-2.5 rounded-t-lg text-sm font-medium transition-colors
                    ${isActive
                      ? "bg-slate-50 text-slate-900"
                      : "text-slate-400 hover:text-white hover:bg-slate-800"
                    }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </nav>
        </div>
      </header>

      {/* ── Tab content ─────────────────────────────────────────────────── */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === "resumen" && (
          <PanoramaTab
            data={data}
            onSelectMention={handleSelectMention}
            onNavigate={goToExplorerFiltered}
          />
        )}

        {activeTab === "perfiles" && (
          <ProfilesTab
            data={data}
            onNavigate={goToExplorerFiltered}
          />
        )}

        {activeTab === "narrativas" && (
          <NarrativasTab
            data={data}
            onNavigate={goToExplorerFiltered}
          />
        )}

        {activeTab === "prensa" && (
          <PrensaTab
            data={data}
            onNavigate={goToExplorerFiltered}
          />
        )}

        {activeTab === "listening" && (
          <ExplorerTab
            data={data}
            filters={filters}
            onFiltersChange={handleFiltersChange}
            onSelectMention={handleSelectMention}
          />
        )}
      </main>

      {/* ── Mention Modal ───────────────────────────────────────────────── */}
      {selectedMention && (
        <MentionModal mention={selectedMention} onClose={handleCloseModal} />
      )}
    </div>
  )
}
