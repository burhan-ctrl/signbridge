import type { Nmm, PlanToken, SignKeyframes } from '../sign/types'
import { clipDurationMs } from './rig'

/** Recorded signs by gloss, ready for playback (one recording per gloss). */
export type PlaybackLibrary = Map<string, SignKeyframes>

export type Clip = {
  label: string
  nmm: Nmm
  keyframes: SignKeyframes | null // null: show a letter card instead
  letter: string | null
  durationMs: number
}

export const LETTER_MS = 350

function fingerspell(word: string, nmm: Nmm, library: PlaybackLibrary): Clip[] {
  const letters = word.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return [...letters].map((letter) => {
    const recorded = library.get(`FS-${letter}`)
    return recorded
      ? { label: `${letter} (${word})`, nmm, keyframes: recorded, letter: null, durationMs: clipDurationMs(recorded) }
      : { label: `${letter} (${word})`, nmm, keyframes: null, letter, durationMs: LETTER_MS }
  })
}

/** Turns a sign plan into playable clips. Signs missing from the library are fingerspelled. */
export function planToClips(plan: PlanToken[], library: PlaybackLibrary): Clip[] {
  return plan.flatMap((token) => {
    const recorded = token.kind === 'sign' ? library.get(token.gloss) : undefined
    if (recorded) {
      return [{ label: token.gloss, nmm: token.nmm, keyframes: recorded, letter: null, durationMs: clipDurationMs(recorded) }]
    }
    return fingerspell(token.gloss, token.nmm, library)
  })
}
