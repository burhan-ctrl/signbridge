import type { SignRow } from '../sign/useSignLibrary'
import type { SignKeyframes } from '../sign/types'

type Props = {
  rows: SignRow[]
  userId: string | undefined
  onPreview: (keyframes: SignKeyframes, gloss: string) => void
  onTogglePublic: (gloss: string, isPublic: boolean) => void
  onDelete: (gloss: string) => void
}

/** The user's recorded signs grouped by gloss, plus a count of public signs from others. */
export function LibraryList({ rows, userId, onPreview, onTogglePublic, onDelete }: Props) {
  const own = rows.filter((r) => r.owner_id === userId)
  const groups = new Map<string, SignRow[]>()
  for (const row of own) groups.set(row.gloss, [...(groups.get(row.gloss) ?? []), row])
  const sharedCount = new Set(rows.filter((r) => r.owner_id !== userId).map((r) => r.gloss)).size

  if (groups.size === 0) {
    return <p className="text-lg text-slate-300">No signs recorded yet. Start with the starter vocabulary above.</p>
  }
  return (
    <div className="space-y-2">
      <ul className="divide-y divide-slate-800 rounded-xl border border-slate-700">
        {[...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([gloss, samples]) => {
          const isPublic = samples.every((s) => s.is_public)
          return (
            <li key={gloss} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-40 flex-1">
                <p className="text-lg font-bold">{gloss}</p>
                <p className="text-sm text-slate-300">
                  {samples.length} sample{samples.length === 1 ? '' : 's'}
                  {samples[0].english_words.length > 0 && ` · ${samples[0].english_words.join(', ')}`}
                </p>
              </div>
              <button type="button" className="rounded-lg border border-slate-600 px-3 py-1.5 font-semibold hover:bg-slate-800"
                onClick={() => onPreview(samples[0].keyframes as unknown as SignKeyframes, gloss)}>
                Preview
              </button>
              <label className="flex items-center gap-2">
                <input type="checkbox" className="h-5 w-5 accent-amber-300" checked={isPublic}
                  onChange={(e) => onTogglePublic(gloss, e.target.checked)} />
                Public
              </label>
              <button type="button" className="rounded-lg border border-red-800 px-3 py-1.5 font-semibold text-red-200 hover:bg-red-950"
                onClick={() => {
                  if (window.confirm(`Delete all ${samples.length} recordings of ${gloss}?`)) onDelete(gloss)
                }}>
                Delete
              </button>
            </li>
          )
        })}
      </ul>
      {sharedCount > 0 && <p className="text-sm text-slate-300">Plus {sharedCount} public signs shared by others.</p>}
    </div>
  )
}
