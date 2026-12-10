import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import type { KeyFrame, Nmm, PlanToken, SignKeyframes } from '../sign/types'
import { planToClips, type Clip, type PlaybackLibrary } from './clips'
import { drawAvatar } from './draw'
import { clipDurationMs, FINGERSPELL_POSE, lerpFrame, REST_POSE, sampleClip } from './rig'

export type AvatarHandle = {
  /** Adds a sign plan to the end of the queue. */
  enqueue: (plan: PlanToken[]) => void
  /** Plays one recording right away (Sign Studio preview). */
  playKeyframes: (keyframes: SignKeyframes, label: string) => void
  replayLast: () => void
  clear: () => void
}

type Props = {
  library: PlaybackLibrary
  speed?: number
  mirror?: boolean
  ref?: Ref<AvatarHandle>
}

const BLEND_MS = 120 // cross-fade between signs
const REST_MS = 300 // return to rest when the queue is empty
const CATCH_UP_QUEUE = 8 // play faster when this many clips are waiting
const MAX_STEP_MS = 100
const CANVAS_W = 360
const CANVAS_H = 420

const NMM_LABELS: Record<Nmm, string | null> = {
  none: null,
  yes_no_question: 'Yes/no question · eyebrows up',
  wh_question: 'WH-question · eyebrows down',
  negation: 'Negation · head shake',
  emphasis: 'Emphasis',
}

export function AvatarPlayer({ library, speed = 1, mirror = false, ref }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const settings = useRef({ library, speed, mirror })
  useEffect(() => {
    settings.current = { library, speed, mirror }
  })
  const player = useRef({
    queue: [] as Clip[],
    current: null as Clip | null,
    clipMs: 0,
    idleMs: 0,
    from: REST_POSE as KeyFrame, // pose when the current clip started
    shown: REST_POSE as KeyFrame, // pose drawn on the last frame
    restFrom: REST_POSE as KeyFrame,
    lastClips: [] as Clip[],
  })
  const [nowPlaying, setNowPlaying] = useState<{ label: string; nmm: Nmm } | null>(null)
  const [catchingUp, setCatchingUp] = useState(false)

  useImperativeHandle(ref, () => ({
    enqueue(plan) {
      const clips = planToClips(plan, settings.current.library)
      player.current.queue.push(...clips)
      if (clips.length) player.current.lastClips = clips
    },
    playKeyframes(keyframes, label) {
      const clip: Clip = { label, nmm: 'none', keyframes, letter: null, durationMs: clipDurationMs(keyframes) }
      player.current.queue = [clip]
      player.current.current = null
      player.current.lastClips = [clip]
    },
    replayLast() {
      player.current.queue.push(...player.current.lastClips)
    },
    clear() {
      player.current.queue = []
      player.current.current = null
    },
  }), [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    // Use the canvas's own window: in a Picture-in-Picture window it keeps animating
    // while the main tab is in the background behind a video call.
    const view = canvas.ownerDocument.defaultView ?? window
    const dpr = view.devicePixelRatio || 1
    canvas.width = CANVAS_W * dpr
    canvas.height = CANVAS_H * dpr

    let raf = 0
    let prev = view.performance.now()
    let announced: string | null = null
    let fastShown = false

    const loop = (time: number) => {
      const p = player.current
      const fast = p.queue.length > CATCH_UP_QUEUE
      // Cap each step so a paused tab (or a slow frame) doesn't skip queued signs.
      const dt = Math.min(time - prev, MAX_STEP_MS) * settings.current.speed * (fast ? 1.25 : 1)
      prev = time
      if (fast !== fastShown) {
        fastShown = fast
        setCatchingUp(fast)
      }

      if (!p.current && p.queue.length > 0) {
        p.current = p.queue.shift()!
        p.clipMs = 0
        p.from = p.shown
      }

      let frame: KeyFrame
      let nmm: Nmm = 'none'
      let letter: string | null = null
      const clip = p.current
      if (clip) {
        p.clipMs += dt
        const stretch = clip.nmm === 'emphasis' ? 1.3 : 1
        const total = clip.durationMs * stretch
        const target = clip.keyframes ? sampleClip(clip.keyframes, Math.min(p.clipMs, total) / stretch) : FINGERSPELL_POSE
        frame = p.clipMs < BLEND_MS ? lerpFrame(p.from, target, p.clipMs / BLEND_MS) : target
        nmm = clip.nmm
        letter = clip.letter
        if (p.clipMs >= total) {
          p.current = null
          p.idleMs = 0
          p.restFrom = frame
        }
      } else {
        p.idleMs += dt
        frame = lerpFrame(p.restFrom, REST_POSE, p.idleMs / REST_MS)
      }
      p.shown = frame

      const label = clip ? `${clip.label}|${clip.nmm}` : null
      if (label !== announced) {
        announced = label
        setNowPlaying(clip ? { label: clip.label, nmm: clip.nmm } : null)
      }

      drawAvatar(canvas, frame, { mirror: settings.current.mirror, nmm, timeMs: time, letter })
      raf = view.requestAnimationFrame(loop)
    }
    raf = view.requestAnimationFrame(loop)
    return () => view.cancelAnimationFrame(raf)
  }, [])

  const nmmLabel = nowPlaying ? NMM_LABELS[nowPlaying.nmm] : null
  return (
    <figure className="space-y-2">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Signing avatar"
        className="aspect-[6/7] w-full rounded-2xl border border-slate-700 bg-slate-900"
      />
      <figcaption className="flex min-h-9 flex-wrap items-center gap-2">
        <span className="text-2xl font-bold tracking-wide">{nowPlaying?.label ?? ' '}</span>
        {nmmLabel && <span className="rounded-full bg-sky-900 px-3 py-1 text-sm text-sky-100">{nmmLabel}</span>}
        {catchingUp && <span className="rounded-full bg-amber-900 px-3 py-1 text-sm text-amber-100">Catching up</span>}
      </figcaption>
    </figure>
  )
}
