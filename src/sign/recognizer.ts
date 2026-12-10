import { FEATURE_LENGTH } from './features'

export type Sample = { gloss: string; vector: Float32Array }
export type Recognition = { gloss: string; confidence: number; alternatives: string[]; distance: number }

/** Used when the library has fewer than two glosses, so there's nothing to compare against. */
const FALLBACK_REJECT_DISTANCE = 15
const MAX_PAIRS = 5000

function distance(a: Float32Array, b: Float32Array): number {
  let sum = 0
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i]
    sum += d * d
  }
  return Math.sqrt(sum)
}

/** Turns stored `signs.features` into samples, skipping rows with a malformed vector. */
export function toSamples(rows: { gloss: string; features: unknown }[]): Sample[] {
  const samples: Sample[] = []
  for (const row of rows) {
    const f = row.features
    if (Array.isArray(f) && f.length === FEATURE_LENGTH && f.every((n) => typeof n === 'number')) {
      samples.push({ gloss: row.gloss, vector: Float32Array.from(f as number[]) })
    }
  }
  return samples
}

/**
 * The default rejection distance: the median distance between samples of different glosses.
 * A new sign as far away as two different known signs gets confidence 0.
 */
export function defaultRejectDistance(samples: Sample[]): number {
  const distances: number[] = []
  const pairs = (samples.length * (samples.length - 1)) / 2
  const step = Math.max(1, Math.ceil(pairs / MAX_PAIRS))
  let n = 0
  for (let i = 0; i < samples.length; i++) {
    for (let j = i + 1; j < samples.length; j++) {
      if (n++ % step !== 0 || samples[i].gloss === samples[j].gloss) continue
      distances.push(distance(samples[i].vector, samples[j].vector))
    }
  }
  if (distances.length === 0) return FALLBACK_REJECT_DISTANCE
  distances.sort((a, b) => a - b)
  return distances[Math.floor(distances.length / 2)] || FALLBACK_REJECT_DISTANCE
}

/**
 * k-nearest-neighbour classification (k = 3, Euclidean, majority vote; ties go to
 * the closest gloss). Alternatives are the next-closest different glosses.
 */
export function classify(samples: Sample[], features: number[], rejectDistance: number, k = 3): Recognition | null {
  if (samples.length === 0 || features.length !== FEATURE_LENGTH) return null
  const query = Float32Array.from(features)
  const ranked = samples.map((s) => ({ gloss: s.gloss, d: distance(s.vector, query) })).sort((a, b) => a.d - b.d)

  const votes = new Map<string, { count: number; best: number }>()
  for (const { gloss, d } of ranked.slice(0, k)) {
    const v = votes.get(gloss) ?? { count: 0, best: d }
    votes.set(gloss, { count: v.count + 1, best: Math.min(v.best, d) })
  }
  const [gloss, vote] = [...votes].sort((a, b) => b[1].count - a[1].count || a[1].best - b[1].best)[0]

  const alternatives: string[] = []
  for (const r of ranked) {
    if (r.gloss !== gloss && !alternatives.includes(r.gloss)) alternatives.push(r.gloss)
    if (alternatives.length === 2) break
  }
  const confidence = Math.min(1, Math.max(0, 1 - vote.best / rejectDistance))
  return { gloss, confidence: Math.round(confidence * 100) / 100, alternatives, distance: vote.best }
}
