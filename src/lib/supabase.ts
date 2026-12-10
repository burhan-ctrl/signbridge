import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(url && anonKey)

// createClient throws on an empty URL. Until .env.local is filled in, use a
// placeholder so the app still starts; requests fail and the shell shows a banner.
export const supabase = createClient<Database>(
  url || 'http://localhost:54321',
  anonKey || 'not-configured',
)
