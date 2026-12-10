import type { NormalizedLandmark } from '@mediapipe/tasks-vision'
import type { RawFrame } from '../cv/types'
import { POSE_POINTS, type KeyFrame, type Point, type SignKeyframes } from './types'

export const KEYFRAME_FPS = 15
const round = (n: number) => Math.round(n * 1000) / 1000

/** Shoulder midpoint and width in aspect-corrected image units, or null if shoulders aren't visible. */
export function bodyFrame(frame: RawFrame) {
  const pose = frame.pose
  if (!pose) return null
  const ls = pose[11]
  const rs = pose[12]
  if ((ls.visibility ?? 1) < 0.5 || (rs.visibility ?? 1) < 0.5) return null
  const a = frame.aspect
  const width = Math.hypot((ls.x - rs.x) * a, ls.y - rs.y)
  if (width < 0.02) return null
  return { cx: ((ls.x + rs.x) / 2) * a, cy: (ls.y + rs.y) / 2, width, aspect: a }
}

/** Converts one camera frame to body space so recordings from any framing play back the same size. */
export function toKeyFrame(frame: RawFrame): KeyFrame | null {
  const body = bodyFrame(frame)
  if (!body || !frame.pose) return null
  const map = (l: NormalizedLandmark): Point => [
    round((l.x * body.aspect - body.cx) / body.width),
    round((l.y - body.cy) / body.width),
  ]
  return {
    pose: POSE_POINTS.map((i) => map(frame.pose![i])),
    lh: frame.left ? frame.left.map(map) : null,
    rh: frame.right ? frame.right.map(map) : null,
  }
}

/** Resamples a recording to a steady frame rate, skipping frames where the shoulders weren't visible. */
export function buildKeyframes(frames: RawFrame[], fps = KEYFRAME_FPS): SignKeyframes {
  const usable = frames.flatMap((f) => {
    const k = toKeyFrame(f)
    return k ? [{ t: f.t, k }] : []
  })
  if (usable.length === 0) return { fps, frames: [] }
  const start = usable[0].t
  const end = usable[usable.length - 1].t
  const step = 1000 / fps
  const out: KeyFrame[] = []
  let j = 0
  for (let t = start; t <= end + 1e-6; t += step) {
    while (j + 1 < usable.length && Math.abs(usable[j + 1].t - t) <= Math.abs(usable[j].t - t)) j++
    out.push(usable[j].k)
  }
  return { fps, frames: out }
}
