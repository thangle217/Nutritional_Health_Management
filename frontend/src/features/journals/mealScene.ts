type Point = { x: number; y: number; z: number }
type ScreenPoint = { x: number; y: number; depth: number }
type View = { yaw: number; pitch: number; stop: number }
type Face = { vertices: [number, number, number]; color: string }

const phases = [
  { sky: [91, 116, 83], light: [252, 193, 107] },
  { sky: [85, 129, 88], light: [255, 219, 140] },
  { sky: [69, 125, 96], light: [255, 234, 169] },
  { sky: [62, 111, 97], light: [254, 210, 132] },
  { sky: [95, 99, 103], light: [255, 164, 110] },
  { sky: [41, 72, 99], light: [188, 220, 249] },
] as const
const stops = phases.length

const point = (x: number, y: number, z: number): Point => ({ x, y, z })
const ease = (value: number, target: number, step: number) => value + (target - value) * step
const mix = (a: readonly [number, number, number], b: readonly [number, number, number], amount: number) =>
  ([0, 1, 2] as const).map(i => Math.round(ease(a[i], b[i], amount))).join(' ')
const noise = (x: number, z: number) => Math.sin(x * 1.06 + z * .69) * .52 + Math.cos(x * 1.39 - z * .92) * .48
const height = (x: number, z: number) => -1.38 + noise(x, z) * .32 + Math.max(0, -z - 1.9) * (.13 + noise(x / 2, z) * .18)
const arc = (t: number): Point => point((t - .5) * 9.9, .06 + .28 * Math.sin(Math.PI * t), .85 - 3.52 * Math.sin(Math.PI * t))

const vertices: Point[] = []
const faces: Face[] = []
const columns = 21
for (let row = 0; row < 12; row++) {
  const z = row * .82 - 5.1
  for (let column = 0; column < columns; column++) {
    const x = (column - 10) * .86
    vertices.push(point(x, height(x, z), z))
    if (row === 0 || column === 0) continue

    const br = row * columns + column
    const bl = br - 1
    const tr = br - columns
    const tl = tr - 1
    const fold = noise(x + .49, z + .51)
    const green = 51 + fold * 18 + Math.max(0, -z) * 5
    const foreground = Math.max(0, z + 1) * 3
    const swatch = (offset: number) => `rgb(${green * .40 + offset - foreground * .25} ${green + offset - foreground} ${green * .72 + offset - foreground * .55})`

    faces.push({ vertices: [tl, tr, bl], color: swatch(2) }, { vertices: [tr, br, bl], color: swatch(-3) })
  }
}

const trees = [
  [-6.3, -2.6, .94], [-5.9, -1.9, .61], [-5.78, -2.9, .77], [-5.42, -2.55, .45],
  [-4.65, -4.5, .55], [-4.3, -4.2, .39], [3.53, -4.1, .61], [3.95, -4.36, .46],
  [5.2, -1.45, .61], [5.63, -1.9, .94], [6.19, -1.61, .70], [5.85, -.86, .65],
  [-5.74, 2.05, .75], [-4.99, 2.18, .53], [4.52, 2.16, .67], [5.18, 2.51, .88],
] as const

function drawScene(ctx: CanvasRenderingContext2D, width: number, size: number, view: View, placeStops: (points: ScreenPoint[]) => void) {
  const sky = phases[Math.floor(view.stop)] ?? phases[0]
  const next = phases[Math.ceil(view.stop)] ?? sky
  const blend = view.stop % 1
  const light = mix(sky.light, next.light, blend)
  const skyColor = mix(sky.sky, next.sky, blend)
  const sinYaw = Math.sin(view.yaw), cosYaw = Math.cos(view.yaw)
  const sinPitch = Math.sin(view.pitch), cosPitch = Math.cos(view.pitch)
  const project = ({ x, y, z }: Point): ScreenPoint => {
    const horizontal = x * cosYaw + z * sinYaw
    const normal = z * cosYaw - x * sinYaw
    const depth = normal * cosPitch + y * sinPitch
    const scale = 14 / (14 - depth)
    return { x: width * (.5 + horizontal * scale / 12.5), y: size * (.62 - (y * cosPitch - normal * sinPitch) * scale / 4.65), depth }
  }

  const path = (points: ScreenPoint[]) => {
    ctx.beginPath()
    points.forEach(({ x, y }, i) => {
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
  }
  const fill = (points: ScreenPoint[], color: string) => {
    path(points)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
  }

  const skyGradient = ctx.createLinearGradient(0, 0, 0, size)
  skyGradient.addColorStop(0, '#101f1c')
  skyGradient.addColorStop(.57, `rgb(${skyColor})`)
  skyGradient.addColorStop(1, '#152e29')
  ctx.fillStyle = skyGradient
  ctx.fillRect(0, 0, width, size)

  const sun = project(point(-1.85 + view.stop * 1.47, .40 + Math.sin(view.stop * Math.PI / 5) * .49, -3.1))
  const radius = Math.min(width * .105, size * .128)
  const halo = ctx.createRadialGradient(sun.x, sun.y, radius * .26, sun.x, sun.y, radius * 3.45)
  halo.addColorStop(0, `rgb(${light} / .47)`)
  halo.addColorStop(1, `rgb(${light} / 0)`)
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, width, size)
  const starOpacity = Math.max(0, view.stop - 3) * .36
  for (let i = 0; i < 10; i++) {
    const star = project(point(-4.3 + i * .79, .53 + Math.cos(i * 4.4) * .6, -4.8))
    ctx.beginPath()
    ctx.arc(star.x, star.y, i % 3 === 0 ? 1.6 : .9, 0, Math.PI * 2)
    ctx.fillStyle = `rgb(240 249 236 / ${starOpacity})`
    ctx.fill()
  }
  const sunColor = ctx.createLinearGradient(sun.x, sun.y - radius, sun.x, sun.y + radius)
  sunColor.addColorStop(0, '#fff4c4')
  sunColor.addColorStop(1, `rgb(${light})`)
  ctx.beginPath()
  ctx.arc(sun.x, sun.y, radius, 0, Math.PI * 2)
  ctx.fillStyle = sunColor
  ctx.fill()

  const ridge = (depth: number, raised: number, color: string) => {
    const range = Array.from({ length: 29 }, (_, i) => {
      const x = i - 14
      return project(point(x, raised + noise(x * .7, depth) * .50 + Math.cos(x * .30) * -.35, depth))
    })
    fill([...range, { x: width, y: size, depth: 0 }, { x: 0, y: size, depth: 0 }], color)
  }
  ridge(-6.1, -1.38, '#4a695a')
  ridge(-5.7, -1.57, '#2d4a40')

  const projected = vertices.map(project)
  const layers = faces.map(face => {
    const points = face.vertices.map(vertex => projected[vertex]!)
    return { points, depth: points.reduce((sum, point) => sum + point.depth / 3, 0), color: face.color }
  }).sort((a, b) => a.depth - b.depth)
  ctx.lineWidth = .8
  for (const face of layers) {
    fill(face.points, face.color)
    ctx.strokeStyle = face.color
    ctx.stroke()
  }

  for (const [x, z, tall] of trees) {
    const y = height(x, z)
    const base = project(point(x, y, z))
    const tip = project(point(x, y + tall, z))
    const left = project(point(x - tall * .28, y + .05, z))
    const right = project(point(x + tall * .27, y + .05, z))
    fill([left, tip, base], '#426e50')
    fill([base, tip, right], '#193e32')
  }

  const rail = Array.from({ length: 81 }, (_, i) => project(arc(i / 80)))
  const railShadow = Array.from({ length: 81 }, (_, i) => {
    const { x, z } = arc(i / 80)
    return project(point(x, height(x, z) + .07, z))
  })
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  path(railShadow)
  ctx.strokeStyle = '#112b23'
  ctx.lineWidth = 3
  ctx.stroke()

  const anchors = Array.from({ length: stops }, (_, i) => {
    const p = arc(i / (stops - 1))
    const base = project(point(p.x, height(p.x, p.z), p.z))
    const top = project(p)
    path([base, top])
    ctx.strokeStyle = '#a9b888'
    ctx.lineWidth = 1
    ctx.stroke()
    return top
  })

  const luminosity = ctx.createLinearGradient(rail[0]!.x, 0, rail.at(-1)!.x, 0)
  luminosity.addColorStop(0, '#f5b365')
  luminosity.addColorStop(.48, '#f7e8a5')
  luminosity.addColorStop(1, '#b0d9e4')
  path(rail)
  ctx.strokeStyle = '#142c27'
  ctx.lineWidth = 6
  ctx.stroke()
  ctx.strokeStyle = luminosity
  ctx.lineWidth = 2.3
  ctx.stroke()

  const chosen = project(arc(view.stop / (stops - 1)))
  const glow = ctx.createRadialGradient(chosen.x, chosen.y, 2, chosen.x, chosen.y, 38)
  glow.addColorStop(0, `rgb(${light} / .63)`)
  glow.addColorStop(1, `rgb(${light} / 0)`)
  ctx.fillStyle = glow
  ctx.fillRect(chosen.x - 38, chosen.y - 38, 76, 76)
  for (const anchor of anchors) {
    ctx.beginPath()
    ctx.arc(anchor.x, anchor.y, 3, 0, Math.PI * 2)
    ctx.fillStyle = '#fff0bf'
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(chosen.x, chosen.y, 5.2, 0, Math.PI * 2)
  ctx.fillStyle = '#fff2b9'
  ctx.fill()

  placeStops(anchors)
}

export function createMealScene(canvas: HTMLCanvasElement, activeIndex: number, placeStops: (points: ScreenPoint[]) => void) {
  if (typeof CanvasRenderingContext2D === 'undefined' || typeof ResizeObserver === 'undefined') return
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) return

  const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  const view = { yaw: 0, pitch: .66, stop: activeIndex }
  const target = { ...view }
  let frame: number | null = null
  let width = 0
  let height = 0

  function paint() {
    frame = null
    const reduced = mediaQuery.matches
    const smoothing = reduced ? 1 : .16
    const still = Math.abs(view.yaw - target.yaw) + Math.abs(view.pitch - target.pitch) + Math.abs(view.stop - target.stop) < .004
    view.yaw = ease(view.yaw, target.yaw, still ? 1 : smoothing)
    view.pitch = ease(view.pitch, target.pitch, still ? 1 : smoothing)
    view.stop = ease(view.stop, target.stop, still ? 1 : smoothing)
    if (width && height && ctx) drawScene(ctx, width, height, view, placeStops)
    if (!still && !reduced) queue()
  }

  function queue() {
    frame ??= window.requestAnimationFrame(paint)
  }

  function pointCamera(x = 0, y = 0, dragging = false) {
    if (mediaQuery.matches) {
      target.yaw = 0
      target.pitch = .66
    } else {
      target.yaw = x * (dragging ? .24 : .10)
      target.pitch = .66 - y * (dragging ? .11 : .06)
    }
    queue()
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect()
    width = bounds.width
    height = bounds.height
    if (!width || !height) return
    const dpi = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.ceil(width * dpi)
    canvas.height = Math.ceil(height * dpi)
    ctx?.setTransform(dpi, 0, 0, dpi, 0, 0)
    queue()
  }

  const observer = new ResizeObserver(resize)
  const preferenceChanged = () => pointCamera()
  observer.observe(canvas)
  mediaQuery.addEventListener('change', preferenceChanged)
  resize()
  return {
    pointCamera,
    select(index: number) {
      target.stop = index
      queue()
    },
    dispose() {
      observer.disconnect()
      mediaQuery.removeEventListener('change', preferenceChanged)
      if (frame !== null) window.cancelAnimationFrame(frame)
    },
  }
}
