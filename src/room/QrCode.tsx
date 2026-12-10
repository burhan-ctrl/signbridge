import { useMemo } from 'react'
import { encodeQr } from './qr'

/** A QR code as crisp SVG, dark on white with the standard quiet zone. */
export function QrCode({ text, size = 176, label }: { text: string; size?: number; label: string }) {
  const modules = useMemo(() => encodeQr(text), [text])
  if (!modules) return null
  const n = modules.length
  let path = ''
  modules.forEach((row, y) => row.forEach((dark, x) => dark && (path += `M${x + 4} ${y + 4}h1v1h-1z`)))
  return (
    <svg role="img" aria-label={label} width={size} height={size} viewBox={`0 0 ${n + 8} ${n + 8}`} shapeRendering="crispEdges" className="rounded-lg">
      <rect width="100%" height="100%" fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  )
}
