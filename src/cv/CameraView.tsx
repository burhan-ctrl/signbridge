import { useCallback, useRef, useState } from 'react'
import { primaryButton, secondaryButton } from '../components/ui/styles'
import { bodyFrame } from '../sign/keyframes'
import { drawLandmarks } from './drawLandmarks'
import type { RawFrame } from './types'
import { useCamera } from './useCamera'
import { useLandmarks, type TrackerStatus } from './useLandmarks'

export type Readiness = { body: boolean; left: boolean; right: boolean }

type Props = {
  onFrame?: (frame: RawFrame) => void
}

/**
 * Camera self-view with a landmark overlay. The preview is mirrored like a mirror;
 * tracking always runs on the unmirrored image.
 */
export function CameraView({ onFrame }: Props) {
  const camera = useCamera('user')
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const [readiness, setReadiness] = useState<Readiness>({ body: false, left: false, right: false })
  const lastReadinessAt = useRef(0)

  const handleFrame = useCallback(
    (frame: RawFrame) => {
      const canvas = overlayRef.current
      const video = camera.videoRef.current
      if (canvas && video) {
        if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth
        if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight
        drawLandmarks(canvas, frame)
      }
      // Update the indicators a few times a second, not every frame.
      if (frame.t - lastReadinessAt.current > 200) {
        lastReadinessAt.current = frame.t
        const next = { body: bodyFrame(frame) !== null, left: frame.left !== null, right: frame.right !== null }
        setReadiness((r) => (r.body === next.body && r.left === next.left && r.right === next.right ? r : next))
      }
      onFrame?.(frame)
    },
    [camera.videoRef, onFrame],
  )
  const tracker = useLandmarks(camera.videoRef, camera.active, handleFrame)

  return (
    <div className="space-y-3">
      <div className="relative aspect-video overflow-hidden rounded-2xl border border-slate-700 bg-slate-900">
        <video ref={camera.videoRef} playsInline muted className="h-full w-full -scale-x-100 object-cover" />
        <canvas ref={overlayRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full -scale-x-100 object-cover" />
        {!camera.active && (
          <div className="absolute inset-0 grid place-items-center p-4 text-center text-lg text-slate-300">
            Camera is off. Video stays on this device.
          </div>
        )}
        {camera.active && (
          <span className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-red-700 px-3 py-1 text-sm font-semibold">
            <span aria-hidden className="h-2 w-2 rounded-full bg-white" /> Camera on
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {camera.active ? (
          <button type="button" className={secondaryButton} onClick={camera.stop}>Stop camera</button>
        ) : (
          <button type="button" className={primaryButton} onClick={camera.start}>Start camera</button>
        )}
        <TrackerLine status={tracker.status} readiness={readiness} />
      </div>
      {(camera.error || tracker.error) && (
        <p role="alert" className="rounded-lg bg-red-950 px-3 py-2 text-red-100">
          {camera.error ? `Camera: ${camera.error}` : `Tracking: ${tracker.error}`}
        </p>
      )}
    </div>
  )
}

function TrackerLine({ status, readiness }: { status: TrackerStatus; readiness: Readiness }) {
  if (status === 'idle') return null
  if (status === 'loading') return <span role="status" className="text-slate-300">Loading hand tracking…</span>
  if (status === 'error') return null
  const item = (ok: boolean, label: string) => (
    <span className={`rounded-full px-3 py-1 text-sm font-semibold ${ok ? 'bg-emerald-800 text-emerald-50' : 'bg-slate-800 text-slate-300'}`}>
      {ok ? '✓' : '·'} {label}
    </span>
  )
  return (
    <span className="flex flex-wrap gap-2" aria-label="Tracking status">
      {item(readiness.body, 'Shoulders')}
      {item(readiness.right, 'Right hand')}
      {item(readiness.left, 'Left hand')}
    </span>
  )
}
