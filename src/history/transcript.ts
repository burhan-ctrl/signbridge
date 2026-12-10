import type { Tables } from '../lib/database.types'

export type Utterance = Tables<'utterances'>

/** The glosses behind an utterance, for showing what was signed. */
export function glossLine(u: Utterance): string {
  if (u.direction === 'sign_to_speech') return u.input_text === u.output_text ? '' : u.input_text
  const tokens = Array.isArray(u.tokens) ? u.tokens : []
  return tokens
    .map((t) => (t && typeof t === 'object' && !Array.isArray(t) && 'gloss' in t ? String(t.gloss) : ''))
    .filter(Boolean)
    .join(' ')
}

export function speakerLabel(u: Utterance) {
  return u.direction === 'speech_to_sign' ? 'They said' : 'I said'
}

export function utteranceText(u: Utterance) {
  return u.output_text?.trim() || u.input_text
}

/** Plain-text transcript for the clipboard. */
export function transcriptText(title: string, utterances: Utterance[]): string {
  const lines = utterances.map((u) => {
    const time = new Date(u.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    return `[${time}] ${speakerLabel(u)}: ${utteranceText(u)}`
  })
  return [title, '', ...lines, '', 'Transcribed and translated by SignBridge (experimental; may contain errors).'].join('\n')
}
