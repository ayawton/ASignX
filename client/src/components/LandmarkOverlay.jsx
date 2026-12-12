import { useEffect, useRef } from 'react'

export const HAND_CONNECTIONS = [
 [0, 1], [1, 2], [2, 3], [3, 4],
 [0, 5], [5, 6], [6, 7], [7, 8],
 [0, 9], [9, 10], [10, 11], [11, 12],
 [0, 13], [13, 14], [14, 15], [15, 16],
 [0, 17], [17, 18], [18, 19], [19, 20],
 [5, 9], [9, 13], [13, 17],
]

export function projectCoverPoint(x, y, videoWidth, videoHeight, canvasWidth, canvasHeight) {
 if (!(videoWidth > 0 && videoHeight > 0 && canvasWidth > 0 && canvasHeight > 0)) {
  return [x * canvasWidth, y * canvasHeight]
 }
 const scale = Math.max(canvasWidth / videoWidth, canvasHeight / videoHeight)
 const drawnWidth = videoWidth * scale
 const drawnHeight = videoHeight * scale
 return [
  (canvasWidth - drawnWidth) / 2 + x * drawnWidth,
  (canvasHeight - drawnHeight) / 2 + y * drawnHeight,
 ]
}

export default function LandmarkOverlay({ video, landmarkFrame }) {
 const canvasRef = useRef(null)
 useEffect(() => {
  const canvas = canvasRef.current
  if (!canvas) return
  let animation
  function draw() {
  animation = requestAnimationFrame(draw)
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  if (!width || !height) return
  const dpr = window.devicePixelRatio || 1
  const targetWidth = Math.round(width * dpr)
  const targetHeight = Math.round(height * dpr)
  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
   canvas.width = targetWidth
   canvas.height = targetHeight
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)
  const frame = landmarkFrame?.current
  const landmarks = frame && performance.now() - frame.at <= 250 ? frame.landmarks : []
  if (!landmarks.length) return
  const videoWidth = video?.videoWidth || 0
  const videoHeight = video?.videoHeight || 0
  for (const hand of landmarks) {
   const projected = hand.points.map(([x, y]) => projectCoverPoint(x, y, videoWidth, videoHeight, width, height))
   const stroke = hand.handedness === 'Left' ? '#ffe66d' : '#5b8cff'
   ctx.lineWidth = 2.2
   ctx.lineCap = 'round'
   ctx.strokeStyle = stroke
   ctx.beginPath()
   for (const [start, end] of HAND_CONNECTIONS) {
    const a = projected[start]
    const b = projected[end]
    if (!a || !b) continue
    ctx.moveTo(a[0], a[1])
    ctx.lineTo(b[0], b[1])
   }
   ctx.stroke()
   for (const [px, py] of projected) {
    ctx.beginPath()
    ctx.arc(px, py, 3.5, 0, Math.PI * 2)
    ctx.fillStyle = '#ffffff'
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = stroke
    ctx.stroke()
   }
  }
  }
  draw()
  return () => cancelAnimationFrame(animation)
 }, [video, landmarkFrame])
 return <canvas ref={canvasRef} className="studio-camera-landmarks" aria-hidden="true" />
}
