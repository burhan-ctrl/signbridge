import { useCallback, useEffect, useRef, useState } from 'react'

/** Starts the camera only on an explicit user action, and stops it on unmount. */
export function useCamera(facingMode: 'user' | 'environment' = 'user') {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [error, setError] = useState<string | null>(null)

  const start = useCallback(async () => {
    try {
      const next = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 960 }, height: { ideal: 540 } },
        audio: false,
      })
      setError(null)
      setStream(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }, [facingMode])

  const stop = useCallback(() => setStream(null), [])

  useEffect(() => {
    const video = videoRef.current
    if (video && stream) {
      video.srcObject = stream
      video.play().catch(() => {})
    }
    // Stopping the tracks turns the camera light off when the stream changes or the page closes.
    return () => stream?.getTracks().forEach((track) => track.stop())
  }, [stream])

  return { videoRef, active: stream !== null, error, start, stop }
}
