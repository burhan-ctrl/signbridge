import type { TablesInsert } from '../lib/database.types'
import { supabase } from '../lib/supabase'

type Line = Omit<TablesInsert<'utterances'>, 'conversation_id' | 'owner_id'>

/** Logs a line that didn't go through an Edge Function (which logs its own). Never throws. */
export async function logLine(getConversation: () => Promise<string>, line: Line) {
  try {
    const conversation_id = await getConversation()
    const { error } = await supabase.from('utterances').insert({ ...line, conversation_id })
    if (error) console.error('Could not log utterance:', error.message)
  } catch (err) {
    console.error('Could not log utterance:', err)
  }
}

/** Logs typed text and quick phrases, which are spoken without a model call. */
export function logSpoken(getConversation: () => Promise<string>, text: string) {
  return logLine(getConversation, { direction: 'sign_to_speech', input_text: text, output_text: text, latency_ms: 0 })
}
