// ─── Cliente Apify centralizado ───────────────────────────────────────────────
import { ApifyClient } from "apify-client"

if (!process.env.APIFY_TOKEN) {
  throw new Error("APIFY_TOKEN no está definido en .env.local")
}

export const apify = new ApifyClient({ token: process.env.APIFY_TOKEN })

// ─── IDs de actores verificados en Apify Store ────────────────────────────────
export const ACTORS = {
  // Capa 1 + 6: páginas y posts de Facebook
  FB_PAGES:    "apify/facebook-pages-scraper",    // 4.8★ — followers, info de página
  FB_POSTS:    "apify/facebook-posts-scraper",    // 4.8★ — posts + engagement
  FB_COMMENTS: "apify/facebook-comments-scraper", // comentarios en posts específicos
  FB_SEARCH:   "apify/facebook-search-scraper",   // 4.9★ — búsqueda de páginas

  // Capa 2: prensa digital vía Google
  GOOGLE:      "apify/google-search-scraper",     // 4.8★ — SERPs con filtro de sitio
  WEB_CRAWLER: "apify/website-content-crawler",   // 4.6★ — texto completo de artículos

  // Capa 3: X / Twitter
  TWITTER:     "apidojo/tweet-scraper",           // 4.3★ — búsqueda + perfiles

  // Capa 4: TikTok
  TIKTOK:      "clockworks/tiktok-scraper",       // 4.7★ — perfiles + búsqueda

  // Capa 5: Instagram
  INSTAGRAM:   "apify/instagram-scraper",         // 4.7★ — perfiles + hashtags
} as const

// ─── Helper: correr actor y devolver items tipados ────────────────────────────
export async function runActor<T extends Record<string, unknown> = Record<string, unknown>>(
  actorId: string,
  input: Record<string, unknown>,
  options?: { timeout?: number; memory?: number }
): Promise<T[]> {
  const run = await apify.actor(actorId).call(input, {
    timeout: options?.timeout ?? 300,
    memory:  options?.memory  ?? 1024,
  })

  const { items } = await apify.dataset<T>(run.defaultDatasetId).listItems()
  return items
}
