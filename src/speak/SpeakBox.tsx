import { useState, type FormEvent } from 'react'
import { inputClass, primaryButton } from '../components/ui/styles'
import { usePhrases } from './usePhrases'

/** "Type to speak" plus one-tap quick phrases, spoken instantly without a model call. */
export function SpeakBox({ onSay }: { onSay: (text: string, source: 'typed' | 'phrase') => void }) {
  const phrases = usePhrases()
  const [text, setText] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    const value = text.trim()
    if (!value) return
    onSay(value, 'typed')
    setText('')
  }

  return (
    <div className="space-y-3">
      <form onSubmit={submit} className="flex gap-2">
        <label htmlFor="type-to-speak" className="sr-only">Type to speak</label>
        <input id="type-to-speak" className={inputClass} value={text} onChange={(e) => setText(e.target.value)}
          placeholder="Type to speak, then press Enter" maxLength={500} />
        <button type="submit" className={`${primaryButton} whitespace-nowrap`}>Speak</button>
      </form>
      {phrases.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Quick phrases">
          {phrases.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onSay(p.text, 'phrase')}
                className="rounded-full bg-slate-800 px-4 py-2 text-base font-semibold text-slate-100 hover:bg-slate-700">
                {p.text}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
