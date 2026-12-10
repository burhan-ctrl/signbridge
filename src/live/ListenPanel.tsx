import { useEffect, useState, type FormEvent } from 'react'
import { inputClass, secondaryButton } from '../components/ui/styles'
import { useSpeechCaptions } from '../speech/useSpeechCaptions'
import { CaptionBar } from './CaptionBar'
import type { CaptionLine } from './useSpeechToSign'

type Props = {
  lines: CaptionLine[]
  error: string | null
  onPhrase: (text: string) => void
  /** Called as the in-progress phrase changes (to share it live in a room). */
  onInterim?: (text: string) => void
}

/** Microphone → captions, plus a typed fallback for browsers without speech recognition. */
export function ListenPanel({ lines, error, onPhrase, onInterim }: Props) {
  const speech = useSpeechCaptions('en-US', onPhrase)
  useEffect(() => {
    onInterim?.(speech.interim)
  }, [speech.interim, onInterim])
  const [typed, setTyped] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    const text = typed.trim()
    if (!text) return
    onPhrase(text)
    setTyped('')
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={speech.listening ? speech.stop : speech.start}
          aria-pressed={speech.listening}
          className={`rounded-xl px-6 py-4 text-xl font-bold ${speech.listening ? 'bg-red-600 text-white hover:bg-red-500' : 'bg-accent text-slate-950 hover:bg-amber-200'}`}
        >
          {speech.listening ? '■ Stop listening' : '🎤 Listen'}
        </button>
        {speech.listening && (
          <span className="flex items-center gap-2 text-lg font-semibold text-red-300">
            <span aria-hidden className="h-3 w-3 animate-pulse rounded-full bg-red-500" /> Microphone on
          </span>
        )}
        {!speech.supported && <span className="text-amber-200">No speech recognition in this browser. Type below instead.</span>}
      </div>

      <CaptionBar lines={lines} interim={speech.interim} label="They said" />

      <form onSubmit={submit} className="flex gap-2">
        <label htmlFor="typed-speech" className="sr-only">Type what was said</label>
        <input id="typed-speech" className={inputClass} value={typed} onChange={(e) => setTyped(e.target.value)}
          placeholder="Or type what was said, then press Enter" />
        <button type="submit" className={`${secondaryButton} whitespace-nowrap`}>Sign it</button>
      </form>

      {(speech.error || error) && (
        <p role="alert" className="rounded-lg bg-red-950 px-3 py-2 text-red-100">{speech.error ?? error}</p>
      )}
    </div>
  )
}
