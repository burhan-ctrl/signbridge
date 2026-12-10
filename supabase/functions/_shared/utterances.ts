import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import type { Database, Json } from './database.types.ts'

const MAX_CALLS_PER_MINUTE = 30

/** True when the user has made 30 or more translation calls in the last minute. */
export async function isRateLimited(supabase: SupabaseClient<Database>, userId: string): Promise<boolean> {
  const since = new Date(Date.now() - 60_000).toISOString()
  const { count, error } = await supabase
    .from('utterances')
    .select('id', { count: 'exact', head: true })
    .eq('owner_id', userId)
    .gte('created_at', since)
  if (error) console.error('Rate limit check failed:', error.message)
  return (count ?? 0) >= MAX_CALLS_PER_MINUTE
}

type UtteranceInsert = Database['public']['Tables']['utterances']['Insert']

/** Logs one translation. A logging failure never blocks the translation itself. */
export async function logUtterance(supabase: SupabaseClient<Database>, row: UtteranceInsert & { tokens?: Json }) {
  const { error } = await supabase.from('utterances').insert(row)
  if (error) console.error('Could not log utterance:', error.message)
  return error?.message ?? null
}
