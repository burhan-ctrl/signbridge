import { useCallback, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, Navigate, useParams } from 'react-router'
import { useAuth } from '../auth/authContext'
import { AvatarPlayer, type AvatarHandle } from '../avatar/AvatarPlayer'
import { secondaryButton } from '../components/ui/styles'
import { useConversation } from '../lib/useConversation'
import { CaptionBar } from '../live/CaptionBar'
import { ListenPanel } from '../live/ListenPanel'
import { useSpeechToSign, type CaptionLine } from '../live/useSpeechToSign'
import { useProfile } from '../profile/profileContext'
import { QrCode } from '../room/QrCode'
import { newRoomCode, normalizeRoomCode } from '../room/roomCode'
import { usePopOut } from '../room/usePopOut'
import { useRoom, type Peer, type RoomRole, type RoomStatus } from '../room/useRoom'
import { useSignLibrary } from '../sign/useSignLibrary'
import { logLine, logSpoken } from '../speak/logSpoken'
import { SignReader } from '../speak/SignReader'
import { SpeakBox } from '../speak/SpeakBox'
import { SpokenBar } from '../speak/SpokenBar'
import type { Spoken } from '../speak/types'
import { useSignToSpeech } from '../speak/useSignToSpeech'
import { useTts } from '../speak/useTts'

const SIGNING_ROLES = ['deaf', 'hard_of_hearing', 'non_speaking']
const INTERIM_EVERY_MS = 250 // at most 4 live-caption updates a second

export function RoomPage() {
  const { code: raw } = useParams()
  if (raw === undefined) return <NewRoom />
  const code = normalizeRoomCode(raw)
  if (!code) {
    return (
      <div className="space-y-3">
        <h1 className="text-3xl font-bold">Room not found</h1>
        <p className="text-lg text-slate-200">“{raw}” isn’t a room code. Codes are 6 letters and numbers, like K7P2QX.</p>
        <Link to="/room/new" className="font-semibold text-accent underline">Start a new room</Link>
      </div>
    )
  }
  return <Room key={code} code={code} />
}

function NewRoom() {
  // Generated once, so a re-run effect can't navigate to a second code.
  const [code] = useState(newRoomCode)
  return <Navigate to={`/room/${code}`} replace />
}

function Room({ code }: { code: string }) {
  const { user } = useAuth()
  const { profile } = useProfile()
  const language = profile?.sign_language ?? 'ASL'
  const [roleChoice, setRoleChoice] = useState<RoomRole | null>(null)
  const role: RoomRole = roleChoice ?? (SIGNING_ROLES.includes(profile?.role ?? '') ? 'sign' : 'speak')
  const getConversation = useConversation('room', code)
  const tts = useTts()
  const library = useSignLibrary(profile?.sign_language)
  const avatar = useRef<AvatarHandle>(null)
  const pop = usePopOut(`SignBridge · Room ${code}`)

  // Incoming: captions and sign plans from the speaking device, text from the signing device.
  const [remoteLines, setRemoteLines] = useState<CaptionLine[]>([])
  const [remoteInterim, setRemoteInterim] = useState('')
  const [received, setReceived] = useState<Spoken | null>(null)

  const upsertLine = (line: CaptionLine) =>
    setRemoteLines((lines) =>
      lines.some((l) => l.id === line.id) ? lines.map((l) => (l.id === line.id ? line : l)) : [...lines, line].slice(-50),
    )

  const room = useRoom(code, user ? { id: user.id, name: profile?.display_name || 'Guest', role } : null, {
    caption: ({ id, text, final }) => {
      if (!final) return setRemoteInterim(text)
      setRemoteInterim('')
      upsertLine({ id, text, status: 'pending' })
    },
    sign_plan: ({ id, caption, tokens, fallback, failed }) => {
      upsertLine({ id, text: caption, status: failed ? 'error' : fallback ? 'fallback' : 'done' })
      if (failed) return
      avatar.current?.enqueue(tokens)
      void logLine(getConversation, { direction: 'speech_to_sign', input_text: caption, output_text: caption, tokens })
    },
    signed_text: ({ text, alternatives, fallback }) => {
      setReceived({ text, alternatives, needsConfirmation: false, fallback, source: 'signs' })
      tts.speak(text)
      void logLine(getConversation, { direction: 'sign_to_speech', input_text: text, output_text: text })
    },
  })
  const { send } = room

  // Outgoing speech: captions go out at once, the sign plan follows.
  const prefix = user?.id.slice(0, 8) ?? 'me'
  const speech = useSpeechToSign(language, getConversation, {
    onStart: (id, text) => send('caption', { id: `${prefix}:${id}`, text, final: true }),
    onPlan: (tokens, caption, id, fallback) => send('sign_plan', { id: `${prefix}:${id}`, caption, tokens, fallback }),
    onFailed: (id, text) => send('sign_plan', { id: `${prefix}:${id}`, caption: text, tokens: [], fallback: true, failed: true }),
  })
  const lastInterimAt = useRef(0)
  const onInterim = useCallback(
    (text: string) => {
      const now = performance.now()
      if (text && now - lastInterimAt.current < INTERIM_EVERY_MS) return
      lastInterimAt.current = now
      send('caption', { id: 'interim', text, final: false })
    },
    [send],
  )

  // Outgoing signs and typing: sent as text, spoken on the other device.
  const [sent, setSent] = useState<Spoken | null>(null)
  const [reading, setReading] = useState(false)
  const sendSigned = useCallback(
    (next: Spoken) => {
      setSent(next)
      send('signed_text', { text: next.text, alternatives: next.alternatives, fallback: next.fallback })
    },
    [send],
  )
  const signs = useSignToSpeech(language, getConversation, sendSigned)

  const avatarPlayer = (
    <AvatarPlayer ref={avatar} library={library.playback} speed={profile?.avatar_speed ?? 1} mirror={profile?.mirror_avatar ?? false} />
  )
  const others = room.peers.filter((p) => p.id !== user?.id)

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold tracking-tight">
          Room <span className="font-mono tracking-widest text-accent">{code}</span>
        </h1>
        <StatusChip status={room.status} />
        <PeerList peers={room.peers} meId={user?.id} />
      </header>

      <ShareCard code={code} open={others.length === 0} />

      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="mb-2 text-lg font-semibold">On this device I…</legend>
        {(['sign', 'speak'] as const).map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={role === r}
            onClick={() => setRoleChoice(r)}
            className={`rounded-xl px-5 py-3 text-lg font-bold ${role === r ? 'bg-accent text-slate-950' : 'bg-slate-800 text-white hover:bg-slate-700'}`}
          >
            {r === 'sign' ? '✋ sign, and watch the avatar' : '🎤 speak, and hear their signs'}
          </button>
        ))}
      </fieldset>

      {role === 'sign' ? (
        <div className="grid gap-8 lg:grid-cols-2">
          <section aria-labelledby="incoming" className="space-y-4">
            <h2 id="incoming" className="text-xl font-bold text-accent-2">They speak, the avatar signs</h2>
            {pop.container ? (
              <>
                {createPortal(
                  <div className="space-y-3">
                    {avatarPlayer}
                    <CaptionBar lines={remoteLines.slice(-2)} interim={remoteInterim} label="They said" />
                  </div>,
                  pop.container,
                )}
                <p className="rounded-xl border border-dashed border-slate-600 p-4 text-slate-300">
                  The avatar is in the pop-out window. Put it over your video call.
                </p>
              </>
            ) : (
              avatarPlayer
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={secondaryButton} onClick={() => avatar.current?.replayLast()}>Replay</button>
              <button type="button" className={secondaryButton} onClick={() => (pop.isOpen ? pop.close() : void pop.open())}>
                {pop.isOpen ? 'Bring avatar back' : '⧉ Pop out avatar'}
              </button>
            </div>
            {pop.error && <p role="alert" className="rounded-lg bg-red-950 px-3 py-2 text-red-100">{pop.error}</p>}
            <CaptionBar lines={remoteLines} interim={remoteInterim} label="They said" />
          </section>

          <section aria-labelledby="outgoing" className="space-y-4">
            <h2 id="outgoing" className="text-xl font-bold text-accent">You sign or type, they hear it</h2>
            <SpokenBar
              spoken={sent}
              label="Sent to them"
              empty="Sign, type or tap a phrase. It’s spoken aloud on their device."
              repeatLabel="↻ Send again"
              onRepeat={() => sent && sendSigned(sent)}
              onChoose={(text) => sent && sendSigned({ ...sent, text, alternatives: [], needsConfirmation: false })}
            />
            {signs.error && <p role="alert" className="rounded-lg bg-red-950 px-3 py-2 text-red-100">{signs.error}</p>}
            <button
              type="button"
              onClick={() => setReading((r) => !r)}
              aria-pressed={reading}
              className={`rounded-xl px-6 py-4 text-xl font-bold ${reading ? 'bg-sky-300 text-slate-950 hover:bg-sky-200' : 'bg-slate-800 text-white hover:bg-slate-700'}`}
            >
              {reading ? '✋ Reading my signs (hide)' : '✋ Read my signs'}
            </button>
            {reading && <SignReader rows={library.rows} busy={signs.busy} onSpeak={signs.speakSigns} />}
            <SpeakBox
              onSay={(text, source) => {
                sendSigned({ text, alternatives: [], needsConfirmation: false, fallback: false, source })
                void logSpoken(getConversation, text)
              }}
            />
          </section>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-2">
          <section aria-labelledby="outgoing-speech" className="space-y-4">
            <h2 id="outgoing-speech" className="text-xl font-bold text-accent-2">You speak, they see it signed</h2>
            <ListenPanel lines={speech.lines} error={speech.error} onPhrase={speech.translate} onInterim={onInterim} />
          </section>
          <section aria-labelledby="incoming-signs" className="space-y-4">
            <h2 id="incoming-signs" className="text-xl font-bold text-accent">They sign or type, you hear it</h2>
            <SpokenBar
              spoken={received}
              label="They said"
              empty="What they sign or type appears here and is spoken aloud."
              repeatLabel="🔊 Say again"
              onRepeat={() => received && tts.speak(received.text)}
              onChoose={() => {}}
            />
            {!tts.supported && <p className="text-amber-200">This browser can’t speak aloud, so read their messages here.</p>}
          </section>
        </div>
      )}
    </div>
  )
}

function StatusChip({ status }: { status: RoomStatus }) {
  const [text, style] =
    status === 'connected'
      ? ['Connected', 'bg-emerald-800 text-emerald-50']
      : status === 'error'
        ? ['Connection problem: retrying', 'bg-red-800 text-red-50']
        : ['Connecting…', 'bg-slate-700 text-slate-100']
  return <span role="status" className={`rounded-full px-3 py-1 text-sm font-semibold ${style}`}>{text}</span>
}

function PeerList({ peers, meId }: { peers: Peer[]; meId?: string }) {
  if (peers.length === 0) return null
  return (
    <ul aria-label="People in this room" className="flex flex-wrap gap-2">
      {peers.map((p) => (
        <li key={p.id} className="rounded-full bg-slate-800 px-3 py-1 text-sm">
          {p.role === 'sign' ? '✋' : '🎤'} {p.id === meId ? `${p.name} (you)` : p.name}
        </li>
      ))}
    </ul>
  )
}

function ShareCard({ code, open }: { code: string; open: boolean }) {
  const link = `${window.location.origin}/room/${code}`
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy this link:', link)
    }
  }
  return (
    <details open={open} className="rounded-2xl border border-slate-700 bg-slate-900 p-4">
      <summary className="cursor-pointer text-lg font-semibold">Invite someone</summary>
      <div className="mt-4 flex flex-wrap items-center gap-6">
        <QrCode text={link} label={`QR code for ${link}`} />
        <div className="space-y-3">
          <p className="text-slate-200">Scan the code or open the link on the other device. No account needed.</p>
          <p className="break-all font-mono text-lg text-white">{link}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={secondaryButton} onClick={() => void copy()}>{copied ? 'Copied ✓' : 'Copy link'}</button>
            {'share' in navigator && (
              <button type="button" className={secondaryButton}
                onClick={() => void navigator.share({ title: 'Join my SignBridge room', url: link }).catch(() => {})}>
                Share…
              </button>
            )}
          </div>
        </div>
      </div>
    </details>
  )
}
