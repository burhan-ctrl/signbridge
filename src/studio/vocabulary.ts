/** Starter vocabulary from PROMPT.md, with the English words each gloss covers. */
export const STARTER_VOCABULARY: { gloss: string; words: string[] }[] = [
  { gloss: 'HELLO', words: ['hello', 'hi'] },
  { gloss: 'ME', words: ['me', 'i'] },
  { gloss: 'YOU', words: ['you'] },
  { gloss: 'NAME', words: ['name'] },
  { gloss: 'WHAT', words: ['what'] },
  { gloss: 'HOW', words: ['how'] },
  { gloss: 'THANK-YOU', words: ['thank you', 'thanks'] },
  { gloss: 'PLEASE', words: ['please'] },
  { gloss: 'YES', words: ['yes', 'yeah'] },
  { gloss: 'NO', words: ['no', 'not'] },
  { gloss: 'HELP', words: ['help'] },
  { gloss: 'UNDERSTAND', words: ['understand'] },
  { gloss: 'GOOD', words: ['good', 'fine'] },
  { gloss: 'WHERE', words: ['where'] },
  { gloss: 'NICE', words: ['nice'] },
  { gloss: 'MEET', words: ['meet'] },
  { gloss: 'AGAIN', words: ['again', 'repeat'] },
  { gloss: 'SLOW', words: ['slow', 'slowly'] },
]

export const SAMPLES_PER_SIGN = 3

/** Upper-case, spaces to hyphens, only the characters the database accepts. */
export function sanitizeGloss(input: string): string {
  return input.toUpperCase().replace(/\s+/g, '-').replace(/[^A-Z0-9_-]/g, '')
}

export const isValidGloss = (gloss: string) => /^[A-Z0-9][A-Z0-9_-]*$/.test(gloss)

export const defaultWords = (gloss: string) =>
  gloss.startsWith('FS-') ? [] : [gloss.toLowerCase().replace(/[-_]+/g, ' ')]
