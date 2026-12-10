import { supabase } from '../lib/supabase'

/** Logs typed text and quick phrases, which are spoken without a model call. */
export async function logSpoken(getConversation: () => Promise<string>, text: string) {
  try {
    const conversation_id = await getConversation()
    const { error } = await supabase
      .from('utterances')
      .insert({ conversation_id, direction: 'sign_to_speech', input_text: text, output_text: text, latency_ms: 0 })
    if (error) console.error('Could not log utterance:', error.message)
  } catch (err) {
    console.error('Could not log utterance:', err)
  }
}
