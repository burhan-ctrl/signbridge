// No 0/O, 1/I/L: easy to read aloud and type.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const ROOM_CODE_LENGTH = 6

export function newRoomCode(): string {
  const values = crypto.getRandomValues(new Uint32Array(ROOM_CODE_LENGTH))
  return Array.from(values, (v) => ALPHABET[v % ALPHABET.length]).join('')
}

export function normalizeRoomCode(raw: string | undefined): string | null {
  const code = (raw ?? '').trim().toUpperCase()
  return code.length === ROOM_CODE_LENGTH && [...code].every((c) => ALPHABET.includes(c)) ? code : null
}
