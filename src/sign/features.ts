import type { RawFrame, Landmarks } from '../cv/types'
import { bodyFrame } from './keyframes'

export const FRAMES_PER_SIGN = 16
export const FEATURES_PER_FRAME = 130 // 2 hands × 21 × 3, plus 2 wrists × (x, y)
export const FEATURE_LENGTH = FRAMES_PER_SIGN * FEATURES_PER_FRAME // 2080

/** Hand shape: landmarks relative to the wrist, scaled by the wrist → middle-knuckle distance. */
function handShape(hand: Landmarks | null, aspect: number): number[] {
  if (!hand) return new Array(63).fill(0)
  const w = hand[0]
  const m = hand[9]
  const scale = Math.hypot((m.x - w.x) * aspect, m.y - w.y, m.z - w.z) || 1
  return hand.flatMap((l) => [((l.x - w.x) * aspect) / scale, (l.y - w.y) / scale, (l.z - w.z) / scale])
}

/** 130 numbers describing one frame: both hand shapes, and where each wrist is relative to the shoulders. */
export function frameFeatures(frame: RawFrame): number[] {
  const out = [...handShape(frame.left, frame.aspect), ...handShape(frame.right, frame.aspect)]
  const body = bodyFrame(frame)
  const wrists: [Landmarks | null, number][] = [
    [frame.left, 15],
    [frame.right, 16],
  ]
  for (const [hand, poseIndex] of wrists) {
    const wrist = hand?.[0] ?? frame.pose?.[poseIndex]
    if (body && wrist) out.push((wrist.x * body.aspect - body.cx) / body.width, (wrist.y - body.cy) / body.width)
    else out.push(0, 0)
  }
  return out
}

/** Linearly resamples a sequence of per-frame vectors to exactly `n` frames and flattens it. */
export function resample(sequence: number[][], n = FRAMES_PER_SIGN): number[] {
  if (sequence.length === 0) return new Array(n * FEATURES_PER_FRAME).fill(0)
  const out: number[] = []
  for (let i = 0; i < n; i++) {
    const pos = sequence.length === 1 ? 0 : (i * (sequence.length - 1)) / (n - 1)
    const lo = Math.floor(pos)
    const hi = Math.min(lo + 1, sequence.length - 1)
    const t = pos - lo
    const a = sequence[lo]
    const b = sequence[hi]
    for (let k = 0; k < a.length; k++) out.push(a[k] + (b[k] - a[k]) * t)
  }
  return out
}

/** The recognition vector stored in signs.features (length 2080). */
export function signFeatures(frames: RawFrame[]): number[] {
  return resample(frames.map(frameFeatures)).map((n) => Math.round(n * 1000) / 1000)
}
