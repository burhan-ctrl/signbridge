import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/authContext'
import { AvatarPlayer, type AvatarHandle } from '../avatar/AvatarPlayer'
import { inputClass, labelClass, primaryButton, secondaryButton } from '../components/ui/styles'
import { CameraView } from '../cv/CameraView'
import type { Json } from '../lib/database.types'
import { supabase } from '../lib/supabase'
import { useProfile } from '../profile/profileContext'
import { useSignLibrary } from '../sign/useSignLibrary'
import { LibraryList } from '../studio/LibraryList'
import { MAX_RECORD_MS, useRecorder } from '../studio/useRecorder'
import { defaultWords, isValidGloss, sanitizeGloss, SAMPLES_PER_SIGN, STARTER_VOCABULARY } from '../studio/vocabulary'

export function StudioPage() {
  const { user } = useAuth()
  const { profile } = useProfile()
  const language = profile?.sign_language
  const library = useSignLibrary(language)
  const recorder = useRecorder()
  const avatar = useRef<AvatarHandle>(null)

  const [gloss, setGloss] = useState('')
  const [words, setWords] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const ownCounts = new Map<string, number>()
  for (const row of library.rows) {
    if (row.owner_id === user?.id) ownCounts.set(row.gloss, (ownCounts.get(row.gloss) ?? 0) + 1)
  }

  function chooseGloss(next: string, nextWords?: string[]) {
    const clean = sanitizeGloss(next)
    setGloss(clean)
    setWords((nextWords ?? defaultWords(clean)).join(', '))
    recorder.discard()
  }

  // Preview each new recording on the avatar as soon as it's captured.
  const result = recorder.result
  useEffect(() => {
    if (result) avatar.current?.playKeyframes(result.keyframes, result.gloss)
  }, [result])

  async function save() {
    if (!recorder.result || !language) return
    setSaving(true)
    const gloss = recorder.result.gloss
    const { error } = await supabase.from('signs').insert({
      gloss,
      language,
      english_words: words.trim()
        ? words.split(',').map((w) => w.trim().toLowerCase()).filter(Boolean)
        : defaultWords(gloss),
      keyframes: recorder.result.keyframes as unknown as Json,
      features: recorder.result.features,
      duration_ms: recorder.result.durationMs,
    })
    setSaving(false)
    if (error) return setStatus(`Couldn't save: ${error.message}`)
    const count = (ownCounts.get(gloss) ?? 0) + 1
    setStatus(`Saved ${gloss} (${count} of ${SAMPLES_PER_SIGN}).${count < SAMPLES_PER_SIGN ? ' Record it again for better recognition.' : ''}`)
    recorder.discard()
    library.reload()
  }

  async function togglePublic(g: string, isPublic: boolean) {
    const { error } = await supabase.from('signs').update({ is_public: isPublic }).eq('gloss', g).eq('owner_id', user!.id)
    setStatus(error ? `Couldn't update: ${error.message}` : `${g} is now ${isPublic ? 'public' : 'private'}.`)
    library.reload()
  }

  async function remove(g: string) {
    const { error } = await supabase.from('signs').delete().eq('gloss', g).eq('owner_id', user!.id)
    setStatus(error ? `Couldn't delete: ${error.message}` : `Deleted ${g}.`)
    library.reload()
  }

  const canRecord = isValidGloss(gloss) && recorder.phase === 'idle' && !saving
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Sign Studio</h1>
        <p className="max-w-3xl text-lg text-slate-200">
          Record a sign with your camera. Each recording teaches the avatar how to perform it and the
          recognizer how to read it. Recording in <strong>{language ?? '…'}</strong> (change in Settings).
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <section aria-label="Record a sign" className="space-y-4">
          <CameraView onFrame={recorder.addFrame} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="gloss" className={labelClass}>Sign (gloss)</label>
              <input id="gloss" className={`${inputClass} uppercase`} value={gloss} placeholder="HELLO"
                onChange={(e) => {
                  setGloss(sanitizeGloss(e.target.value))
                  recorder.discard()
                }} />
            </div>
            <div className="space-y-1">
              <label htmlFor="words" className={labelClass}>English words (comma separated)</label>
              <input id="words" className={inputClass} value={words} placeholder="hello, hi" onChange={(e) => setWords(e.target.value)} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {recorder.phase === 'recording' ? (
              <button type="button" className={primaryButton} onClick={recorder.stop}>Stop</button>
            ) : (
              <button type="button" className={primaryButton} onClick={() => recorder.start(gloss)} disabled={!canRecord}>
                Record {gloss || 'sign'}
              </button>
            )}
            {recorder.phase === 'countdown' && (
              <span role="status" className="text-4xl font-black tabular-nums text-accent">{recorder.countdown}</span>
            )}
            {recorder.phase === 'recording' && (
              <span role="status" className="flex items-center gap-2 text-lg font-semibold text-red-300">
                <span aria-hidden className="h-3 w-3 animate-pulse rounded-full bg-red-500" />
                Recording (up to {MAX_RECORD_MS / 1000} s)
              </span>
            )}
          </div>

          {recorder.problem && <p role="alert" className="rounded-lg bg-amber-950 px-3 py-2 text-amber-100">{recorder.problem}</p>}
          {recorder.result && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-700 bg-emerald-950/40 p-4">
              <p className="flex-1 text-lg">
                Captured {gloss}: {(recorder.result.durationMs / 1000).toFixed(1)} s, {recorder.result.keyframes.frames.length} frames.
              </p>
              <button type="button" className={primaryButton} onClick={save} disabled={saving}>Save</button>
              <button type="button" className={secondaryButton} onClick={recorder.discard}>Discard</button>
            </div>
          )}
          <p role="status" aria-live="polite" className="text-base text-slate-200">{status}</p>
        </section>

        <section aria-label="Avatar preview" className="space-y-3">
          <AvatarPlayer ref={avatar} library={library.playback} speed={profile?.avatar_speed ?? 1} mirror={profile?.mirror_avatar ?? false} />
          <button type="button" className={secondaryButton} onClick={() => avatar.current?.replayLast()}>Replay</button>
        </section>
      </div>

      <section aria-labelledby="starter-title" className="space-y-3">
        <h2 id="starter-title" className="text-2xl font-bold">Starter vocabulary</h2>
        <p className="text-slate-300">
          Pick a sign, then record it {SAMPLES_PER_SIGN} times. To let the avatar fingerspell, record letters as FS-A, FS-B, and so on.
        </p>
        <ul className="flex flex-wrap gap-2">
          {STARTER_VOCABULARY.map((v) => {
            const count = ownCounts.get(v.gloss) ?? 0
            const done = count >= SAMPLES_PER_SIGN
            return (
              <li key={v.gloss}>
                <button type="button" onClick={() => chooseGloss(v.gloss, v.words)} aria-pressed={gloss === v.gloss}
                  className={`rounded-full border px-3 py-1.5 font-semibold ${gloss === v.gloss ? 'border-accent bg-accent text-slate-950' : done ? 'border-emerald-700 bg-emerald-950 text-emerald-100' : 'border-slate-600 hover:bg-slate-800'}`}>
                  {v.gloss} <span className="tabular-nums">{count}/{SAMPLES_PER_SIGN}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <section aria-labelledby="library-title" className="space-y-3">
        <h2 id="library-title" className="text-2xl font-bold">Your signs</h2>
        {library.error && <p role="alert" className="text-red-200">Couldn't load signs: {library.error}</p>}
        <LibraryList rows={library.rows} userId={user?.id}
          onPreview={(k, g) => avatar.current?.playKeyframes(k, g)} onTogglePublic={togglePublic} onDelete={remove} />
      </section>
    </div>
  )
}
