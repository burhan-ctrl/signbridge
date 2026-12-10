import { secondaryButton } from '../components/ui/styles'
import type { Spoken } from './types'

type Props = {
  spoken: Spoken | null
  onRepeat: () => void
  onChoose: (text: string) => void
}

/** What was just said aloud for the user, big enough for the other person to read. */
export function SpokenBar({ spoken, onRepeat, onChoose }: Props) {
  return (
    <section aria-label="I said" className="rounded-2xl border border-slate-700 bg-slate-900 p-4">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-300">I said</h2>
      <div aria-live="polite" style={{ fontSize: 'calc(1.6rem * var(--caption-scale, 1))', lineHeight: 1.3 }}>
        {spoken ? (
          <p className="font-semibold text-white">
            {spoken.text}
            {spoken.fallback && <span className="ml-2 align-middle text-sm font-normal text-amber-300">basic translation</span>}
          </p>
        ) : (
          <p className="text-slate-400">Sign, type or tap a phrase, and it’s spoken aloud here.</p>
        )}
      </div>
      {spoken && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className={secondaryButton} onClick={onRepeat}>🔊 Say again</button>
          {spoken.needsConfirmation && spoken.alternatives.length > 0 && (
            <>
              <span className="text-slate-300">Did you mean:</span>
              {spoken.alternatives.map((alt) => (
                <button key={alt} type="button" onClick={() => onChoose(alt)}
                  className="rounded-full border border-sky-400 px-4 py-2 text-base text-sky-100 hover:bg-sky-950">
                  {alt}
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </section>
  )
}
