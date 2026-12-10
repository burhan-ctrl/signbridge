import type { KeyFrame, Point, SignKeyframes } from '../sign/types'

/**
 * Arms relaxed at the sides. Body space is the camera's view of a person facing
 * you, so the signer's left shoulder appears on the right (+x).
 */
export const REST_POSE: KeyFrame = {
  pose: [
    [0, -0.78], // nose
    [0.5, 0], // left shoulder
    [-0.5, 0], // right shoulder
    [0.62, 0.72], // left elbow
    [-0.62, 0.72], // right elbow
    [0.58, 1.38], // left wrist
    [-0.58, 1.38], // right wrist
  ],
  lh: null,
  rh: null,
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const lerpPoints = (a: Point[], b: Point[], t: number): Point[] =>
  a.map((p, i) => [lerp(p[0], b[i][0], t), lerp(p[1], b[i][1], t)])

function lerpHand(a: Point[] | null, b: Point[] | null, t: number): Point[] | null {
  if (a && b) return lerpPoints(a, b, t)
  return t < 0.5 ? a : b
}

export function lerpFrame(a: KeyFrame, b: KeyFrame, t: number): KeyFrame {
  const k = Math.min(1, Math.max(0, t))
  return { pose: lerpPoints(a.pose, b.pose, k), lh: lerpHand(a.lh, b.lh, k), rh: lerpHand(a.rh, b.rh, k) }
}

/** The pose at `ms` into a recording, interpolating between stored frames. */
export function sampleClip(clip: SignKeyframes, ms: number): KeyFrame {
  const frames = clip.frames
  if (frames.length === 0) return REST_POSE
  const pos = Math.min((ms / 1000) * clip.fps, frames.length - 1)
  const lo = Math.floor(pos)
  const hi = Math.min(lo + 1, frames.length - 1)
  return lerpFrame(frames[lo], frames[hi], pos - lo)
}

export const clipDurationMs = (clip: SignKeyframes) =>
  clip.frames.length <= 1 ? 400 : ((clip.frames.length - 1) / clip.fps) * 1000

/** Right hand raised to the side of the face, used while showing letter cards. */
export const FINGERSPELL_POSE: KeyFrame = {
  pose: [
    [0, -0.78],
    [0.5, 0],
    [-0.5, 0],
    [0.62, 0.72],
    [-0.78, 0.55],
    [0.58, 1.38],
    [-0.62, -0.15],
  ],
  lh: null,
  rh: null,
}
