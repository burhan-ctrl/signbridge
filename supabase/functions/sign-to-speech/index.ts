// sign-to-speech: recognized sign glosses → a natural English sentence to show and speak.
import { z } from 'npm:zod@^4'
import { authenticate } from '../_shared/auth.ts'
import { callClaude } from '../_shared/claude.ts'
import { errorResponse, json, preflight } from '../_shared/http.ts'
import { isRateLimited, logUtterance } from '../_shared/utterances.ts'
import { fallbackSpeech, postProcess, SPEECH_JSON_SCHEMA, SpeechSchema, systemPrompt, userContent } from './speech.ts'

const Gloss = z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9-]{0,39}$/, 'Glosses are capital letters, digits and hyphens.')

const Body = z.object({
  tokens: z
    .array(z.object({
      gloss: Gloss,
      confidence: z.number().min(0).max(1),
      alternatives: z.array(Gloss).max(5).optional(),
    }))
    .min(1)
    .max(40),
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
  const { tokens, language, conversation_id } = body.data

  if (await isRateLimited(supabase, userId)) return errorResponse(429, 'Too many requests. Wait a moment.')

  const raw = await callClaude(systemPrompt(language), userContent(tokens), SPEECH_JSON_SCHEMA)
  const parsed = raw === null ? null : SpeechSchema.safeParse(raw)
  const usedFallback = !parsed?.success || !parsed.data.text.trim()
  const speech = usedFallback ? fallbackSpeech(tokens) : postProcess(parsed!.data)

  const latency_ms = Date.now() - started
  await logUtterance(supabase, {
    conversation_id,
    direction: 'sign_to_speech',
    input_text: tokens.map((t) => t.gloss).join(' '),
    output_text: speech.text,
    tokens,
    latency_ms,
  })
  return json({ ...speech, fallback: usedFallback, latency_ms })
})
