import type { NormalizedLandmark } from '@mediapipe/tasks-vision'

export type Landmarks = NormalizedLandmark[]

/**
 * One processed camera frame, in MediaPipe's normalized image coordinates (0–1)
 * of the unmirrored camera image. `left` and `right` are the signer's own hands.
 */
export type RawFrame = {
  t: number // performance.now() in ms
  aspect: number // video width / height, so x and y distances can be compared
  pose: Landmarks | null
  left: Landmarks | null
  right: Landmarks | null
}
