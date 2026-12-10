import type { HandLandmarkerResult } from '@mediapipe/tasks-vision'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { getHandLandmarker, getPoseLandmarker } from './models'
import type { Landmarks, RawFrame } from './types'

export type TrackerStatus = 'idle' | 'loading' | 'ready' | 'error'

/**
 * Runs hand tracking on every new video frame and pose tracking on every other
 * frame, and passes each result to `onFrame`. Results never go through React
 * state, so tracking doesn't re-render the page 30 times a second.
 */
export function useLandmarks(
  videoRef: RefObject<HTMLVideoElement | null>,
  enabled: boolean,
  onFrame: (frame: RawFrame) => void,
) {
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const status: TrackerStatus = !enabled ? 'idle' : error ? 'error' : loaded ? 'ready' : 'loading'
  const onFrameRef = useRef(onFrame)
  useEffect(() => {
    onFrameRef.current = onFrame
  })

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    let raf = 0
    let frameCount = 0
    let lastVideoTime = -1
    let lastPose: Landmarks | null = null

    Promise.all([getHandLandmarker(), getPoseLandmarker()])
      .then(([hands, pose]) => {
        if (cancelled) return
        setLoaded(true)
        const tick = () => {
          if (cancelled) return
          const video = videoRef.current
          if (video && video.readyState >= 2 && video.videoWidth > 0 && video.currentTime !== lastVideoTime) {
            lastVideoTime = video.currentTime
            const now = performance.now()
            const handResult = hands.detectForVideo(video, now)
            if (frameCount++ % 2 === 0) lastPose = pose.detectForVideo(video, now).landmarks[0] ?? null
            onFrameRef.current({
              t: now,
              aspect: video.videoWidth / video.videoHeight,
              pose: lastPose,
              ...splitHands(handResult),
            })
          }
          raf = requestAnimationFrame(tick)
        }
        tick()
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : String(err))
      })

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      setLoaded(false)
      setError(null)
    }
  }, [enabled, videoRef])

  return { status, error }
}

/** Sorts detected hands into the signer's left and right hand. */
function splitHands(result: HandLandmarkerResult): { left: Landmarks | null; right: Landmarks | null } {
  let left: Landmarks | null = null
  let right: Landmarks | null = null
  result.landmarks.forEach((landmarks, i) => {
    // MediaPipe reports the subject's own hand for an unmirrored image.
    const label = result.handedness[i]?.[0]?.categoryName
    if (label === 'Left' && !left) left = landmarks
    else if (label === 'Right' && !right) right = landmarks
    else if (!left) left = landmarks
    else if (!right) right = landmarks
  })
  return { left, right }
}
