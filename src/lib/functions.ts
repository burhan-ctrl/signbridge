import { FunctionsHttpError } from '@supabase/supabase-js'
import type { PlanToken } from '../sign/types'
import { supabase } from './supabase'

export type SpeechToSignResult = { caption: string; tokens: PlanToken[]; fallback: boolean; latency_ms: number }
export type SignToSpeechResult = { text: string; alternatives: string[]; needs_confirmation: boolean; fallback: boolean }

/** Calls an Edge Function and turns every failure into a readable message. */
async function invoke<T>(name: string, body: Record<string, unknown>): Promise<{ data: T | null; error: string | null }> {
  const { data, error } = await supabase.functions.invoke<T>(name, { body })
  if (!error) return { data, error: null }
  if (error instanceof FunctionsHttpError) {
    const payload = (await error.context.json().catch(() => null)) as { error?: string } | null
    return { data: null, error: payload?.error ?? `${name} failed (${error.context.status}).` }
  }
  return { data: null, error: `${name} is unreachable. Is it deployed? (${error.message})` }
}

export const speechToSign = (text: string, language: string, conversationId: string) =>
  invoke<SpeechToSignResult>('speech-to-sign', { text, language, conversation_id: conversationId })

export const signToSpeech = (
  tokens: { gloss: string; confidence: number; alternatives?: string[] }[],
  language: string,
  conversationId: string,
) => invoke<SignToSpeechResult>('sign-to-speech', { tokens, language, conversation_id: conversationId })
