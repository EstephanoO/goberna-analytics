// ─── Fuente única de verdad: candidatos y sus perfiles ───────────────────────

export type Platform = "facebook" | "instagram" | "tiktok" | "x" | "whatsapp" | "youtube" | "web"

export type SourceLayer =
  | 1  // Owned: posts propios
  | 2  // Press: prensa digital (Google Search)
  | 3  // X: menciones en Twitter
  | 4  // TikTok: menciones y perfiles
  | 5  // Instagram: hashtags y comentarios
  | 6  // Facebook curado: páginas de terceros
  | 7  // Comments: comentarios en posts virales

export interface CandidateProfile {
  id:           string
  name:         string
  party:        string
  partyShort:   string
  group:        "fujimorismo" | "otros"
  keywords:     string[]           // términos de búsqueda para menciones
  accounts: {
    platform:            Platform
    url:                 string
    handle?:             string
    pendingVerification?: boolean   // URL sin confirmar — no scrapear
  }[]
}

export const CANDIDATES: CandidateProfile[] = [
  // ── FUJIMORISMO ─────────────────────────────────────────────────────────────
  {
    id:         "rospigliosi",
    name:       "Fernando Rospigliosi",
    party:      "Fuerza Popular",
    partyShort: "FP",
    group:      "fujimorismo",
    keywords:   ["Fernando Rospigliosi", "Rospigliosi", "@rospigliosi"],
    accounts: [
      {
        platform: "facebook",
        url:      "https://www.facebook.com/profile.php?id=100063375091471",
        handle:   "profile.100063375091471",
      },
    ],
  },
  {
    id:         "barbaran",
    name:       "Rosangella Barbarán",
    party:      "Fuerza Popular",
    partyShort: "FP",
    group:      "fujimorismo",
    keywords:   ["Rosangella Barbarán", "Rosangella Barbaran", "@RosangellaB"],
    accounts: [
      {
        platform: "facebook",
        url:      "https://www.facebook.com/rosangellabarbaran/",
        handle:   "rosangellabarbaran",
      },
    ],
  },
  {
    id:         "bustamante",
    name:       "Ernesto Bustamante Donayre",
    party:      "Fuerza Popular",
    partyShort: "FP",
    group:      "fujimorismo",
    keywords:   [
      "Ernesto Bustamante",
      "Bustamante Donayre",
      "Bustamante congresista",
      "Bustamante FP",
      "Bustamante Fuerza Popular",
      "Bustamante Senado",
    ],
    accounts: [
      {
        platform: "facebook",
        url:      "https://www.facebook.com/profile.php?id=61586131097439",
        handle:   "profile.61586131097439",
      },
      {
        // Página de campaña Senado 2026 (linkeada desde ernestobustamante.com)
        platform: "facebook",
        url:      "https://www.facebook.com/profile.php?id=61587161794843",
        handle:   "profile.61587161794843",
      },
      {
        platform: "instagram",
        url:      "https://www.instagram.com/ernestobustamante2026/",
        handle:   "ernestobustamante2026",
      },
      {
        platform: "tiktok",
        url:      "https://www.tiktok.com/@ernesto.bustamante.pe",
        handle:   "ernesto.bustamante.pe",
        pendingVerification: true, // No está en su web oficial
      },
    ],
  },
  {
    id:         "vflores",
    name:       "Víctor Flores Ruiz",
    party:      "Fuerza Popular",
    partyShort: "FP",
    group:      "fujimorismo",
    keywords:   ["Víctor Flores Ruiz", "Victor Flores Ruiz", "VictorFloresRZ"],
    accounts: [
      {
        platform: "facebook",
        url:      "https://www.facebook.com/VictorFloresRZ/",
        handle:   "VictorFloresRZ",
      },
    ],
  },
  {
    id:         "mtorres",
    name:       "Miguel Torres",
    party:      "Fuerza Popular",
    partyShort: "FP",
    group:      "fujimorismo",
    keywords:   ["Miguel Torres FP", "Miguel Torres Fuerza Popular", "mikitorresfp"],
    accounts: [
      {
        platform: "facebook",
        url:      "https://www.facebook.com/mikitorresfp/",
        handle:   "mikitorresfp",
      },
    ],
  },
  {
    id:         "pjuarez",
    name:       "Patricia Juárez",
    party:      "Fuerza Popular",
    partyShort: "FP",
    group:      "fujimorismo",
    keywords:   ["Patricia Juárez", "Patricia Juarez", "patriciajuarez.oficial"],
    accounts: [
      {
        platform: "facebook",
        url:      "https://www.facebook.com/patriciajuarez.oficial",
        handle:   "patriciajuarez.oficial",
      },
    ],
  },

  // ── FUERZA POPULAR (partido) ─────────────────────────────────────────────────
  {
    id:         "fp_partido",
    name:       "Fuerza Popular",
    party:      "Fuerza Popular",
    partyShort: "FP",
    group:      "fujimorismo",
    keywords:   [
      "Fuerza Popular Peru",
      "FuerzaPopularPe",
      "bancada naranja Peru",
      "mafia naranja Peru",
      "fujis congreso Peru",
      "fujitrolls Peru",
      "fujimorismo 2026",
    ],
    accounts: [
      { platform: "facebook",  url: "https://www.facebook.com/FuerzaPopularPe/",  handle: "FuerzaPopularPe" },
      { platform: "instagram", url: "https://www.instagram.com/fuerzapopular_/",   handle: "fuerzapopular_" },
      { platform: "x",         url: "https://x.com/FuerzaPopular__",              handle: "FuerzaPopular__" },
      { platform: "tiktok",    url: "https://www.tiktok.com/@fuerzapopular_",     handle: "fuerzapopular_" },
    ],
  },

  // ── OTROS PARTIDOS ───────────────────────────────────────────────────────────
  {
    id:         "jferia",
    name:       "José Feria Madrid",
    party:      "Juntos por el Perú",
    partyShort: "JP",
    group:      "otros",
    keywords:   ["José Feria", "Jose Feria", "Pepe Feria", "pepeferia2026"],
    accounts: [
      {
        platform: "facebook",
        url:      "https://www.facebook.com/pepeferia2026",
        handle:   "pepeferia2026",
      },
    ],
  },
  {
    id:         "amunante",
    name:       "Alejandro Muñante",
    party:      "Renovación Popular",
    partyShort: "RP",
    group:      "otros",
    keywords:   ["Alejandro Muñante", "Alejandro Munante", "Muñante"],
    accounts: [
      {
        platform: "facebook",
        url:      "https://www.facebook.com/AlejoMunanteCongresista/",
        handle:   "AlejoMunanteCongresista",
      },
    ],
  },
  {
    id:         "nyarrow",
    name:       "Norma Yarrow",
    party:      "Renovación Popular",
    partyShort: "RP",
    group:      "otros",
    keywords:   ["Norma Yarrow", "normayarrow4", "normayarrow_"],
    accounts: [
      {
        platform: "facebook",
        url:      "https://www.facebook.com/normayarrow4",
        handle:   "normayarrow4",
      },
      {
        platform: "instagram",
        url:      "https://www.instagram.com/normayarrow_",
        handle:   "normayarrow_",
      },
      {
        platform: "whatsapp",
        url:      "https://www.whatsapp.com/channel/0029VaktxCHHFxP8djsbwx09",
        handle:   "canal_oficial",
        // Seguidores conocidos: 282 (dato manual, fecha de hoy)
      },
    ],
  },
  {
    id:         "sbazan",
    name:       "Sigrid Bazán",
    party:      "Cambio Democrático",
    partyShort: "CD",
    group:      "otros",
    keywords:   ["Sigrid Bazán", "Sigrid Bazan", "sigridbazan"],
    accounts: [
      {
        platform: "facebook",
        url:      "https://www.facebook.com/sigridbazan",
        handle:   "sigridbazan",
      },
    ],
  },
]

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Todos los candidatos con URLs verificadas y listas para scrapear */
export const SCRAPPABLE_CANDIDATES = CANDIDATES.map((c) => ({
  ...c,
  accounts: c.accounts.filter((a) => !a.pendingVerification),
}))

/** Candidatos con URLs pendientes de verificar */
export const PENDING_VERIFICATION = CANDIDATES.flatMap((c) =>
  c.accounts
    .filter((a) => a.pendingVerification)
    .map((a) => ({ candidate: c.name, platform: a.platform, url: a.url }))
)

/** Todos los keywords juntos para búsquedas cross-platform */
export const ALL_KEYWORDS = CANDIDATES.flatMap((c) => c.keywords)

/** Busca candidato por id */
export const getCandidateById = (id: string) =>
  CANDIDATES.find((c) => c.id === id)
