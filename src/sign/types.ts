/** A 2D point in body space: shoulder midpoint at (0, 0), shoulder width 1, y pointing down. */
export type Point = [number, number]

/** Pose points kept for the avatar, as MediaPipe pose indices: nose, shoulders, elbows, wrists. */
export const POSE_POINTS = [0, 11, 12, 13, 14, 15, 16] as const
// Positions of those points inside KeyFrame.pose. "Left"/"right" are the signer's own sides.
export const P = { nose: 0, lShoulder: 1, rShoulder: 2, lElbow: 3, rElbow: 4, lWrist: 5, rWrist: 6 } as const

export type KeyFrame = {
  pose: Point[] // 7 points, in POSE_POINTS order
  lh: Point[] | null // 21 hand landmarks of the signer's left hand
  rh: Point[] | null
}

/** Stored in signs.keyframes. */
export type SignKeyframes = { fps: number; frames: KeyFrame[] }

export type Nmm = 'none' | 'yes_no_question' | 'wh_question' | 'negation' | 'emphasis'

/** One step of a sign plan, as returned by the speech-to-sign function. */
export type PlanToken = { gloss: string; kind: 'sign' | 'fingerspell'; nmm: Nmm }
