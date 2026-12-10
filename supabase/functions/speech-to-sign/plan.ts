import { z } from 'npm:zod@^4'

export const NMM = ['none', 'yes_no_question', 'wh_question', 'negation', 'emphasis'] as const
export type Token = { gloss: string; kind: 'sign' | 'fingerspell'; nmm: (typeof NMM)[number] }
export type SignPlan = { caption: string; tokens: Token[] }
/** gloss → English words it covers */
export type Vocabulary = Map<string, Set<string>>

export const PlanSchema = z.object({
  caption: z.string(),
  tokens: z.array(z.object({ gloss: z.string(), kind: z.enum(['sign', 'fingerspell']), nmm: z.enum(NMM) })),
})

export const PLAN_JSON_SCHEMA = {
  type: 'object',
  properties: {
    caption: { type: 'string' },
    tokens: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          gloss: { type: 'string' },
          kind: { type: 'string', enum: ['sign', 'fingerspell'] },
          nmm: { type: 'string', enum: [...NMM] },
        },
        required: ['gloss', 'kind', 'nmm'],
        additionalProperties: false,
      },
    },
  },
  required: ['caption', 'tokens'],
  additionalProperties: false,
}

export function systemPrompt(language: string): string {
  return `You convert transcribed English speech into a sequence of ${language} glosses for a signing avatar that Deaf viewers watch in real time.

How your output is used: the avatar performs each token in order. A token of kind "sign" plays a recorded sign from the vocabulary. A token of kind "fingerspell" is spelled letter by letter, which is slow to watch, so use a vocabulary sign whenever one carries the meaning. The "caption" is shown as text under the video.

Write the caption as the same speech with punctuation and capitalization fixed, filler words (um, uh, like) removed, and nothing else changed. Never summarize or add meaning.

For the tokens, follow ${language} structure rather than English word order. These rules describe ASL; where ${language} grammar differs, follow ${language}:
- Time expressions first (YESTERDAY, TOMORROW), then the topic, then the comment.
- Drop articles, forms of "to be", and most prepositions and auxiliaries.
- WH-question words (WHAT, WHERE, WHO, WHY, HOW) go at the end of the clause.
- Pronouns map to the vocabulary's ME / YOU / HE-SHE / WE / THEY if present.

Use only glosses that appear in <vocabulary> for kind "sign". When the speech uses a synonym of a vocabulary entry (for example "automobile" when CAR exists), use the vocabulary gloss. Names, places, brands and words with no vocabulary match become kind "fingerspell" with the word in capital letters. Where a sentence can be paraphrased into vocabulary signs without losing meaning, paraphrase rather than fingerspell long words.

Set "nmm" (facial grammar) on every token of a clause: "yes_no_question" for yes/no questions, "wh_question" for WH-questions, "negation" for negated clauses, "emphasis" for stressed words, otherwise "none".

If the speech is only noise or filler, return an empty token list and an empty caption.`
}

export function userContent(text: string, vocabulary: Vocabulary): string {
  const lines = [...vocabulary.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([gloss, words]) => `${gloss}: ${[...words].join(', ')}`)
  return `<vocabulary>\n${lines.join('\n')}\n</vocabulary>\n<speech>${text}</speech>`
}

const lettersOnly = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '')
const MAX_TOKENS = 60

/** Keeps the model honest: signs must exist in the vocabulary, otherwise they're fingerspelled. */
export function postProcess(plan: SignPlan, vocabulary: Vocabulary): SignPlan {
  const tokens = plan.tokens.flatMap((t): Token[] => {
    const gloss = t.gloss.trim().toUpperCase()
    if (t.kind === 'sign' && vocabulary.has(gloss)) return [{ ...t, gloss }]
    const spelled = lettersOnly(gloss)
    return spelled ? [{ gloss: spelled, kind: 'fingerspell', nmm: t.nmm }] : []
  })
  return { caption: plan.caption.trim(), tokens: tokens.slice(0, MAX_TOKENS) }
}

const STOP_WORDS = new Set(['a', 'an', 'the', 'is', 'are', 'am', 'was', 'were', 'be', 'to', 'of', 'um', 'uh'])
const WH_WORDS = new Set(['what', 'where', 'who', 'why', 'how', 'when', 'which'])

/** No model: map words through the vocabulary in English order, fingerspell the rest. */
export function fallbackPlan(text: string, vocabulary: Vocabulary): SignPlan {
  const index = new Map<string, string>()
  for (const [gloss, words] of vocabulary) {
    index.set(gloss.toLowerCase().replace(/[-_]+/g, ' '), gloss)
    for (const w of words) index.set(w.toLowerCase(), gloss)
  }
  const words = text.toLowerCase().replace(/[^a-z0-9'\s-]/g, ' ').split(/\s+/).filter((w) => w && !STOP_WORDS.has(w))
  const question = text.trim().endsWith('?')
  const nmm: Token['nmm'] = !question ? 'none' : WH_WORDS.has(words[0]) || words.some((w) => WH_WORDS.has(w)) ? 'wh_question' : 'yes_no_question'

  const tokens: Token[] = []
  for (let i = 0; i < words.length; i++) {
    const pair = i + 1 < words.length ? index.get(`${words[i]} ${words[i + 1]}`) : undefined
    if (pair) {
      tokens.push({ gloss: pair, kind: 'sign', nmm })
      i++
      continue
    }
    const single = index.get(words[i])
    if (single) tokens.push({ gloss: single, kind: 'sign', nmm })
    else if (lettersOnly(words[i])) tokens.push({ gloss: lettersOnly(words[i]), kind: 'fingerspell', nmm })
  }
  return { caption: text.trim(), tokens: tokens.slice(0, MAX_TOKENS) }
}
