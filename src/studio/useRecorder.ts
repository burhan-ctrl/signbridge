import { useCallback, useRef, useState } from 'react'
import type { RawFrame } from '../cv/types'
import { buildKeyframes } from '../sign/keyframes'
import { signFeatures } from '../sign/features'
import type { SignKeyframes } from '../sign/types'

export const MAX_RECORD_MS = 3000
const MIN_RECORD_MS = 300

export type Recording = { gloss: string; keyframes: SignKeyframes; features: number[]; durationMs: number }
type Phase = 'idle' | 'countdown' | 'recording'

/** 3-2-1 countdown, then collects frames for up to 3 seconds and checks the result. */
export function useRecorder() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [countdown, setCountdown] = useState(0)
  const [result, setResult] = useState<Recording | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const frames = useRef<RawFrame[]>([])
  const recording = useRef(false)
  const timers = useRef<number[]>([])
  const glossRef = useRef('')

  const finish = useCallback(() => {
    if (!recording.current) return
    recording.current = false
    timers.current.forEach(clearTimeout)
    timers.current = []
    setPhase('idle')
    const captured = frames.current
    frames.current = []
    const durationMs = captured.length > 1 ? captured[captured.length - 1].t - captured[0].t : 0
    const withHands = captured.filter((f) => f.left || f.right).length
    const keyframes = buildKeyframes(captured)
    if (durationMs < MIN_RECORD_MS) return setProblem('That was too short. Try again.')
    if (keyframes.frames.length < 4) return setProblem('Your shoulders weren’t visible. Step back so your upper body is in view.')
    if (withHands < captured.length * 0.3) return setProblem('Your hands were hardly visible. Keep them in the frame while you sign.')
    setResult({ gloss: glossRef.current, keyframes, features: signFeatures(captured), durationMs: Math.round(durationMs) })
  }, [])

  const start = useCallback((gloss: string) => {
    glossRef.current = gloss
    setResult(null)
    setProblem(null)
    setPhase('countdown')
    setCountdown(3)
    timers.current = [
      window.setTimeout(() => setCountdown(2), 1000),
      window.setTimeout(() => setCountdown(1), 2000),
      window.setTimeout(() => {
        frames.current = []
        recording.current = true
        setPhase('recording')
        timers.current.push(window.setTimeout(finish, MAX_RECORD_MS))
      }, 3000),
    ]
  }, [finish])

  const addFrame = useCallback((frame: RawFrame) => {
    if (recording.current) frames.current.push(frame)
  }, [])

  const discard = useCallback(() => {
    setResult(null)
    setProblem(null)
  }, [])

  return { phase, countdown, result, problem, start, stop: finish, addFrame, discard }
}
