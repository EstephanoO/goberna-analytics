// ─── Motor de análisis de sentimiento ────────────────────────────────────────
import OpenAI from "openai"
import { buildPrompt, type SentimentResult } from "./prompt"

if (!process.env.OPENAI_API_KEY) {
  throw new Error("OPENAI_API_KEY no está definido en .env.local")
}

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

// ─── Analizar un texto individual ─────────────────────────────────────────────
export async function analyzeSentiment(
  candidateName: string,
  text: string
): Promise<SentimentResult | null> {
  try {
    const response = await openai.chat.completions.create({
      model:       "gpt-4o-mini",
      messages:    [{ role: "user", content: buildPrompt(candidateName, text) }],
      temperature: 0.1,      // bajo para clasificaciones consistentes
      max_tokens:  200,
    })

    const raw = response.choices[0]?.message?.content?.trim()
    if (!raw) return null

    return JSON.parse(raw) as SentimentResult
  } catch (err) {
    console.error(`[sentiment] Error analizando texto: ${err}`)
    return null
  }
}

// ─── Procesar en batch para reducir costos ────────────────────────────────────
export interface BatchItem {
  mentionId:     string
  candidateName: string
  text:          string
}

export async function analyzeBatch(
  items: BatchItem[],
  onProgress?: (done: number, total: number) => void
): Promise<Map<string, SentimentResult>> {
  const results = new Map<string, SentimentResult>()
  const BATCH_SIZE = 20  // 20 llamadas paralelas máximo — balance velocidad/costo
  const DELAY_MS   = 200 // pequeño delay entre batches para evitar rate limit

  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const batch = items.slice(i, i + BATCH_SIZE)

    const batchResults = await Promise.allSettled(
      batch.map(async (item) => {
        const result = await analyzeSentiment(item.candidateName, item.text)
        return { mentionId: item.mentionId, result }
      })
    )

    for (const settled of batchResults) {
      if (settled.status === "fulfilled" && settled.value.result) {
        results.set(settled.value.mentionId, settled.value.result)
      }
    }

    onProgress?.(Math.min(i + BATCH_SIZE, items.length), items.length)

    if (i + BATCH_SIZE < items.length) {
      await new Promise((r) => setTimeout(r, DELAY_MS))
    }
  }

  return results
}
