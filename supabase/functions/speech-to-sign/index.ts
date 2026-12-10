// speech-to-sign: English speech → caption + sign plan (glosses with facial grammar) for the avatar.
import { z } from 'npm:zod@^4'
import { authenticate } from '../_shared/auth.ts'
import { callClaude } from '../_shared/claude.ts'
import { errorResponse, json, preflight } from '../_shared/http.ts'
import { isRateLimited, logUtterance } from '../_shared/utterances.ts'
import {
  fallbackPlan,
  PLAN_JSON_SCHEMA,
  PlanSchema,
  postProcess,
  systemPrompt,
  userContent,
  type Vocabulary,
} from './plan.ts'

const Body = z.object({
  text: z.string().trim().min(1).max(600),
  language: z.string().trim().min(1).max(20).default('ASL'),
  conversation_id: z.uuid(),
})

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight()
  if (req.method !== 'POST') return errorResponse(405, 'Use POST.')
  const started = Date.now()

  const auth = await authenticate(req)
  if (auth instanceof Response) return auth
  const { supabase, userId } = auth

  const body = Body.safeParse(await req.json().catch(() => null))
  if (!body.success) return errorResponse(400, z.prettifyError(body.error))
  const { text, language, conversation_id } = body.data

  if (await isRateLimited(supabase, userId)) return errorResponse(429, 'Too many requests. Wait a moment.')

  // Every sign this user can see (own + public, via RLS) in their language.
  const { data: signs, error } = await supabase.from('signs').select('gloss, english_words').eq('language', language)
  if (error) return errorResponse(500, `Could not load the sign vocabulary: ${error.message}`)
  const vocabulary: Vocabulary = new Map()
  for (const s of signs ?? []) {
    const words = vocabulary.get(s.gloss) ?? new Set<string>()
    for (const w of s.english_words) words.add(w)
    vocabulary.set(s.gloss, words)
  }

  const raw = await callClaude(systemPrompt(language), userContent(text, vocabulary), PLAN_JSON_SCHEMA)
  const parsed = raw === null ? null : PlanSchema.safeParse(raw)
  const usedFallback = !parsed?.success
  const plan = parsed?.success ? postProcess(parsed.data, vocabulary) : fallbackPlan(text, vocabulary)

  const latency_ms = Date.now() - started
  await logUtterance(supabase, {
    conversation_id,
    direction: 'speech_to_sign',
    input_text: text,
    output_text: plan.caption,
    tokens: plan.tokens,
    latency_ms,
  })
  return json({ ...plan, fallback: usedFallback, latency_ms })
})
