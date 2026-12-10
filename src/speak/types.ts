/** A sentence spoken aloud for the user, from signs, typing or a quick phrase. */
export type Spoken = {
  text: string
  alternatives: string[]
  needsConfirmation: boolean
  fallback: boolean
  source: 'signs' | 'typed' | 'phrase'
}
