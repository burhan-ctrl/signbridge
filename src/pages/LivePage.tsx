import { useCallback, useRef } from 'react'
import { AvatarPlayer, type AvatarHandle } from '../avatar/AvatarPlayer'
import { secondaryButton } from '../components/ui/styles'
import { ListenPanel } from '../live/ListenPanel'
import { useSpeechToSign } from '../live/useSpeechToSign'
import { useConversation } from '../lib/useConversation'
import { useProfile } from '../profile/profileContext'
import type { PlanToken } from '../sign/types'
import { useSignLibrary } from '../sign/useSignLibrary'

export function LivePage() {
  const { profile } = useProfile()
  const language = profile?.sign_language ?? 'ASL'
  const library = useSignLibrary(profile?.sign_language)
  const avatar = useRef<AvatarHandle>(null)
  const getConversation = useConversation('live')

  const onPlan = useCallback((tokens: PlanToken[]) => avatar.current?.enqueue(tokens), [])
  const speech = useSpeechToSign(language, getConversation, onPlan)

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Live conversation</h1>
        <p className="text-lg text-slate-200">
          Press <strong>Listen</strong>: what the other person says appears as captions, and the avatar signs it.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
        <section aria-label="Signing avatar" className="space-y-3">
          <AvatarPlayer ref={avatar} library={library.playback} speed={profile?.avatar_speed ?? 1} mirror={profile?.mirror_avatar ?? false} />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={secondaryButton} onClick={() => avatar.current?.replayLast()}>Replay</button>
            <span className="text-sm text-slate-300">
              {library.loading ? 'Loading signs…' : `${library.playback.size} sign${library.playback.size === 1 ? '' : 's'} in your ${language} library`}
            </span>
          </div>
        </section>

        <section aria-label="Listen" className="space-y-4">
          <ListenPanel lines={speech.lines} error={speech.error} onPhrase={speech.translate} />
          <div className="rounded-2xl border border-dashed border-slate-700 p-4 text-slate-300">
            <strong className="text-slate-100">Read my signs</strong>: the camera reads your signs and speaks them aloud. Coming in Phase 4.
          </div>
        </section>
      </div>
    </div>
  )
}
