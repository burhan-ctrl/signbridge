import type { CaptionLine } from './useSpeechToSign'

type Props = { lines: CaptionLine[]; interim: string; label: string }

/** Large captions: the last few finished phrases plus what's being said right now. */
export function CaptionBar({ lines, interim, label }: Props) {
  const recent = lines.slice(-3)
  return (
    <section aria-label={label} className="rounded-2xl border border-slate-700 bg-slate-900 p-4">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-300">{label}</h2>
      <div className="min-h-24 space-y-1" style={{ fontSize: 'calc(1.6rem * var(--caption-scale, 1))', lineHeight: 1.3 }}>
        {recent.length === 0 && !interim && <p className="text-slate-400">Captions appear here.</p>}
        <div aria-live="polite">
          {recent.map((line, i) => (
            <p key={line.id} className={`font-semibold ${i < recent.length - 1 || interim ? 'text-slate-300' : 'text-white'}`}>
              {line.text}
              {line.status === 'pending' && <span className="ml-2 text-base text-slate-400">translating…</span>}
              {line.status === 'fallback' && <span className="ml-2 align-middle text-sm font-normal text-amber-300">basic translation</span>}
              {line.status === 'error' && <span className="ml-2 align-middle text-sm font-normal text-red-300">not signed</span>}
            </p>
          ))}
        </div>
        {interim && <p className="font-semibold text-sky-200">{interim}…</p>}
      </div>
    </section>
  )
}
