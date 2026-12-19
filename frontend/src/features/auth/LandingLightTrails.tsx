import { useEffect, useRef } from 'react'

function paintTrails(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  scroll: number,
  seconds: number,
) {
  const size = Math.min(width, height)
  const phase = scroll * Math.PI * 2
  const centerX = width * (0.68 + 0.13 * Math.sin(phase * 1.35))
  const ribbonWidth = size * (0.23 + 0.04 * Math.sin(phase))
  const strands = width < 640 ? 23 : 38
  const points = 68
  const gradient = context.createLinearGradient(width * 0.3, 0, width * 0.75, height)
  gradient.addColorStop(0, 'rgba(87, 176, 159, 0)')
  gradient.addColorStop(0.2, 'rgba(113, 222, 174, 0.62)')
  gradient.addColorStop(0.48, 'rgba(226, 250, 143, 0.94)')
  gradient.addColorStop(0.72, 'rgba(152, 224, 128, 0.7)')
  gradient.addColorStop(1, 'rgba(87, 176, 159, 0)')

  context.globalCompositeOperation = 'screen'
  context.globalAlpha = 1
  for (const anchor of [-0.42, 0.03, 0.52]) {
    const t = anchor + 0.08 * Math.sin(seconds * 0.65 + phase * 1.2 + anchor * 3)
    const bend = t * 3.15 + phase * 0.95 + seconds * 0.09
    const x = centerX + Math.sin(bend) * ribbonWidth * 1.6
    const y = height * 0.49 + t * height * 0.71 + Math.cos(bend) * size * 0.15
    const radius = size * 0.24
    const bloom = context.createRadialGradient(x, y, 0, x, y, radius)
    bloom.addColorStop(0, 'rgba(183, 235, 119, 0.25)')
    bloom.addColorStop(0.36, 'rgba(112, 202, 121, 0.105)')
    bloom.addColorStop(1, 'rgba(65, 168, 132, 0)')
    context.fillStyle = bloom
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }

  context.strokeStyle = gradient

  for (let strand = 0; strand < strands; strand += 1) {
    const spread = strand / (strands - 1) - 0.5
    const turn = spread * 4.1 + seconds * 0.16 - phase * 1.5
    const front = (1 + Math.cos(turn)) / 2
    context.beginPath()

    for (let point = 0; point <= points; point += 1) {
      const t = (point / points) * 2 - 1
      const bend = t * 3.15 + phase * 0.95 + seconds * 0.09
      const angle = turn + t * 4.2
      const spreadAtPoint = (0.18 + Math.pow(Math.abs(t - 0.08), 1.25)) * ribbonWidth
      const z = Math.sin(angle) * spreadAtPoint
      const perspective = size / (size - z)
      const x = centerX + (Math.sin(bend) * ribbonWidth * 1.6 + Math.cos(angle) * spreadAtPoint
        + spread * ribbonWidth * 0.68) * perspective
      const y = height * 0.49 + (t * height * 0.71 + Math.cos(bend) * size * 0.15
        + spread * size * 0.045) * perspective

      if (point === 0) context.moveTo(x, y)
      else context.lineTo(x, y)
    }

    if (strand % 4 === 0) {
      context.lineWidth = 24 + front * 12
      context.globalAlpha = 0.052
      context.stroke()
      context.lineWidth = 5 + front * 4
      context.globalAlpha = 0.13
      context.stroke()
    }

    context.lineWidth = 0.6 + front * 0.6
    context.globalAlpha = 0.22 + front * 0.42
    context.stroke()
  }
}

export function LandingLightTrails() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const page = canvas?.parentElement
    const context = canvas?.getContext('2d')
    if (!canvas || !page || !context) return

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let width = 0
    let height = 0
    let scale = 1
    let lastFrame = 0
    let scroll = 0
    let elapsed = 0

    function resize() {
      if (!canvas) return
      width = canvas.clientWidth
      height = canvas.clientHeight
      scale = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
    }

    function draw(now: number) {
      frame = requestAnimationFrame(draw)
      if (now - lastFrame < 28 || !context || !page || !width || !height) return
      elapsed += Math.min(now - lastFrame, 60) / 1000
      lastFrame = now

      const bounds = page.getBoundingClientRect()
      const visibleTop = Math.max(0, bounds.top)
      const visibleBottom = Math.min(height, bounds.bottom)
      context.setTransform(scale, 0, 0, scale, 0, 0)
      context.clearRect(0, 0, width, height)
      if (visibleBottom <= visibleTop) return

      const scrollTarget = Math.min(1, Math.max(0, -bounds.top / Math.max(1, bounds.height - height)))
      scroll += (scrollTarget - scroll) * 0.18
      context.save()
      context.beginPath()
      context.rect(0, visibleTop, width, visibleBottom - visibleTop)
      context.clip()
      paintTrails(context, width, height, scroll, elapsed)
      context.restore()
    }

    function syncPlayback() {
      cancelAnimationFrame(frame)
      if (motion.matches || document.hidden) return
      resize()
      lastFrame = performance.now()
      frame = requestAnimationFrame(draw)
    }

    syncPlayback()
    window.addEventListener('resize', resize)
    motion.addEventListener('change', syncPlayback)
    document.addEventListener('visibilitychange', syncPlayback)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      motion.removeEventListener('change', syncPlayback)
      document.removeEventListener('visibilitychange', syncPlayback)
    }
  }, [])

  return <canvas className="nc-light-trails" ref={canvasRef} aria-hidden="true" />
}
