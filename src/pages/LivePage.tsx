import { useCallback, useRef, useState } from 'react'
import { AvatarPlayer, type AvatarHandle } from '../avatar/AvatarPlayer'
import { secondaryButton } from '../components/ui/styles'
import { signToSpeech } from '../lib/functions'
import { useConversation } from '../lib/useConversation'
import { ListenPanel } from '../live/ListenPanel'
import { useSpeechToSign } from '../live/useSpeechToSign'
import { useProfile } from '../profile/profileContext'
import type { PlanToken } from '../sign/types'
import { useSignLibrary } from '../sign/useSignLibrary'
import { logSpoken } from '../speak/logSpoken'
import { SignReader } from '../speak/SignReader'
import type { TrayToken } from '../speak/SignTray'
import { SpeakBox } from '../speak/SpeakBox'
import { SpokenBar } from '../speak/SpokenBar'
import type { Spoken } from '../speak/types'
import { useTts } from '../speak/useTts'

export function LivePage() {
  const { profile } = useProfile()
  const language = profile?.sign_language ?? 'ASL'
  const library = useSignLibrary(profile?.sign_language)
  const avatar = useRef<AvatarHandle>(null)
  const getConversation = useConversation('live')

  // They speak → captions and the avatar signs.
  const onPlan = useCallback((tokens: PlanToken[]) => avatar.current?.enqueue(tokens), [])
  const speech = useSpeechToSign(language, getConversation, onPlan)

  // You sign or type → spoken aloud.
  const tts = useTts()
  const [reading, setReading] = useState(false)
  const [spoken, setSpoken] = useState<Spoken | null>(null)
  const [busy, setBusy] = useState(false)
  const [speakError, setSpeakError] = useState<string | null>(null)

  const say = useCallback(
    (next: Spoken) => {
      setSpoken(next)
      tts.speak(next.text)
    },
    [tts],
  )

  const speakSigns = useCallback(
    async (tray: TrayToken[]) => {
      setBusy(true)
      setSpeakError(null)
      try {
        const tokens = tray.map(({ gloss, confidence, alternatives }) => ({ gloss, confidence, alternatives }))
        const { data, error } = await signToSpeech(tokens, language, await getConversation())
        if (!data) {
          setSpeakError(error)
          return false
        }
        say({ text: data.text, alternatives: data.alternatives, needsConfirmation: data.needs_confirmation, fallback: data.fallback, source: 'signs' })
        return true
      } catch (err) {
        setSpeakError(err instanceof Error ? err.message : String(err))
        return false
      } finally {
        setBusy(false)
      }
    },
    [language, getConversation, say],
  )

  const sayText = useCallback(
    (text: string, source: 'typed' | 'phrase') => {
      say({ text, alternatives: [], needsConfirmation: false, fallback: false, source })
      void logSpoken(getConversation, text)
    },
    [say, getConversation],
  )

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Live conversation</h1>
        <p className="text-lg text-slate-200">Face to face: their speech is signed for you, and your signs or typing are spoken for them.</p>
      </header>

      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="for-you" className="space-y-4">
          <h2 id="for-you" className="text-xl font-bold text-accent-2">For you: they speak, the avatar signs</h2>
          <AvatarPlayer ref={avatar} library={library.playback} speed={profile?.avatar_speed ?? 1} mirror={profile?.mirror_avatar ?? false} />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={secondaryButton} onClick={() => avatar.current?.replayLast()}>Replay</button>
            <span className="text-sm text-slate-300">
              {library.loading ? 'Loading signs…' : `${library.playback.size} sign${library.playback.size === 1 ? '' : 's'} in your ${language} library`}
            </span>
          </div>
          <ListenPanel lines={speech.lines} error={speech.error} onPhrase={speech.translate} />
        </section>

        <section aria-labelledby="for-them" className="space-y-4">
          <h2 id="for-them" className="text-xl font-bold text-accent">For them: you sign or type, it’s spoken</h2>
          <SpokenBar
            spoken={spoken}
            onRepeat={() => spoken && tts.speak(spoken.text)}
            onChoose={(text) => spoken && say({ ...spoken, text, alternatives: [], needsConfirmation: false })}
          />
          {!tts.supported && <p className="text-amber-200">This browser can’t speak aloud. Show them the screen instead.</p>}
          {speakError && <p role="alert" className="rounded-lg bg-red-950 px-3 py-2 text-red-100">{speakError}</p>}

          <button
            type="button"
            onClick={() => setReading((r) => !r)}
            aria-pressed={reading}
            className={`rounded-xl px-6 py-4 text-xl font-bold ${reading ? 'bg-sky-300 text-slate-950 hover:bg-sky-200' : 'bg-slate-800 text-white hover:bg-slate-700'}`}
          >
            {reading ? '✋ Reading my signs (hide)' : '✋ Read my signs'}
          </button>
          {reading && <SignReader rows={library.rows} busy={busy} onSpeak={speakSigns} />}

          <SpeakBox onSay={sayText} />
        </section>
      </div>
    </div>
  )
}
