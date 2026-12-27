import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Activity, ArrowRight, Check, ClipboardList, HeartHandshake, Play } from 'lucide-react'

const careSteps = [
  { icon: ClipboardList, title: 'Ghi bữa ăn', detail: 'Nhật ký trong ngày' },
  { icon: Activity, title: 'Tổng hợp', detail: 'Năng lượng và lượng nước' },
  { icon: HeartHandshake, title: 'Bác sĩ xem tiến độ', detail: 'Theo dõi cùng bệnh nhân' },
]

let introPlayed = false

export function LandingCountIn() {
  const ring = useRef<HTMLDivElement>(null)
  const number = useRef<HTMLSpanElement>(null)
  const progress = useRef<SVGCircleElement>(null)

  useEffect(() => {
    const element = ring.current
    const label = number.current
    const stroke = progress.current
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!element || !label || !stroke || introPlayed || motion.matches || !element.animate) return

    let raf = 0
    let flight: Animation | undefined
    const start = performance.now()
    const countDuration = 620

    const stop = () => {
      cancelAnimationFrame(raf)
      flight?.cancel()
      element.hidden = true
    }

    function count(now: number) {
      if (!element || !label || !stroke) return
      const countProgress = Math.min(1, (now - start) / countDuration)
      const percent = Math.round(countProgress * 100)
      label.textContent = String(percent).padStart(2, '0')
      stroke.style.strokeDashoffset = String(100 - percent)

      if (countProgress < 1) {
        raf = requestAnimationFrame(count)
        return
      }

      introPlayed = true
      const mark = document.querySelector('header .brand-icon')?.getBoundingClientRect()
      const from = element.getBoundingClientRect()
      const dx = mark ? mark.left + mark.width / 2 - from.left - from.width / 2 : 0
      const dy = mark ? mark.top + mark.height / 2 - from.top - from.height / 2 : 0
      flight = element.animate([
        { transform: 'scale(1) rotate(0deg)', opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) scale(.15) rotate(-95deg)`, opacity: 0 },
      ], { duration: 420, easing: 'cubic-bezier(.55, .05, .25, 1)', fill: 'forwards' })
      flight.onfinish = () => { element.hidden = true }
    }

    element.hidden = false
    raf = requestAnimationFrame(count)
    motion.addEventListener('change', stop)
    return () => {
      stop()
      motion.removeEventListener('change', stop)
    }
  }, [])

  return createPortal(
    <div className="nc-count-in" ref={ring} hidden aria-hidden="true">
      <svg viewBox="0 0 88 88">
        <circle cx="44" cy="44" r="39" />
        <circle cx="44" cy="44" r="39" pathLength="100" ref={progress} />
      </svg>
      <span ref={number}>00</span>
    </div>,
    document.body,
  )
}

export function LandingCareFlow() {
  const card = useRef<HTMLDivElement>(null)
  const [completed, setCompleted] = useState(0)
  const [phase, setPhase] = useState<'idle' | 'playing' | 'complete'>('idle')

  useEffect(() => {
    if (phase !== 'idle') return
    const element = card.current
    if (!element) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const start = () => setPhase('playing')
    if (motion.matches || !('IntersectionObserver' in window)) {
      const timeout = window.setTimeout(start, 0)
      return () => window.clearTimeout(timeout)
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting || entry.intersectionRatio < .3) return
      observer.disconnect()
      start()
    }, { threshold: .3 })
    observer.observe(element)
    return () => observer.disconnect()
  }, [phase])

  useEffect(() => {
    if (phase !== 'playing') return
    const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650
    const timeout = window.setTimeout(() => {
      const next = delay === 0 ? careSteps.length : completed + 1
      setCompleted(next)
      if (next === careSteps.length) setPhase('complete')
    }, delay)
    return () => window.clearTimeout(timeout)
  }, [completed, phase])

  return (
    <div className="nc-care-flow" ref={card}>
      <div className="nc-care-flow__heading">
        <h2>Từ nhật ký đến bác sĩ</h2>
        <span>Minh họa</span>
      </div>
      <ol>
        {careSteps.map(({ icon: Icon, title, detail }, index) => (
          <li key={title} className={index < completed ? 'is-complete' : undefined}>
            <span className="nc-care-flow__icon"><Icon size={17} aria-hidden="true" /></span>
            <div><strong>{title}</strong><small>{detail}</small></div>
            {index < completed ? <Check size={17} aria-label="Hoàn tất" /> : <ArrowRight size={15} aria-hidden="true" />}
          </li>
        ))}
      </ol>
      <button
        type="button"
        disabled={phase === 'playing'}
        onClick={() => { setCompleted(0); setPhase('playing') }}
      >
        <Play size={13} aria-hidden="true" />
        {phase === 'playing' ? 'Đang minh họa…' : phase === 'idle' ? 'Chạy minh họa' : 'Chạy lại minh họa'}
      </button>
    </div>
  )
}
