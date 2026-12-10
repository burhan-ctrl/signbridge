import type { RawFrame, Landmarks } from './types'

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11],
  [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
]
const ARM_CONNECTIONS: [number, number][] = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16]]

/** Draws the tracked hands and upper body over the camera view (canvas sized to the video). */
export function drawLandmarks(canvas: HTMLCanvasElement, frame: RawFrame) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { width, height } = canvas
  ctx.clearRect(0, 0, width, height)
  const line = (points: Landmarks, pairs: [number, number][], color: string, lineWidth: number) => {
    ctx.strokeStyle = color
    ctx.lineWidth = lineWidth
    ctx.lineCap = 'round'
    ctx.beginPath()
    for (const [a, b] of pairs) {
      ctx.moveTo(points[a].x * width, points[a].y * height)
      ctx.lineTo(points[b].x * width, points[b].y * height)
    }
    ctx.stroke()
  }
  if (frame.pose) line(frame.pose, ARM_CONNECTIONS, 'rgba(226, 232, 240, 0.7)', 4)
  if (frame.left) line(frame.left, HAND_CONNECTIONS, '#7dd3fc', 3)
  if (frame.right) line(frame.right, HAND_CONNECTIONS, '#fcd34d', 3)
}

export { HAND_CONNECTIONS }
