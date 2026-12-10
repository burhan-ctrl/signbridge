import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

export const errorResponse = (status: number, message: string) => json({ error: message }, status)

/** Answers the browser's CORS preflight. */
export function preflight(): Response {
  return new Response('ok', { headers: corsHeaders })
}
