import { useState, type FormEvent, type ReactNode } from 'react'
import { inputClass, labelClass, primaryButton, secondaryButton } from '../components/ui/styles'
import type { Enums, TablesUpdate } from '../lib/database.types'
import { useVoices } from '../lib/useVoices'
import { useProfile, type Profile } from '../profile/profileContext'

const ROLES: { value: Enums<'user_role'>; label: string }[] = [
  { value: 'deaf', label: 'Deaf' },
  { value: 'hard_of_hearing', label: 'Hard of hearing' },
  { value: 'non_speaking', label: 'Non-speaking' },
  { value: 'hearing', label: 'Hearing' },
  { value: 'interpreter', label: 'Interpreter' },
  { value: 'other', label: 'Other / prefer not to say' },
]
const SIGN_LANGUAGES = ['ASL', 'BSL', 'PSL', 'ISL', 'Auslan', 'LSF', 'DGS']

export function SettingsPage() {
  const { profile, loading, error } = useProfile()
  if (loading) return <p role="status" className="text-lg text-slate-300">Loading your settings…</p>
  if (!profile) {
    return <p role="alert" className="text-lg text-red-200">Couldn't load your profile. {error}</p>
  }
  // Keyed so the form resets if a different user signs in.
  return <SettingsForm key={profile.id} profile={profile} />
}

function SettingsForm({ profile }: { profile: Profile }) {
  const { update } = useProfile()
  const voices = useVoices()
  const [draft, setDraft] = useState<Profile>(profile)
  const [status, setStatus] = useState<string | null>(null)
  const set = (patch: Partial<Profile>) => setDraft((d) => ({ ...d, ...patch }))

  async function save(event: FormEvent) {
    event.preventDefault()
    const patch: TablesUpdate<'profiles'> = {
      display_name: draft.display_name,
      role: draft.role,
      sign_language: draft.sign_language,
      caption_scale: draft.caption_scale,
      avatar_speed: draft.avatar_speed,
      mirror_avatar: draft.mirror_avatar,
      high_contrast: draft.high_contrast,
      tts_voice: draft.tts_voice,
      tts_rate: draft.tts_rate,
    }
    setStatus('Saving…')
    const err = await update(patch)
    setStatus(err ? `Couldn't save: ${err}` : 'Saved.')
  }

  function testVoice() {
    const utterance = new SpeechSynthesisUtterance('Hello, this is how I sound.')
    const voice = voices.find((v) => v.voiceURI === draft.tts_voice)
    if (voice) utterance.voice = voice
    utterance.rate = draft.tts_rate
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
  }

  return (
    <form onSubmit={save} className="max-w-xl space-y-6" aria-labelledby="page-title">
      <h1 id="page-title" className="text-3xl font-bold tracking-tight">Settings</h1>

      <Field id="display_name" label="Display name">
        <input id="display_name" className={inputClass} value={draft.display_name ?? ''} onChange={(e) => set({ display_name: e.target.value })} />
      </Field>

      <Field id="role" label="I am">
        <select id="role" className={inputClass} value={draft.role} onChange={(e) => set({ role: e.target.value as Profile['role'] })}>
          {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
      </Field>

      <Field id="sign_language" label="Sign language" hint="Each sign language has its own vocabulary and grammar.">
        <select id="sign_language" className={inputClass} value={draft.sign_language} onChange={(e) => set({ sign_language: e.target.value })}>
          {SIGN_LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </Field>

      <Range id="caption_scale" label="Caption size" min={0.75} max={2.5} step={0.25} value={draft.caption_scale} onChange={(v) => set({ caption_scale: v })} />
      <p className="rounded-lg bg-slate-900 p-3 font-semibold" style={{ fontSize: `${1.5 * draft.caption_scale}rem` }}>
        Caption preview
      </p>

      <Range id="avatar_speed" label="Avatar signing speed" min={0.5} max={1.5} step={0.1} value={draft.avatar_speed} onChange={(v) => set({ avatar_speed: v })} />

      <Check id="mirror_avatar" label="Mirror the avatar (easier for some left-handed signers)" checked={draft.mirror_avatar} onChange={(v) => set({ mirror_avatar: v })} />
      <Check id="high_contrast" label="High contrast" checked={draft.high_contrast} onChange={(v) => set({ high_contrast: v })} />

      <fieldset className="space-y-4 rounded-xl border border-slate-700 p-4">
        <legend className="px-1 text-lg font-bold">Spoken voice</legend>
        <Field id="tts_voice" label="Voice">
          <select id="tts_voice" className={inputClass} value={draft.tts_voice ?? ''} onChange={(e) => set({ tts_voice: e.target.value || null })}>
            <option value="">Browser default</option>
            {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
          </select>
        </Field>
        <Range id="tts_rate" label="Speaking rate" min={0.5} max={2} step={0.1} value={draft.tts_rate} onChange={(v) => set({ tts_rate: v })} />
        <button type="button" className={secondaryButton} onClick={testVoice}>Test voice</button>
      </fieldset>

      <p className="text-sm text-slate-300">
        Privacy: camera images never leave your device; only hand and body positions are saved when
        you record a sign. Live captions use your browser's speech recognition, which in Chrome sends
        audio to Google's speech service.
      </p>

      <div className="flex items-center gap-4">
        <button type="submit" className={primaryButton}>Save settings</button>
        <p role="status" aria-live="polite" className="text-base text-slate-200">{status}</p>
      </div>
    </form>
  )
}

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className={labelClass}>{label}</label>
      {children}
      {hint && <p className="text-sm text-slate-300">{hint}</p>}
    </div>
  )
}

type RangeProps = { id: string; label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void }
function Range({ id, label, min, max, step, value, onChange }: RangeProps) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className={labelClass}>
        {label}: <span className="tabular-nums">{value.toFixed(2)}×</span>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-amber-300" />
    </div>
  )
}

function Check({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center gap-3">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-6 w-6 accent-amber-300" />
      <label htmlFor={id} className="text-lg">{label}</label>
    </div>
  )
}
