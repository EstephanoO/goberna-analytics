// ─── Shared constants across all dashboard tabs ──────────────────────────────

export const NARRATIVE_LABELS: Record<string, string> = {
  antikeiko: "Anti-Keiko",
  mafia_naranja: "Mafia Naranja",
  corrupcion_fujimori: "Corrupcion FP",
  rospifujimori: "Rospifujimori",
  defensa_fujimorismo: "Defensa FP",
  apoyo_partido: "Apoyo al Partido",
  keiko_candidata: "Keiko Candidata",
  obstruccionismo: "Obstruccionismo",
  propuesta_concreta: "Propuestas",
  machismo_bustamante: "Machismo",
  escandalo_reciente: "Escandalo",
  terruco: "Terruco/a",
  fujimorismo_nunca_mas: "Fujimorismo Nunca Mas",
  pacto_mafioso: "Pacto Mafioso",
  dr_pichi: "Dr. Pichi",
  rechazo_fp: "Rechazo FP",
  rechazo_reeleccion: "No Reeleccion",
  burla_fp: "Burla FP",
  burla_bustamante: "Burla Bustamante",
  antivacunas_bustamante: "Antivacunas",
  medios_fujimoristas: "Medios FP",
  desconocimiento: "Desconocimiento",
}

export const TOPIC_LABELS: Record<string, string> = {
  identidad_politica: "Identidad politica",
  ataque_personal: "Ataque personal",
  corrupcion: "Corrupcion",
  apoyo_militante: "Apoyo militante",
  gestion: "Gestion",
  propuestas: "Propuestas",
  escandalo: "Escandalo",
  analisis_politico: "Analisis politico",
  decepcion_politica: "Decepcion politica",
  incoherencia: "Incoherencia",
}

export const TONE_COLORS: Record<string, string> = {
  favorable: "#10B981",
  neutro: "#94A3B8",
  critico: "#F59E0B",
  hostil: "#EF4444",
}

export const TONE_ORDER = ["favorable", "neutro", "critico", "hostil"] as const

export const PARTY_COLORS: Record<string, string> = {
  FP: "#F97316",
  RP: "#3B82F6",
  JP: "#22C55E",
  CD: "#F43F5E",
}

export const SHORT_NAMES: Record<string, string> = {
  bustamante: "Bustamante",
  rospigliosi: "Rospigliosi",
  barbaran: "Barbaran",
  fp_partido: "FP Partido",
  vflores: "V. Flores",
  mtorres: "M. Torres",
  pjuarez: "P. Juarez",
  amunante: "Munante",
  nyarrow: "Yarrow",
  jferia: "Feria",
  sbazan: "Bazan",
}

export const CANDIDATE_ORDER = [
  "bustamante", "rospigliosi", "barbaran", "fp_partido",
  "vflores", "mtorres", "pjuarez",
  "amunante", "nyarrow", "jferia", "sbazan",
]

export const PIE_COLORS = [
  "#EF4444", "#F59E0B", "#F97316", "#3B82F6",
  "#8B5CF6", "#10B981", "#EC4899", "#06B6D4",
  "#84CC16", "#6366F1",
]

export const PLATFORM_ICONS: Record<string, string> = {
  x: "𝕏",
  facebook: "FB",
  tiktok: "TK",
  instagram: "IG",
  youtube: "YT",
  whatsapp: "WA",
}

export const PLATFORM_COLORS: Record<string, string> = {
  x: "#000000",
  facebook: "#1877F2",
  tiktok: "#000000",
  instagram: "#E4405F",
  youtube: "#FF0000",
  whatsapp: "#25D366",
}

export const TABS = [
  { key: "resumen", label: "Panorama" },
  { key: "perfiles", label: "Perfiles" },
  { key: "narrativas", label: "Narrativas" },
  { key: "prensa", label: "Prensa" },
  { key: "listening", label: "Explorador" },
] as const

export type TabKey = (typeof TABS)[number]["key"]
