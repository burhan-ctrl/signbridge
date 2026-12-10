import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { primaryButton, secondaryButton } from '../components/ui/styles'
import { CameraView } from '../cv/CameraView'
import type { RawFrame } from '../cv/types'
import { useStoredState } from '../lib/useStoredState'
import { signFeatures } from '../sign/features'
import { classify, defaultRejectDistance, toSamples } from '../sign/recognizer'
import type { SignRow } from '../sign/useSignLibrary'
import { Segmenter, type SegmentMode, type SegmentResult } from './segmenter'
import { SignTray, type TrayToken } from './SignTray'

const AUTO_SPEAK_AFTER_MS = 1500
/** Below this confidence a sign is treated as not recognized at all. */
const REJECT_BELOW = 0.15

type Props = {
  rows: SignRow[]
  busy: boolean
  /** Sends the tray to be spoken. Resolves true when it was spoken, so the tray can clear. */
  onSpeak: (tokens: TrayToken[]) => Promise<boolean>
}

/** Camera → single signs → recognized glosses in a tray → spoken sentence. */
export function SignReader({ rows, busy, onSpeak }: Props) {
  const [mode, setMode] = useStoredState<SegmentMode>('signbridge.segmentMode', 'hold')
  const [tolerance, setTolerance] = useStoredState<number>('signbridge.matchTolerance', 1)
  const [tray, setTray] = useState<TrayToken[]>([])
  const [holding, setHolding] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const segmenter = useRef(new Segmenter())
  const nextId = useRef(1)
  const speaking = useRef(false)

  const samples = useMemo(() => toSamples(rows), [rows])
  const glossCount = useMemo(() => new Set(samples.map((s) => s.gloss)).size, [samples])
  const baseReject = useMemo(() => defaultRejectDistance(samples), [samples])
  const rejectDistance = baseReject * tolerance

  useEffect(() => {
    segmenter.current.mode = mode
    segmenter.current.cancel()
  }, [mode])

  const handleSegment = useCallback(
    (result: SegmentResult | null) => {
      if (!result) return
      if ('problem' in result) return setStatus(result.problem)
      const match = classify(samples, signFeatures(result.frames), rejectDistance)
      if (!match) return setStatus('Your sign library is empty. Record signs in Sign Studio first.')
      if (match.confidence < REJECT_BELOW) return setStatus(`Didn’t recognize that sign (closest: ${match.gloss}). Try again.`)
      setStatus(`Recognized ${match.gloss} (${Math.round(match.confidence * 100)}% sure)`)
      const token = { id: nextId.current++, gloss: match.gloss, confidence: match.confidence, alternatives: match.alternatives }
      setTray((t) => [...t, token].slice(-40))
    },
    [samples, rejectDistance],
  )

  const onFrame = useCallback((frame: RawFrame) => handleSegment(segmenter.current.push(frame)), [handleSegment])

  const beginHold = useCallback(() => {
    segmenter.current.begin()
    setHolding(true)
    setStatus('Signing…')
  }, [])
  const endHold = useCallback(() => {
    setHolding(false)
    handleSegment(segmenter.current.end())
  }, [handleSegment])

  const speak = useCallback(async () => {
    if (speaking.current || tray.length === 0) return
    speaking.current = true
    const sent = tray
    const ok = await onSpeak(sent)
    speaking.current = false
    if (!ok) return
    setTray((t) => t.filter((x) => !sent.includes(x)))
    setStatus(null)
  }, [tray, onSpeak])

  // Hold the spacebar to sign, unless typing or using another control.
  useEffect(() => {
    if (mode !== 'hold') return
    const interactive = (el: EventTarget | null) =>
      el instanceof HTMLElement && !el.dataset.hold && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(el.tagName))
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || interactive(e.target)) return
      e.preventDefault()
      if (!e.repeat && !segmenter.current.active) beginHold()
    }
    const up = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || !segmenter.current.active) return
      e.preventDefault()
      endHold()
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [mode, beginHold, endHold])

  // Auto mode: speak once nobody has signed for 1.5 s.
  useEffect(() => {
    if (mode !== 'auto' || tray.length === 0 || busy) return
    const timer = window.setInterval(() => {
      const seg = segmenter.current
      if (!seg.active && performance.now() - seg.lastActivity > AUTO_SPEAK_AFTER_MS) void speak()
    }, 250)
    return () => clearInterval(timer)
  }, [mode, tray.length, busy, speak])

  const swap = (id: number) =>
    setTray((t) =>
      t.map((x) =>
        x.id === id && x.alternatives.length > 0
          ? { ...x, gloss: x.alternatives[0], confidence: 1, alternatives: [...x.alternatives.slice(1), x.gloss] }
          : x,
      ),
    )

  const pointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    beginHold()
  }

  return (
    <div className="space-y-4">
      <CameraView onFrame={onFrame} />

      {samples.length === 0 ? (
        <p className="rounded-lg bg-amber-950 px-3 py-2 text-amber-100">
          Your sign library is empty. <Link to="/studio" className="font-semibold underline">Record signs in Sign Studio</Link> first.
        </p>
      ) : (
        <p className="text-sm text-slate-300">Recognizes {glossCount} signs from {samples.length} recordings.</p>
      )}

      <fieldset className="flex flex-wrap items-center gap-4">
        <legend className="sr-only">How signs are detected</legend>
        {(['hold', 'auto'] as const).map((m) => (
          <label key={m} className="flex items-center gap-2 text-base">
            <input type="radio" name="segment-mode" checked={mode === m} onChange={() => setMode(m)} className="h-5 w-5" />
            {m === 'hold' ? 'Hold to sign' : 'Automatic'}
          </label>
        ))}
        <label className="flex items-center gap-2 text-base">
          Match tolerance
          <input type="range" min={0.5} max={2} step={0.1} value={tolerance} onChange={(e) => setTolerance(Number(e.target.value))}
            aria-valuetext={`${Math.round(tolerance * 100)}%`} />
          <span className="w-12 text-sm text-slate-300">{Math.round(tolerance * 100)}%</span>
        </label>
      </fieldset>

      {mode === 'hold' ? (
        <button
          type="button"
          data-hold="true"
          onPointerDown={pointerDown}
          onPointerUp={endHold}
          onPointerCancel={endHold}
          onContextMenu={(e) => e.preventDefault()}
          aria-pressed={holding}
          className={`w-full touch-none select-none rounded-2xl px-6 py-5 text-xl font-bold ${holding ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-white hover:bg-slate-700'}`}
        >
          {holding ? 'Signing… release when done' : '✋ Hold while you sign (or hold Space)'}
        </button>
      ) : (
        <p className="rounded-xl bg-slate-800 px-4 py-3 text-base text-slate-200">
          Just sign. Each sign ends when your hands pause, and the sentence is spoken after {AUTO_SPEAK_AFTER_MS / 1000} s without signing.
        </p>
      )}

      <p role="status" className="min-h-6 text-base text-slate-200">{status}</p>

      <SignTray tokens={tray} onSwap={swap} onRemove={(id) => setTray((t) => t.filter((x) => x.id !== id))} />

      <div className="flex flex-wrap gap-2">
        <button type="button" className={primaryButton} disabled={tray.length === 0 || busy} onClick={() => void speak()}>
          {busy ? 'Speaking…' : '🔊 Speak'}
        </button>
        <button type="button" className={secondaryButton} disabled={tray.length === 0} onClick={() => setTray([])}>Clear</button>
      </div>
    </div>
  )
}
