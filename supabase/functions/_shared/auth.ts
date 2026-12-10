import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import type { Database } from './database.types.ts'
import { errorResponse } from './http.ts'

export type UserContext = { supabase: SupabaseClient<Database>; userId: string }

/** The project's client-side key: the legacy anon key or the default publishable key. */
function clientKey(): string | undefined {
  const anon = Deno.env.get('SUPABASE_ANON_KEY')
  if (anon) return anon
  const single = Deno.env.get('SUPABASE_PUBLISHABLE_KEY')
  if (single) return single
  const named = Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')
  if (!named) return undefined
  try {
    const keys = JSON.parse(named) as Record<string, string>
    return keys.default ?? Object.values(keys)[0]
  } catch {
    return undefined
  }
}

/**
 * Verifies the caller's session with Supabase Auth (works with both legacy and
 * new signing keys) and returns a client that acts as that user, so row level
 * security applies to every query.
 */
export async function authenticate(req: Request): Promise<UserContext | Response> {
  const header = req.headers.get('Authorization')
  const token = header?.replace(/^Bearer\s+/i, '')
  if (!token) return errorResponse(401, 'Sign in first.')
  const url = Deno.env.get('SUPABASE_URL')
  const key = clientKey()
  if (!url || !key) return errorResponse(500, 'Function is missing SUPABASE_URL or a client key.')

  const supabase = createClient<Database>(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await supabase.auth.getUser(token)
  if (error || !data.user) return errorResponse(401, 'Your session has expired. Sign in again.')
  return { supabase, userId: data.user.id }
}
