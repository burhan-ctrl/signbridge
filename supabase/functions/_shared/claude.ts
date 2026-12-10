import Anthropic from 'npm:@anthropic-ai/sdk@1.18.0'

let client: Anthropic | null = null
const getClient = () =>
  (client ??= new Anthropic({
    apiKey: Deno.env.get('ANTHROPIC_API_KEY'),
    timeout: 10_000, // ms: live captions can't wait longer; callers fall back instead
    maxRetries: 1,
  }))

/**
 * Asks Claude for JSON matching `schema`. Returns null on any failure (no key,
 * timeout, refusal, invalid JSON) so the caller can use its deterministic fallback.
 */
export async function callClaude(system: string, userContent: string, schema: Record<string, unknown>): Promise<unknown | null> {
  if (!Deno.env.get('ANTHROPIC_API_KEY')) {
    console.warn('ANTHROPIC_API_KEY is not set; using the fallback.')
    return null
  }
  try {
    const response = await getClient().beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      // If a safety classifier declines, the API retries on a fallback model inside the same call.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      // Short, latency-sensitive translations: low effort keeps them fast.
      output_config: { effort: 'low', format: { type: 'json_schema', schema } },
      system,
      messages: [{ role: 'user', content: userContent }],
    })
    if (response.stop_reason === 'refusal') {
      console.warn('Claude declined the request:', response.stop_details?.category ?? 'unknown')
      return null
    }
    const text = response.content.find((block) => block.type === 'text')
    if (!text || text.type !== 'text') return null
    return JSON.parse(text.text)
  } catch (error) {
    if (error instanceof Anthropic.APIError) console.error(`Claude API error ${error.status}:`, error.message)
    else console.error('Claude call failed:', error)
    return null
  }
}
