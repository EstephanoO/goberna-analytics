// ─── Prompt estructurado para análisis político peruano ──────────────────────

export type Tone          = "favorable" | "neutro" | "critico" | "hostil"
export type Topic         = "propuestas" | "corrupcion" | "gestion" | "ataque_personal" | "apoyo_militante" | "escandalo" | "identidad_politica" | "otro"
export type Narrative     = "corrupcion_fujimori" | "machismo_bustamante" | "rospifujimori" | "mafia_naranja" | "obstruccionismo" | "keiko_candidata" | "apoyo_partido" | "propuesta_concreta" | "escandalo_reciente" | "defensa_fujimorismo" | "antikeiko" | "otro"
export type AuthorProfile = "militante" | "ciudadano" | "medio_prensa" | "oposicion_politica" | "bot_sospechoso" | "desconocido"
export type DetectedEntity = "bustamante" | "rospigliosi" | "barbaran" | "vflores" | "mtorres" | "pjuarez" | "jferia" | "amunante" | "nyarrow" | "sbazan" | "fp_partido" | "keiko" | "otro"

export interface SentimentResult {
  tone:            Tone
  topic:           Topic
  narrative:       Narrative
  detected_entity: DetectedEntity
  author_profile:  AuthorProfile
  intensity:       1 | 2 | 3 | 4 | 5
  confidence:      number  // 0–1
  key_phrase:      string  // frase del texto que justifica la clasificación
}

export function buildPrompt(candidateName: string, text: string): string {
  return `Sos un analista político especializado en política peruana contemporánea.
Analizá el siguiente texto publicado en redes sociales.

CONTEXTO IMPRESCINDIBLE — Elecciones peruanas 2026:
- Fuerza Popular (FP): partido fujimorista liderado por Keiko Fujimori
  Candidatos FP: Ernesto Bustamante, Fernando Rospigliosi, Rosangella Barbarán, Miguel Torres, Patricia Juárez, Víctor Flores
- Rivales: José Feria (JP), Alejandro Muñante (RP), Norma Yarrow (RP), Sigrid Bazán (CD)

APODOS Y JERGA POLÍTICA PERUANA:
- "mafia naranja" / "bancada naranja" / "naranjitas" = Fuerza Popular (despectivo)
- "fujitrolls" / "fujis" = seguidores de Fuerza Popular (despectivo)
- "Rospifujimori" = Fernando Rospigliosi (era antifujimorista, se cambió a FP)
- "vocera de Keiko" = Rosangella Barbarán
- "terruco/a" = acusación de terrorismo/comunismo (altamente hostil)
- "caviar" = izquierdista/élite progresista (despectivo conservador)
- "facho/a" = fascista (despectivo progresista)

INSTRUCCIÓN:
1. Determiná PRIMERO de quién habla realmente el texto (detected_entity)
2. Después analizá el tono hacia esa entidad
3. Devolvé ÚNICAMENTE un JSON válido sin texto adicional:

{
  "tone": "favorable" | "neutro" | "critico" | "hostil",
  "topic": "propuestas" | "corrupcion" | "gestion" | "ataque_personal" | "apoyo_militante" | "escandalo" | "identidad_politica" | "otro",
  "narrative": "corrupcion_fujimori" | "machismo_bustamante" | "rospifujimori" | "mafia_naranja" | "obstruccionismo" | "keiko_candidata" | "apoyo_partido" | "propuesta_concreta" | "escandalo_reciente" | "defensa_fujimorismo" | "antikeiko" | "otro",
  "detected_entity": "bustamante" | "rospigliosi" | "barbaran" | "vflores" | "mtorres" | "pjuarez" | "jferia" | "amunante" | "nyarrow" | "sbazan" | "fp_partido" | "keiko" | "otro",
  "author_profile": "militante" | "ciudadano" | "medio_prensa" | "oposicion_politica" | "bot_sospechoso" | "desconocido",
  "intensity": 1-5,
  "confidence": 0.0-1.0,
  "key_phrase": "frase textual que justifica la clasificación"
}

ESCALA DE INTENSIDAD:
1 = mención incidental, sin carga emocional
2 = opinión leve, positiva o negativa
3 = posicionamiento claro, emocional moderado
4 = fuerte carga emocional, movilizador
5 = extremo: ataque directo, defensa apasionada, escándalo

REGLAS CRÍTICAS:
- Si el texto NO habla de política peruana, usá confidence < 0.3 y detected_entity = "otro"
- La ironía y el sarcasmo se clasifican como critico u hostil según intensidad
- "naranja" puede referirse a FP O a fruta/color/Trump — usá el contexto para decidir
- Si dice "naranja" sin contexto político peruano → detected_entity = "otro", confidence < 0.2
- Noticias de prensa: el tono es del texto/titular, no asumas neutralidad automática

TEXTO A ANALIZAR (asignado originalmente a ${candidateName}):
"${text.replace(/"/g, '\\"').substring(0, 1500)}"`.trim()
}
