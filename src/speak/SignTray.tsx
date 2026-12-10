export type TrayToken = { id: number; gloss: string; confidence: number; alternatives: string[] }

export const LOW_CONFIDENCE = 0.6

type Props = {
  tokens: TrayToken[]
  onSwap: (id: number) => void
  onRemove: (id: number) => void
}

/** The recognized signs so far. Unsure signs are dashed; tapping one swaps in the next guess. */
export function SignTray({ tokens, onSwap, onRemove }: Props) {
  if (tokens.length === 0) {
    return <p className="rounded-xl border border-dashed border-slate-700 px-4 py-3 text-slate-400">Recognized signs appear here.</p>
  }
  return (
    <ul aria-label="Recognized signs" className="flex flex-wrap gap-2">
      {tokens.map((t) => {
        const unsure = t.confidence < LOW_CONFIDENCE
        const canSwap = t.alternatives.length > 0
        return (
          <li key={t.id} className={`flex items-center rounded-full border-2 ${unsure ? 'border-dashed border-amber-400 bg-amber-950/40' : 'border-emerald-500 bg-emerald-950/40'}`}>
            <button
              type="button"
              disabled={!canSwap}
              onClick={() => onSwap(t.id)}
              title={canSwap ? `Not ${t.gloss}? Tap for ${t.alternatives[0]}` : undefined}
              aria-label={`${t.gloss}, ${Math.round(t.confidence * 100)}% sure${canSwap ? `. Tap to change to ${t.alternatives[0]}` : ''}`}
              className="py-2 pl-4 pr-2 text-lg font-bold tracking-wide text-white disabled:cursor-default"
            >
              {t.gloss}
              <span className="ml-2 text-sm font-normal text-slate-300">{Math.round(t.confidence * 100)}%</span>
            </button>
            <button type="button" onClick={() => onRemove(t.id)} aria-label={`Remove ${t.gloss}`}
              className="mr-1 grid h-8 w-8 place-items-center rounded-full text-lg text-slate-300 hover:bg-slate-800">×</button>
          </li>
        )
      })}
    </ul>
  )
}
