// Copies MediaPipe's WASM runtime into public/ so the app serves the exact
// version it was built against (no CDN at demo time). Runs before dev and build.
import { cpSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const from = join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm')
const to = join(root, 'public', 'mediapipe', 'wasm')
mkdirSync(to, { recursive: true })
cpSync(from, to, { recursive: true })
console.log('Copied MediaPipe WASM to public/mediapipe/wasm')
