import { HAND_CONNECTIONS } from '../cv/drawLandmarks'
import { P, type KeyFrame, type Nmm, type Point } from '../sign/types'

export type DrawOptions = {
  mirror: boolean
  nmm: Nmm
  timeMs: number // for head-shake animation
  letter: string | null // fingerspelled letter with no recorded sign
}

const COLORS = {
  background: '#0f172a',
  body: '#334155',
  bodyEdge: '#64748b',
  sleeve: '#94a3b8',
  skin: '#e7c3a0',
  face: '#1e293b',
  right: '#fcd34d', // signer's right (usually dominant) hand
  left: '#7dd3fc',
}

export function drawAvatar(canvas: HTMLCanvasElement, frame: KeyFrame, options: DrawOptions) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { width: W, height: H } = canvas
  const scale = W * 0.27
  const ox = W / 2
  const oy = H * 0.43
  const xy = (p: Point): [number, number] => [ox + (options.mirror ? -p[0] : p[0]) * scale, oy + p[1] * scale]

  ctx.fillStyle = COLORS.background
  ctx.fillRect(0, 0, W, H)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const pose = frame.pose
  // Torso: from the shoulders down to fixed hips.
  const [lsx, lsy] = xy(pose[P.lShoulder])
  const [rsx, rsy] = xy(pose[P.rShoulder])
  const hipY = oy + 1.9 * scale
  ctx.fillStyle = COLORS.body
  ctx.strokeStyle = COLORS.bodyEdge
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(lsx, lsy)
  ctx.lineTo(rsx, rsy)
  ctx.lineTo(ox + (rsx - ox) * 0.8, hipY)
  ctx.lineTo(ox + (lsx - ox) * 0.8, hipY)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Arms: shoulder → elbow → wrist.
  ctx.strokeStyle = COLORS.sleeve
  ctx.lineWidth = 0.17 * scale
  for (const [s, e, w] of [
    [P.lShoulder, P.lElbow, P.lWrist],
    [P.rShoulder, P.rElbow, P.rWrist],
  ]) {
    ctx.beginPath()
    ctx.moveTo(...xy(pose[s]))
    ctx.lineTo(...xy(pose[e]))
    ctx.lineTo(...xy(pose[w]))
    ctx.stroke()
  }

  drawHead(ctx, xy(pose[P.nose]), scale, options)

  // Hands last, so signs in front of the face stay visible.
  drawHand(ctx, frame.lh, pose[P.lWrist], COLORS.left, xy, scale)
  drawHand(ctx, frame.rh, pose[P.rWrist], COLORS.right, xy, scale)

  if (options.letter) drawLetterCard(ctx, options.letter, W, scale)
}

function drawHead(ctx: CanvasRenderingContext2D, nose: [number, number], scale: number, o: DrawOptions) {
  const shake = o.nmm === 'negation' ? Math.sin((o.timeMs / 1000) * Math.PI * 2 * 2.5) * 0.07 * scale : 0
  const cx = nose[0] + shake
  const cy = nose[1] - 0.04 * scale
  const r = 0.36 * scale
  ctx.fillStyle = COLORS.skin
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fill()

  // Eyes
  const eyeY = cy - 0.02 * scale
  const eyeDx = 0.13 * scale
  ctx.fillStyle = COLORS.face
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.arc(cx + side * eyeDx, eyeY, 0.035 * scale, 0, Math.PI * 2)
    ctx.fill()
  }

  // Eyebrows carry facial grammar: raised for yes/no questions, furrowed for WH-questions.
  const browBase = eyeY - 0.12 * scale
  const lift = o.nmm === 'yes_no_question' ? -0.07 * scale : 0
  const furrow = o.nmm === 'wh_question' ? 0.06 * scale : 0
  ctx.strokeStyle = COLORS.face
  ctx.lineWidth = 0.035 * scale
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(cx + side * 0.21 * scale, browBase + lift)
    ctx.lineTo(cx + side * 0.06 * scale, browBase + lift + furrow)
    ctx.stroke()
  }

  // Mouth: a small line, turned down slightly for negation.
  const mouthY = cy + 0.17 * scale
  ctx.lineWidth = 0.03 * scale
  ctx.beginPath()
  ctx.moveTo(cx - 0.1 * scale, mouthY)
  ctx.quadraticCurveTo(cx, mouthY + (o.nmm === 'negation' ? -0.04 : 0.03) * scale, cx + 0.1 * scale, mouthY)
  ctx.stroke()
}

function drawHand(
  ctx: CanvasRenderingContext2D,
  hand: Point[] | null,
  poseWrist: Point,
  color: string,
  xy: (p: Point) => [number, number],
  scale: number,
) {
  if (!hand) {
    // No hand tracked: a closed hand at the wrist.
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(...xy(poseWrist), 0.09 * scale, 0, Math.PI * 2)
    ctx.fill()
    return
  }
  // Join the forearm to the hand's own wrist point.
  ctx.strokeStyle = COLORS.sleeve
  ctx.lineWidth = 0.12 * scale
  ctx.beginPath()
  ctx.moveTo(...xy(poseWrist))
  ctx.lineTo(...xy(hand[0]))
  ctx.stroke()

  ctx.strokeStyle = color
  ctx.lineWidth = 0.05 * scale
  ctx.beginPath()
  for (const [a, b] of HAND_CONNECTIONS) {
    ctx.moveTo(...xy(hand[a]))
    ctx.lineTo(...xy(hand[b]))
  }
  ctx.stroke()
  ctx.fillStyle = color
  for (const p of hand) {
    ctx.beginPath()
    ctx.arc(...xy(p), 0.028 * scale, 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawLetterCard(ctx: CanvasRenderingContext2D, letter: string, W: number, scale: number) {
  const size = 0.9 * scale
  const x = W - size - 16
  const y = 16
  ctx.fillStyle = '#fcd34d'
  ctx.beginPath()
  ctx.roundRect(x, y, size, size, 12)
  ctx.fill()
  ctx.fillStyle = '#020617'
  ctx.font = `bold ${size * 0.7}px system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(letter, x + size / 2, y + size / 2 + 2)
}
