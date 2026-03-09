// ─── Motor de sentimiento con Gemini 2.5 Flash Lite ──────────────────────────
import { GoogleGenerativeAI } from "@google/generative-ai"
import { buildPrompt, type SentimentResult } from "./prompt"

const MODEL = "gemini-2.5-flash-lite"

function getClient() {
  const key = process.env.GEMINI_API_KEY
  if (!key) throw new Error("GEMINI_API_KEY no está definido en .env.local")
  return new GoogleGenerativeAI(key)
}

// ─── Analizar un texto individual ────────────────────────────────────────────
export async function analyzeSentimentGemini(
  candidateName: string,
  text:          string,
): Promise<SentimentResult | null> {
  try {
    const model    = getClient().getGenerativeModel({ model: MODEL })
    const prompt   = buildPrompt(candidateName, text)
    const result   = await model.generateContent(prompt)
    const raw      = result.response.text().trim()

    // Limpiar posibles markdown code blocks que Gemini a veces incluye
    const clean = raw
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim()

    return JSON.parse(clean) as SentimentResult
  } catch (err) {
    // No loguear cada error individual — el caller maneja el conteo
    return null
  }
}

// ─── Tipos de batch ──────────────────────────────────────────────────────────
export interface BatchItem {
  mentionId:     string
  candidateName: string
  text:          string
}

// ─── Procesar en batch con rate limiting ──────────────────────────────────────
// Gemini 2.5 Flash Lite: 30 RPM en free tier, 1000 RPM en paid
// Usamos 15 paralelas para ser conservadores
export async function analyzeBatchGemini(
  items:       BatchItem[],
  onProgress?: (done: number, total: number, errors: number) => void,
): Promise<Map<string, SentimentResult>> {
  const results  = new Map<string, SentimentResult>()
  const PARALLEL = 15   // llamadas simultáneas
  const DELAY_MS = 500  // pausa entre batches (evita 429)

  let errorCount = 0

  for (let i = 0; i < items.length; i += PARALLEL) {
    const batch = items.slice(i, i + PARALLEL)

    const settled = await Promise.allSettled(
      batch.map(async (item) => {
        const result = await analyzeSentimentGemini(item.candidateName, item.text)
        return { mentionId: item.mentionId, result }
      })
    )

    for (const s of settled) {
      if (s.status === "fulfilled" && s.value.result) {
        results.set(s.value.mentionId, s.value.result)
      } else {
        errorCount++
      }
    }

    onProgress?.(Math.min(i + PARALLEL, items.length), items.length, errorCount)

    if (i + PARALLEL < items.length) {
      await new Promise(r => setTimeout(r, DELAY_MS))
    }
  }

  return results
}
