"use client"

import { useMemo } from "react"
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from "recharts"
import type { DashboardData, NarrativeRow, MatrixCell } from "@/lib/dashboard-data"
import {
  fmtNum, narLabel, shortName, toneColor, intensityDots, heatColor, truncate,
} from "../shared/ui"
import { CANDIDATE_ORDER } from "../shared/constants"

// ─── Props ───────────────────────────────────────────────────────────────────

interface Props {
  data: DashboardData
  onNavigate: (opts: { candidate?: string; narrative?: string; tone?: string }) => void
}

// ─── Narrative guide entries ─────────────────────────────────────────────────

const GUIDE_ENTRIES = [
  {
    name: "Mafia Naranja",
    desc: "Apodo despectivo para Fuerza Popular. Alta toxicidad.",
  },
  {
    name: "Anti-Keiko",
    desc: "Rechazo a Keiko Fujimori que salpica a todos los candidatos FP.",
  },
  {
    name: "Corrupcion FP",
    desc: "Asociacion con corrupcion del legado Fujimori.",
  },
  {
    name: "Fujimorismo Nunca Mas",
    desc: "Hashtag/slogan de rechazo total al partido.",
  },
  {
    name: "Pacto Mafioso",
    desc: "Acusacion de pactos entre FP y otros partidos.",
  },
] as const

// ─── Heatmap legend entries ──────────────────────────────────────────────────

const HEATMAP_LEGEND = [
  { cls: "bg-emerald-100", label: "0-10%: Territorio favorable" },
  { cls: "bg-emerald-50", label: "10-25%: Mayormente neutro" },
  { cls: "bg-amber-100", label: "25-40%: Zona de vigilancia" },
  { cls: "bg-red-100", label: "40-60%: Alta hostilidad" },
  { cls: "bg-red-200", label: "60%+: Critico" },
] as const

// ─── Component ───────────────────────────────────────────────────────────────

export default function NarrativasTab({ data, onNavigate }: Props) {
  const { narratives, matrix } = data

  // Max volume for progress bar scaling
  const maxNarrative = useMemo(
    () => Math.max(...narratives.map(n => n.total), 1),
    [narratives],
  )

  // Matrix: build lookup map  narrative+candidate -> cell
  const matrixMap = useMemo(() => {
    const m = new Map<string, MatrixCell>()
    for (const cell of matrix) {
      m.set(`${cell.narrative}::${cell.candidateId}`, cell)
    }
    return m
  }, [matrix])

  // Unique narratives present in matrix (ordered by total desc)
  const matrixNarratives = useMemo(() => {
    const seen = new Map<string, number>()
    for (const cell of matrix) {
      seen.set(cell.narrative, (seen.get(cell.narrative) ?? 0) + cell.total)
    }
    return [...seen.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([n]) => n)
  }, [matrix])

  // Bar chart data
  const barData = useMemo(
    () =>
      narratives.map(n => ({
        name: narLabel(n.narrative),
        total: n.total,
        tone: n.dominantTone,
        key: n.narrative,
      })),
    [narratives],
  )

  return (
    <div className="space-y-8">
      {/* ── 1. Context banner ────────────────────────────────────────── */}
      <div className="bg-slate-100 rounded-xl p-4 text-xs text-slate-600 leading-relaxed">
        Las narrativas son los temas y angulos de ataque recurrentes que la gente
        usa al hablar de los candidatos. Identificarlas permite anticipar crisis,
        preparar respuestas y entender que preocupa a la opinion publica. Click en
        cualquier narrativa para ver las menciones reales.
      </div>

      {/* ── 2. Interpretation guide ──────────────────────────────────── */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
        <h3 className="text-sm font-semibold text-amber-900 mb-3">
          Guia de interpretacion de narrativas clave
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
          {GUIDE_ENTRIES.map(e => (
            <div key={e.name} className="text-xs text-amber-800">
              <span className="font-bold">{e.name}:</span>{" "}
              {e.desc}
            </div>
          ))}
        </div>
      </div>

      {/* ── 3. Narrative list with progress bars ─────────────────────── */}
      <section>
        <h2 className="text-lg font-bold text-slate-800 mb-1">
          Narrativas detectadas por volumen
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Cada barra es proporcional al volumen. Color segun tono dominante.
          Click para explorar menciones.
        </p>

        {/* Bar chart overview */}
        <div className="h-64 mb-6">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={barData}
              layout="vertical"
              margin={{ left: 120, right: 16, top: 4, bottom: 4 }}
            >
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis
                type="category"
                dataKey="name"
                tick={{ fontSize: 11 }}
                width={110}
              />
              <Tooltip
                formatter={(value) => [fmtNum(Number(value ?? 0))]}
              />
              <Bar dataKey="total" radius={[0, 4, 4, 0]}>
                {barData.map((d, i) => (
                  <Cell
                    key={i}
                    fill={toneColor(d.tone)}
                    className="cursor-pointer"
                    onClick={() => onNavigate({ narrative: d.key })}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Detailed rows */}
        <div className="space-y-3">
          {narratives.map(n => {
            const pct = (n.total / maxNarrative) * 100
            return (
              <button
                key={n.narrative}
                type="button"
                className="w-full text-left rounded-lg border border-slate-200 bg-white
                           px-4 py-3 shadow-sm hover:shadow-md transition-shadow
                           focus:outline-none focus:ring-2 focus:ring-orange-300"
                onClick={() => onNavigate({ narrative: n.narrative })}
              >
                {/* Top line: name, dot, count, intensity, tone */}
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: toneColor(n.dominantTone) }}
                    />
                    <span className="text-sm font-semibold text-slate-800">
                      {narLabel(n.narrative)}
                    </span>
                    <span className="text-xs text-slate-400">
                      {fmtNum(n.total)} menciones
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span title="Intensidad promedio">
                      {intensityDots(n.avgIntensity)}
                    </span>
                    <span
                      className="font-medium"
                      style={{ color: toneColor(n.dominantTone) }}
                    >
                      {n.dominantTone}
                    </span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden mb-1">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: toneColor(n.dominantTone),
                    }}
                  />
                </div>

                {/* Top phrase */}
                {n.topPhrase && (
                  <p className="text-[11px] italic text-slate-400 mt-1 truncate">
                    &ldquo;{truncate(n.topPhrase, 120)}&rdquo;
                  </p>
                )}
              </button>
            )
          })}
        </div>
      </section>

      {/* ── 4. Heatmap: narrative x candidate ────────────────────────── */}
      <section>
        <h2 className="text-lg font-bold text-slate-800 mb-1">
          Matriz: quien recibe que narrativa
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Color por % hostilidad. Formato: menciones / %hostil.
          Permite identificar vulnerabilidades especificas.
        </p>

        <div className="overflow-x-auto rounded-xl border border-slate-200 shadow-sm">
          <table className="min-w-full text-xs">
            <thead>
              <tr className="bg-slate-50">
                <th className="sticky left-0 bg-slate-50 px-3 py-2 text-left font-semibold text-slate-600 z-10">
                  Narrativa
                </th>
                {CANDIDATE_ORDER.map(cid => (
                  <th
                    key={cid}
                    className="px-2 py-2 text-center font-semibold text-slate-600 whitespace-nowrap"
                  >
                    {shortName(cid)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrixNarratives.map(narKey => (
                <tr key={narKey} className="border-t border-slate-100">
                  <td className="sticky left-0 bg-white px-3 py-2 font-medium text-slate-700 whitespace-nowrap z-10">
                    {narLabel(narKey)}
                  </td>
                  {CANDIDATE_ORDER.map(cid => {
                    const cell = matrixMap.get(`${narKey}::${cid}`)
                    if (!cell || cell.total === 0) {
                      return (
                        <td
                          key={cid}
                          className="px-2 py-2 text-center text-slate-300"
                        >
                          --
                        </td>
                      )
                    }
                    return (
                      <td
                        key={cid}
                        className={`px-2 py-2 text-center cursor-pointer hover:opacity-80 transition-opacity ${heatColor(cell.hostilPct)}`}
                        title={`${narLabel(narKey)} → ${shortName(cid)}: ${cell.total} menciones, ${Math.round(cell.hostilPct)}% hostil`}
                        onClick={() =>
                          onNavigate({ candidate: cid, narrative: narKey })
                        }
                      >
                        <span className="font-semibold">{cell.total}</span>
                        <span className="text-[10px] opacity-70">
                          {" / "}{Math.round(cell.hostilPct)}%
                        </span>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Heatmap legend */}
        <div className="flex flex-wrap items-center gap-3 mt-3">
          <span className="text-[10px] text-slate-500 font-medium">Leyenda:</span>
          {HEATMAP_LEGEND.map(l => (
            <div key={l.cls} className="flex items-center gap-1.5">
              <span className={`inline-block h-3 w-6 rounded ${l.cls}`} />
              <span className="text-[10px] text-slate-500">{l.label}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
