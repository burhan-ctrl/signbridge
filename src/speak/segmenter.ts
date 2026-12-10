import type { RawFrame } from '../cv/types'
import { bodyFrame } from '../sign/keyframes'

export type SegmentMode = 'hold' | 'auto'
export type SegmentResult = { frames: RawFrame[] } | { problem: string }

export const MIN_SIGN_MS = 300
export const MAX_SIGN_MS = 3000
const STILL_MS = 400
/** Wrist speed in shoulder widths per second. */
const START_SPEED = 0.6
const STILL_SPEED = 0.25
/** Speed is measured over this window, which smooths out landmark jitter. */
const SPEED_WINDOW_MS = 120

/**
 * Cuts the camera stream into single signs.
 * - hold: frames between begin() and end() (a held button or the spacebar).
 * - auto: a sign starts when a visible hand moves fast enough, and ends after
 *   400 ms of stillness or when the hands leave the frame.
 */
export class Segmenter {
  mode: SegmentMode = 'hold'
  private frames: RawFrame[] = []
  private collecting = false
  private startedAt = 0
  private stillSince: number | null = null
  private history: { t: number; wrists: [number, number][] }[] = []
  /** When a sign was last in progress, for "speak after 1.5 s without signing". */
  lastActivity = 0

  get active() {
    return this.collecting
  }

  /** Starts a sign. `now` is in the same clock as frame timestamps (performance.now()). */
  begin(now = performance.now()) {
    this.frames = []
    this.collecting = true
    this.startedAt = now
  }

  /** Ends a held sign. Returns null if nothing was being collected. */
  end(now = performance.now()): SegmentResult | null {
    if (!this.collecting) return null
    this.collecting = false
    const frames = this.frames
    this.frames = []
    this.lastActivity = now
    return check(frames, now - this.startedAt)
  }

  cancel() {
    this.collecting = false
    this.frames = []
    this.stillSince = null
  }

  /** Feeds one frame. In auto mode, returns a finished sign when one ends. */
  push(frame: RawFrame): SegmentResult | null {
    const speed = this.wristSpeed(frame)
    const hasHand = frame.left !== null || frame.right !== null

    if (this.mode === 'hold') {
      if (!this.collecting) return null
      this.frames.push(frame)
      this.lastActivity = frame.t
      return span(this.frames) >= MAX_SIGN_MS ? this.end(frame.t) : null
    }

    if (!this.collecting) {
      if (hasHand && speed !== null && speed > START_SPEED) {
        this.begin(frame.t)
        this.stillSince = null
        this.frames.push(frame)
      }
      return null
    }

    this.frames.push(frame)
    this.lastActivity = frame.t
    if (!hasHand) return this.finishAuto(frame.t)
    if (speed !== null && speed < STILL_SPEED) this.stillSince ??= frame.t
    else this.stillSince = null
    if (this.stillSince !== null && frame.t - this.stillSince >= STILL_MS) {
      // Drop the still tail so the sign matches how Studio recordings are framed.
      const since = this.stillSince
      this.frames = this.frames.filter((f) => f.t <= since)
      return this.finishAuto(frame.t)
    }
    if (span(this.frames) >= MAX_SIGN_MS) return this.finishAuto(frame.t)
    return null
  }

  private finishAuto(now: number): SegmentResult | null {
    this.stillSince = null
    const result = this.end(now)
    // In auto mode, a too-short twitch isn't worth a message.
    return result && 'problem' in result ? null : result
  }

  /** Fastest visible wrist, in shoulder widths per second (null without shoulders). */
  private wristSpeed(frame: RawFrame): number | null {
    const body = bodyFrame(frame)
    const wrists: [number, number][] = []
    if (body) {
      for (const hand of [frame.left, frame.right]) {
        if (hand) wrists.push([(hand[0].x * body.aspect - body.cx) / body.width, (hand[0].y - body.cy) / body.width])
      }
    }
    if (!body) {
      this.history = []
      return null
    }
    this.history.push({ t: frame.t, wrists })
    while (this.history.length > 2 && frame.t - this.history[1].t >= SPEED_WINDOW_MS) this.history.shift()
    const prev = this.history[0]
    const dt = (frame.t - prev.t) / 1000
    if (dt < 0.05 || dt > 0.5 || prev.wrists.length === 0 || wrists.length === 0) return null
    let fastest = 0
    for (const [x, y] of wrists) {
      const nearest = Math.min(...prev.wrists.map(([px, py]) => Math.hypot(x - px, y - py)))
      fastest = Math.max(fastest, nearest / dt)
    }
    return fastest
  }
}

function span(frames: RawFrame[]) {
  return frames.length > 1 ? frames[frames.length - 1].t - frames[0].t : 0
}

function check(frames: RawFrame[], heldMs: number): SegmentResult {
  if (heldMs < MIN_SIGN_MS || (frames.length >= 2 && span(frames) < MIN_SIGN_MS)) return { problem: 'Too short. Hold while you sign.' }
  if (frames.length < 2) return { problem: 'Too few camera frames. Is the camera on? If so, hold a little longer.' }
  const withHands = frames.filter((f) => f.left || f.right).length
  if (withHands < frames.length * 0.3) return { problem: 'No hands seen. Keep them in the frame.' }
  return { frames }
}
