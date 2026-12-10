import {
  FilesetResolver,
  HandLandmarker,
  PoseLandmarker,
} from '@mediapipe/tasks-vision'

// Served from public/, copied there by scripts/copy-mediapipe-wasm.mjs.
const WASM_BASE = `${import.meta.env.BASE_URL}mediapipe/wasm`

export const MODEL_URLS = {
  hand: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  pose: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  face: 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
} as const

type WasmFileset = Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>

let fileset: Promise<WasmFileset> | null = null
const getFileset = () => (fileset ??= FilesetResolver.forVisionTasks(WASM_BASE))

/** Try the GPU first; fall back to the CPU where WebGL2 isn't available. */
async function withDelegate<T>(create: (delegate: 'GPU' | 'CPU') => Promise<T>): Promise<T> {
  try {
    return await create('GPU')
  } catch {
    return create('CPU')
  }
}

// Landmarkers are expensive to create (a few seconds), so every page shares one of each.
let hands: Promise<HandLandmarker> | null = null
let pose: Promise<PoseLandmarker> | null = null

export function getHandLandmarker(): Promise<HandLandmarker> {
  hands ??= withDelegate(async (delegate) =>
    HandLandmarker.createFromOptions(await getFileset(), {
      baseOptions: { modelAssetPath: MODEL_URLS.hand, delegate },
      runningMode: 'VIDEO',
      numHands: 2,
    }),
  ).catch((error: unknown) => {
    hands = null // allow a retry
    throw error
  })
  return hands
}

export function getPoseLandmarker(): Promise<PoseLandmarker> {
  pose ??= withDelegate(async (delegate) =>
    PoseLandmarker.createFromOptions(await getFileset(), {
      baseOptions: { modelAssetPath: MODEL_URLS.pose, delegate },
      runningMode: 'VIDEO',
      numPoses: 1,
    }),
  ).catch((error: unknown) => {
    pose = null
    throw error
  })
  return pose
}
