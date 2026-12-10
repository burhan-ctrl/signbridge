import { z } from 'npm:zod@^4'

export type SignToken = { gloss: string; confidence: number; alternatives?: string[] }

export const SpeechSchema = z.object({
  text: z.string(),
  alternatives: z.array(z.string()),
  needs_confirmation: z.boolean(),
})
export type Speech = z.infer<typeof SpeechSchema>

export const SPEECH_JSON_SCHEMA = {
  type: 'object',
  properties: {
    text: { type: 'string' },
    alternatives: { type: 'array', items: { type: 'string' } },
    needs_confirmation: { type: 'boolean' },
  },
  required: ['text', 'alternatives', 'needs_confirmation'],
  additionalProperties: false,
} as const

export function systemPrompt(language: string): string {
  return `You turn a sequence of recognized ${language} signs into natural spoken English for a hearing person who does not know sign language. Your "text" is shown on screen and read aloud by text-to-speech, in the signer's voice, so write it in the first person exactly as the signer would say it.

The input comes from an imperfect sign recognizer. Each sign has a confidence from 0 to 1 and sometimes alternative readings. Single capital letters in a row are fingerspelling; join them into one word (a name or a term).

Rules:
- Use ${language} grammar to recover the meaning. For ASL: topic-comment order, time expressions first, WH-words at the end, omitted articles and forms of "to be".
- Write one or two short, plain sentences. Do not add facts, feelings, politeness or details that the signs do not support.
- If a sign below 0.6 confidence changes the meaning, choose the most plausible reading for "text", put up to two other complete readings in "alternatives", and set "needs_confirmation" to true. Otherwise "alternatives" is empty and "needs_confirmation" is false.`
}

export function userContent(tokens: SignToken[]): string {
  const lines = tokens.map((t) => {
    const alternatives = t.alternatives?.length ? `; alternatives: ${t.alternatives.join(', ')}` : ''
    return `${t.gloss} (confidence ${t.confidence.toFixed(2)}${alternatives})`
  })
  return `<signs>\n${lines.join('\n')}\n</signs>`
}

/** Glosses with runs of single letters joined into words: ME NAME B O B → ME NAME BOB. */
export function joinFingerspelling(glosses: string[]): string[] {
  const words: string[] = []
  let spelled = ''
  for (const gloss of glosses) {
    if (/^[A-Z]$/.test(gloss)) {
      spelled += gloss
      continue
    }
    if (spelled) words.push(spelled)
    spelled = ''
    words.push(gloss)
  }
  if (spelled) words.push(spelled)
  return words
}

/** Without Claude: readable glosses, always flagged for the signer to confirm. */
export function fallbackSpeech(tokens: SignToken[]): Speech {
  const words = joinFingerspelling(tokens.map((t) => t.gloss)).map((w) => w.replaceAll('-', ' ').toLowerCase())
  const sentence = words.join(' ')
  return {
    text: sentence.charAt(0).toUpperCase() + sentence.slice(1),
    alternatives: [],
    needs_confirmation: true,
  }
}

/** Trims Claude's answer and keeps it consistent: at most two distinct alternatives. */
export function postProcess(speech: Speech): Speech {
  const text = speech.text.trim()
  const alternatives = [...new Set(speech.alternatives.map((a) => a.trim()))].filter((a) => a && a !== text).slice(0, 2)
  return { text, alternatives, needs_confirmation: speech.needs_confirmation || alternatives.length > 0 }
}
