/**
 * A tiny QR code encoder: byte mode, error correction level M, versions 1–6
 * (up to 106 bytes, plenty for a room link). Follows ISO/IEC 18004.
 * Returns rows of modules (true = dark), or null if the text is too long.
 */

// Data codewords per block, error-correction codewords per block, and blocks, for level M.
const VERSIONS_M = [
  { data: 16, ecc: 10, blocks: 1 },
  { data: 28, ecc: 16, blocks: 1 },
  { data: 44, ecc: 26, blocks: 1 },
  { data: 32, ecc: 18, blocks: 2 },
  { data: 43, ecc: 24, blocks: 2 },
  { data: 27, ecc: 16, blocks: 4 },
]
const ALIGNMENT_CENTER = [0, 18, 22, 26, 30, 34] // second alignment coordinate (the first is always 6)
const FORMAT_BITS_M = 0

export function encodeQr(text: string): boolean[][] | null {
  const bytes = new TextEncoder().encode(text)
  const index = VERSIONS_M.findIndex((v) => v.data * v.blocks >= bytes.length + 2)
  if (index < 0) return null
  const version = index + 1
  const spec = VERSIONS_M[index]
  const size = version * 4 + 17

  // 1. Data bits: byte mode, 8-bit length, the bytes, terminator, padding.
  const bits: number[] = []
  const push = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1)
  }
  push(0b0100, 4)
  push(bytes.length, 8)
  bytes.forEach((b) => push(b, 8))
  const capacityBits = spec.data * spec.blocks * 8
  push(0, Math.min(4, capacityBits - bits.length))
  push(0, (8 - (bits.length % 8)) % 8)
  for (let pad = 0xec; bits.length < capacityBits; pad ^= 0xec ^ 0x11) push(pad, 8)
  const data: number[] = []
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((acc, b) => (acc << 1) | b, 0))

  // 2. Split into blocks, add Reed–Solomon error correction, interleave.
  const divisor = rsDivisor(spec.ecc)
  const blocks = Array.from({ length: spec.blocks }, (_, b) => data.slice(b * spec.data, (b + 1) * spec.data))
  const eccs = blocks.map((block) => rsRemainder(block, divisor))
  const codewords: number[] = []
  for (let i = 0; i < spec.data; i++) blocks.forEach((block) => codewords.push(block[i]))
  for (let i = 0; i < spec.ecc; i++) eccs.forEach((ecc) => codewords.push(ecc[i]))

  // 3. Function patterns.
  const modules = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const isFunction = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const set = (x: number, y: number, dark: boolean) => {
    modules[y][x] = dark
    isFunction[y][x] = true
  }
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0)
    set(i, 6, i % 2 === 0)
  }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx
        const y = cy + dy
        const dist = Math.max(Math.abs(dx), Math.abs(dy))
        if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, dist !== 2 && dist !== 4)
      }
    }
  }
  if (version > 1) {
    const c = ALIGNMENT_CENTER[index]
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(c + dx, c + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
  }
  drawFormat(set, size, 0) // reserve the format areas

  // 4. Place the codewords in the zigzag order.
  let bit = 0
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j
        const upward = ((right + 1) & 2) === 0
        const y = upward ? size - 1 - vert : vert
        if (!isFunction[y][x] && bit < codewords.length * 8) {
          modules[y][x] = ((codewords[bit >>> 3] >>> (7 - (bit & 7))) & 1) === 1
          bit++
        }
      }
    }
  }

  // 5. Pick the mask with the lowest penalty.
  let best: boolean[][] | null = null
  let bestPenalty = Infinity
  for (let mask = 0; mask < 8; mask++) {
    const candidate = modules.map((row) => [...row])
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!isFunction[y][x] && maskBit(mask, x, y)) candidate[y][x] = !candidate[y][x]
      }
    }
    drawFormat((x, y, dark) => (candidate[y][x] = dark), size, mask)
    const p = penalty(candidate)
    if (p < bestPenalty) {
      bestPenalty = p
      best = candidate
    }
  }
  return best
}

function drawFormat(set: (x: number, y: number, dark: boolean) => void, size: number, mask: number) {
  const data = (FORMAT_BITS_M << 3) | mask
  let rem = data
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
  const bits = ((data << 10) | rem) ^ 0x5412
  const bit = (i: number) => ((bits >>> i) & 1) === 1
  for (let i = 0; i <= 5; i++) set(8, i, bit(i))
  set(8, 7, bit(6))
  set(8, 8, bit(7))
  set(7, 8, bit(8))
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i))
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i))
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i))
  set(8, size - 8, true) // the dark module
}

function maskBit(mask: number, x: number, y: number): boolean {
  switch (mask) {
    case 0: return (x + y) % 2 === 0
    case 1: return y % 2 === 0
    case 2: return x % 3 === 0
    case 3: return (x + y) % 3 === 0
    case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0
    case 5: return ((x * y) % 2) + ((x * y) % 3) === 0
    case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0
    default: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
  }
}

/** Simplified penalty: long runs, 2×2 blocks and dark/light balance. */
function penalty(m: boolean[][]): number {
  const size = m.length
  let score = 0
  let dark = 0
  for (let a = 0; a < size; a++) {
    let rowRun = 1
    let colRun = 1
    for (let b = 1; b < size; b++) {
      rowRun = m[a][b] === m[a][b - 1] ? rowRun + 1 : 1
      colRun = m[b][a] === m[b - 1][a] ? colRun + 1 : 1
      if (rowRun === 5) score += 3
      else if (rowRun > 5) score += 1
      if (colRun === 5) score += 3
      else if (colRun > 5) score += 1
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (m[y][x]) dark++
      if (x < size - 1 && y < size - 1 && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) score += 3
    }
  }
  score += Math.floor(Math.abs((dark * 20) / (size * size) - 10)) * 10
  return score
}

function gfMultiply(x: number, y: number): number {
  let z = 0
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d)
    z ^= ((y >>> i) & 1) * x
  }
  return z & 0xff
}

function rsDivisor(degree: number): number[] {
  const result = new Array<number>(degree).fill(0)
  result[degree - 1] = 1
  let root = 1
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < result.length; j++) {
      result[j] = gfMultiply(result[j], root)
      if (j + 1 < result.length) result[j] ^= result[j + 1]
    }
    root = gfMultiply(root, 0x02)
  }
  return result
}

function rsRemainder(data: number[], divisor: number[]): number[] {
  const result = divisor.map(() => 0)
  for (const b of data) {
    const factor = b ^ (result.shift() as number)
    result.push(0)
    divisor.forEach((coef, i) => (result[i] ^= gfMultiply(coef, factor)))
  }
  return result
}
