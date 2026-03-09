# agents.md — Fuerza Popular Social Listening 2026
> Fuente única de verdad para todo agente que trabaje en este proyecto.
> Si algo en este archivo contradice tus suposiciones, este archivo gana.

---

## LO PRIMERO QUE DEBE HACER UN AGENTE NUEVO

Antes de tocar cualquier cosa, correr estas dos queries para conocer el estado real:

```sql
-- 1. Estado de menciones y ruido
SELECT source_layer, platform, COUNT(*) AS total,
  COUNT(*) FILTER (WHERE narrative_tags @> ARRAY['noise:extraregional']) AS noise,
  COUNT(*) FILTER (WHERE narrative_tags @> ARRAY['peru:confirmed']) AS peru_confirmed
FROM mentions GROUP BY 1, 2 ORDER BY 1;

-- 2. Progreso de sentimiento
SELECT m.candidate_id, s.tone, COUNT(*)
FROM sentiment s JOIN mentions m ON m.id = s.mention_id
GROUP BY 1, 2 ORDER BY 1, COUNT(*) DESC;
```

Los números del `agents.md` son una foto del momento en que se actualizó — la DB siempre tiene la verdad.

---

## Contexto del proyecto

Sistema de **social listening político** para las elecciones peruanas 2026.
Trackea qué dice la gente **sobre** 11 entidades (10 candidatos + 1 partido) en Facebook, Instagram, TikTok y X/Twitter.
El resultado final es un dashboard estático Next.js con sentimiento, narrativas y tendencias.

**Cliente principal**: Ernesto Bustamante Donayre (FP)
**Colaboradores directos**: Fernando Rospigliosi (FP), Rosangella Barbarán (FP)
**Aliados FP comparativos**: Víctor Flores, Miguel Torres, Patricia Juárez
**Enemigos comparativos**: José Feria (JP), Alejandro Muñante (RP), Norma Yarrow (RP), Sigrid Bazán (CD)
**Entidad partido**: Fuerza Popular (marca institucional)

---

## Infraestructura

| Recurso | Valor |
|---|---|
| **Proyecto** | `/Users/milaa/sandbox/scrap/fuerza-popular/` |
| **Neon project ID** | `steep-mud-86608348` |
| **Neon branch** | `br-nameless-cherry-ai9lgktf` (producción) |
| **Neon database** | `neondb` |
| **Apify account** | paid — usar actores reales |
| **Gemini key** | `(ver .env.local)` |
| **Gemini model** | `gemini-2.5-flash-lite-preview-06-17` |
| **Horizonte temporal** | 3 meses hacia atrás desde hoy (desde ~2025-12-09) |

### Variables de entorno (`.env.local`)
```
DATABASE_URL=...
APIFY_TOKEN=...
GEMINI_API_KEY=your_gemini_api_key_here
```

---

## Entidades tracked (`lib/candidates.ts`)

> Modelo: `CANDIDATES: CandidateProfile[]` — fuente única de verdad en código.
> `fp_partido` se trata como "candidato" por pragmatismo (Opción A acordada).

| id | nombre | partido | group | cuentas |
|---|---|---|---|---|
| `bustamante` | Ernesto Bustamante Donayre | Fuerza Popular (FP) | fujimorismo | FB |
| `rospigliosi` | Fernando Rospigliosi | Fuerza Popular (FP) | fujimorismo | FB |
| `barbaran` | Rosangella Barbarán | Fuerza Popular (FP) | fujimorismo | FB |
| `vflores` | Víctor Flores Ruiz | Fuerza Popular (FP) | fujimorismo | FB |
| `mtorres` | Miguel Torres | Fuerza Popular (FP) | fujimorismo | FB |
| `pjuarez` | Patricia Juárez | Fuerza Popular (FP) | fujimorismo | FB |
| `jferia` | José Feria Madrid | Juntos por el Perú (JP) | otros | FB |
| `amunante` | Alejandro Muñante | Renovación Popular (RP) | otros | FB |
| `nyarrow` | Norma Yarrow | Renovación Popular (RP) | otros | FB, IG, WhatsApp |
| `sbazan` | Sigrid Bazán | Cambio Democrático (CD) | otros | FB |
| `fp_partido` | Fuerza Popular (partido) | Fuerza Popular (FP) | fujimorismo | FB, IG, X, TikTok |

### Cuentas oficiales de `fp_partido`
```
facebook:  https://www.facebook.com/FuerzaPopularPe/     handle: FuerzaPopularPe
instagram: https://www.instagram.com/fuerzapopular_/      handle: fuerzapopular_
x:         https://x.com/FuerzaPopular__                  handle: FuerzaPopular__
tiktok:    https://www.tiktok.com/@fuerzapopular_         handle: fuerzapopular_
```

> ✅ `fp_partido` agregado a Neon DB (candidates + accounts) y a `lib/candidates.ts`.

---

## Schema de base de datos

### Tablas principales

```sql
candidates        -- id (text PK), name, party, party_short, notes, created_at
accounts          -- id (uuid), candidate_id (FK), platform, handle, url, is_official
                  -- UNIQUE(candidate_id, platform, url)
followers_snapshot-- id, candidate_id, platform, followers, following, post_count,
                  --   snapshot_date, scraped_at
                  -- INDEX: idx_followers_candidate(candidate_id, snapshot_date)
mentions          -- id (uuid), candidate_id, source_layer (1-7), source_type, platform,
                  --   text, author_handle, author_type, url, published_at, scraped_at,
                  --   likes, comments, shares, views, narrative_tags (text[]), raw_data
                  -- INDEX: idx_mentions_candidate, idx_mentions_published,
                  --         idx_mentions_platform, idx_mentions_source_type
sentiment         -- id (uuid), mention_id (FK cascade), tone, topic, author_profile,
                  --   intensity (1-5), confidence (0-1), key_phrase, model,
                  --   processed_at
                  -- UNIQUE(mention_id)
                  -- INDEX: idx_sentiment_tone
```

### Capas de datos (`source_layer`)

| Layer | Tipo | Descripción |
|---|---|---|
| 1 | `own_post` | Posts propios de páginas oficiales FB |
| 2 | `press` | Prensa digital (Google News via Playwright) — ✅ 341 artículos |
| 3 | `tweet` | Menciones en X/Twitter |
| 4 | `tiktok_video` | Videos TikTok |
| 5 | `instagram` | Instagram — no implementado |
| 6 | `fb_search_post` | Facebook Search quirúrgico (terceros) |
| 7 | `comment` | Comentarios en posts virales — no implementado |

### Reglas SQL críticas

```sql
-- narrative_tags es text[] — NUNCA usar LIKE, siempre operador @>
WHERE narrative_tags @> ARRAY['noise:extraregional']   -- ✅ correcto
WHERE narrative_tags LIKE '%noise%'                    -- ❌ rompe

-- Menciones útiles (sin ruido) para sentimiento
WHERE source_layer != 3
   OR narrative_tags IS NULL
   OR NOT (narrative_tags @> ARRAY['noise:extraregional'])

-- Progreso de sentimiento por candidato
SELECT m.candidate_id, s.tone, COUNT(*)
FROM sentiment s JOIN mentions m ON m.id = s.mention_id
GROUP BY 1, 2 ORDER BY 1, COUNT(*) DESC;

-- Menciones pendientes de sentimiento
SELECT m.candidate_id, COUNT(*) FROM mentions m
LEFT JOIN sentiment s ON s.mention_id = m.id
WHERE s.id IS NULL AND m.source_layer IN (1,3,6)
  AND (m.source_layer != 3
       OR m.narrative_tags IS NULL
       OR NOT (m.narrative_tags @> ARRAY['noise:extraregional']))
GROUP BY 1;
```

### Limitaciones del Neon serverless driver

```typescript
// ❌ NO funciona — driver no soporta arrays en ANY()
WHERE candidate_id = ANY(${['a','b']})

// ❌ NO funciona — interpolación condicional
${condition ? DB`WHERE x = 1` : DB``}

// ✅ Solución: queries separadas hardcodeadas por branch
const rows = ONLY_ID
  ? await DB`SELECT ... WHERE candidate_id = ${ONLY_ID}`
  : await DB`SELECT ... -- sin filtro de candidato`
```

---

## Estado de datos en Neon (al 2026-03-09)

> ⚠️ Estos números son una foto. Siempre verificar con la query del bloque "LO PRIMERO".

```
candidates:                        11 rows  ✅ incluye fp_partido
accounts:                          16 rows  ✅ incluye 4 cuentas de fp_partido
followers_snapshot:                11 rows

mentions:                      10,260 total
  layer 1 (FB owned posts):       280 rows  — todos los candidatos incluyendo fp_partido
  layer 2 (Press/Google News):    341 rows  ✅ NUEVO — todos los candidatos (scrape vía Playwright)
  layer 3 (X/Twitter):          9,528 rows  — todos los candidatos incluyendo fp_partido
    → noise:extraregional:       1,221 tagged
    → peru:confirmed:            4,292 tagged
    → sin clasificar:            4,015
  layer 4 (TikTok):                 7 rows
  layer 6 (FB Search):             12 rows  — corrió parcialmente
  layer 7 (Comments):              92 rows  — 90 FB + 2 YouTube

sentiment:                       9,170 rows  ✅ (89% coverage)
  → Pendientes: 84 menciones sin sentimiento (barbaran 36, fp_partido 29, rospigliosi 12, otros 7)
  → 2 registros con tone='apoyo_militante' inválido (barbaran, fp_partido)
```

### Notas históricas
- Las queries de "Fuerza Popular" en `12_scrape_x.ts` estaban originalmente asignadas a `barbaran` como candidato proxy.
  **Corregido el 2026-03-09**: ahora están bajo `fp_partido`. No revertir.
- Press (layer 2) scrapeado el 2026-03-09 vía Google News con Playwright headless Chromium.

---

## Actores Apify y configuración

| Actor | Uso | Parámetros clave |
|---|---|---|
| `apify/facebook-pages-scraper` | Info de página (followers, likes) | `startUrls`, `timeout`, `memory` |
| `apify/facebook-posts-scraper` | Posts propios FB | `startUrls`, `resultsLimit` (NO `maxPosts`), `timeout`, `memory` |
| `danek/facebook-search-ppr` | FB Search por keyword | `query`, `search_type: "posts"`, `max_posts`, `start_date`, `end_date` |
| `apidojo/tweet-scraper` | X/Twitter keyword search | `searchTerms`, `maxTweets`, `start`, `end`, `timeout`, `memory` |

### Reglas generales Apify
- Usar `timeout` (segundos), NO `timeoutSecs`
- Usar `memory` (MB), NO `memoryMbytes`
- `resultsLimit` para FB posts scraper (NO `maxPosts`)
- **X/Twitter**: toda query DEBE incluir "Peru" — sin eso hay ruido masivo latinoamericano

---

## Scripts

| Script | Estado | Uso |
|---|---|---|
| `00_check_setup.ts` | ✅ util | Verifica configuración |
| `01_scrape_owned.ts` | ✅ completo | FB posts propios — todos los candidatos incluyendo fp_partido |
| `09_sentiment.ts` | ✅ corrido | Gemini sentiment — 9,170/10,260 procesados (89%) |
| `11_scrape_fb_sources.ts` | ❌ deprecated | Enfoque antiguo. Yield bajísimo. **No usar** |
| `12_scrape_x.ts` | ✅ completo | X/Twitter — todos los candidatos incluyendo fp_partido |
| `13_scrape_tiktok.ts` | ✅ completo | TikTok — 7 videos, cobertura baja |
| `15_scrape_fb_search.ts` | 🟡 parcial | FB Search quirúrgico — corrió parcialmente |
| `16_clean_x_noise.ts` | ✅ corrido | Clasificador de ruido X — corrió sobre todos los datos |
| `17_scrape_news.ts` | ✅ completo | Google News Playwright scraper — 341 artículos, todos los candidatos |
| `seed_sources.ts` | ✅ completo | Seeds iniciales |

### Cómo correr los scripts

```bash
# FB owned posts — un candidato
npx tsx scripts/01_scrape_owned.ts fp_partido

# X/Twitter — un candidato
npx tsx scripts/12_scrape_x.ts fp_partido

# FB Search — un candidato
npx tsx scripts/15_scrape_fb_search.ts fp_partido

# Clasificador de ruido X (correr después de 12_scrape_x)
npx tsx scripts/16_clean_x_noise.ts

# Google News / Prensa — todos los candidatos (usa Playwright, no Apify)
npx tsx scripts/17_scrape_news.ts

# Sentimiento — por capa, 500 a la vez
npx tsx scripts/09_sentiment.ts --layer=1 --limit=500
npx tsx scripts/09_sentiment.ts --layer=3 --limit=500
npx tsx scripts/09_sentiment.ts --layer=6 --limit=500

# Dry run para verificar sin gastar créditos
npx tsx scripts/09_sentiment.ts --dry-run
```

---

## Módulo Gemini (`lib/sentiment/gemini.ts`)

### Regla crítica: lazy init

```typescript
// ✅ CORRECTO — lazy init con getClient()
function getClient() {
  return new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)
}

// ❌ INCORRECTO — init a nivel de módulo (dotenv aún no corrió)
const client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)
```

### Configuración
- **Versión SDK**: `@google/generative-ai@0.24.1`
- **Batch**: 15 requests en paralelo con 500ms de delay entre batches
- **Tones válidos**: `favorable | neutro | critico | hostil`
- **Tabla destino**: `sentiment` con `UNIQUE(mention_id)`
- **Campo timestamp**: `processed_at` (NO `analyzed_at`)

---

## Narrativas de ataque conocidas

### Contra FP / fujimorismo (general)
- Corrupción / legado Fujimori
- Autoritarismo / obstruccionismo parlamentario
- Apodos: "mafia naranja", "fujitrolls", "bancada naranja", "fujis", "naranjitas"

### Contra Bustamante específicamente
- Machismo en ciencia (declaración viral)
- Seguridad ciudadana individualista

### Contra Rospigliosi
- Cambio ideológico (era antifujimorista, ahora FP)
- Fraude electoral
- Apodo: "Rospifujimori"

### Contra Barbarán
- Defensora incondicional de Keiko
- Estilo confrontacional / ultraderecha
- Apodo: "vocera de Keiko"

---

## Dashboard (`app/`)

| Componente | Estado | Qué muestra |
|---|---|---|
| `Dashboard.tsx` | ✅ | Shell principal con tabs |
| `tabs/PanoramaTab.tsx` | ✅ | Resumen general: KPIs, sentimiento, top menciones |
| `tabs/ProfilesTab.tsx` | ✅ | Perfiles por candidato |
| `tabs/NarrativasTab.tsx` | ✅ | Narrativas detectadas |
| `tabs/PrensaTab.tsx` | ✅ NUEVO | Cobertura mediática: fuentes, temas, artículos |
| `tabs/ExplorerTab.tsx` | ✅ | Explorador de menciones con filtros |
| `shared/constants.ts` | ✅ | TABS, TONE_COLORS, SHORT_NAMES, etc. |
| `shared/ui.tsx` | ✅ | fmtNum, fmtDate, ToneBadge, truncate, etc. |
| `shared/MentionModal.tsx` | ✅ | Modal de detalle de mención |

### `lib/dashboard-data.ts` — queries server-side
- 18 queries SQL que alimentan todas las tabs
- Tipos: `DashboardData`, `Mention`, `NewsArticle`, `NewsBySource`, `NewsByCandidate`, `NewsTopicRow`
- Incluye datos de prensa (queries 15-18): artículos, fuentes, candidatos, temas

---

## Flujo completo

```
Fase 0 — Google Discovery (encontrar DÓNDE vive la conversación)  [skipped]
Fase 1 — X/Twitter + TikTok keyword search (3 meses)              ✅ DONE
Fase 2 — Facebook Search quirúrgico por candidato                  🟡 PARCIAL (corrió parcialmente)
Fase 2b — Google News / Prensa digital                             ✅ DONE (341 artículos)
Fase 3 — Análisis sentimiento Gemini 2.5 Flash Lite                ✅ 89% (9,170/10,260 — 84 pendientes)
Fase 4 — Dashboard con sentimiento + narrativas                    ✅ DONE (5 tabs funcionales)
```

---

## Próximos pasos (en orden)

1. **Terminar sentimiento pendiente** — 84 menciones sin analizar:
   ```bash
   npx tsx scripts/09_sentiment.ts --layer=1 --limit=500
   npx tsx scripts/09_sentiment.ts --layer=3 --limit=500
   ```
2. **Fix 2 registros con tone='apoyo_militante'** — tono inválido en barbaran y fp_partido
3. **Mejorar cobertura de datos**:
   - Scrapear Instagram (`fp_partido`, `bustamante`) — requiere crear `14_scrape_ig.ts`
   - Ampliar FB Search quirúrgico (`15_scrape_fb_search.ts`) para candidatos con pocos datos
   - Scrapear comentarios en posts virales (layer 7)
4. **Mejoras del dashboard**:
   - Timeline de menciones en el tiempo
   - Comparativa directa entre candidatos
   - Export a PDF/CSV

---

## Queries de verificación útiles

```sql
-- Estado general de menciones
SELECT source_layer, platform, COUNT(*),
  COUNT(*) FILTER (WHERE narrative_tags @> ARRAY['noise:extraregional']) AS noise,
  COUNT(*) FILTER (WHERE narrative_tags @> ARRAY['peru:confirmed']) AS confirmed
FROM mentions GROUP BY 1, 2 ORDER BY 1;

-- Progreso sentimiento por candidato y tono
SELECT c.name, s.tone, COUNT(*)
FROM sentiment s
JOIN mentions m ON m.id = s.mention_id
JOIN candidates c ON c.id = m.candidate_id
GROUP BY 1, 2 ORDER BY 1, COUNT(*) DESC;

-- Candidatos sin ningún sentimiento
SELECT m.candidate_id, COUNT(*) AS sin_sentimiento
FROM mentions m LEFT JOIN sentiment s ON s.mention_id = m.id
WHERE s.id IS NULL AND m.source_layer IN (1, 3, 6)
  AND (m.source_layer != 3
       OR m.narrative_tags IS NULL
       OR NOT (m.narrative_tags @> ARRAY['noise:extraregional']))
GROUP BY 1 ORDER BY 2 DESC;

-- Top tweets hostiles por candidato
SELECT m.candidate_id, m.text, m.likes, s.intensity, s.key_phrase
FROM sentiment s
JOIN mentions m ON m.id = s.mention_id
WHERE s.tone = 'hostil'
ORDER BY m.likes DESC LIMIT 20;
```
