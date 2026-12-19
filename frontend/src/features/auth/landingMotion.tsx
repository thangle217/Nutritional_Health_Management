import { useEffect, useRef } from 'react'

const scrambleCharacters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
const scrambleDuration = 680
const segmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('vi', { granularity: 'grapheme' })
  : undefined

export function ScrambleText({ children, className }: { children: string; className?: string }) {
  const root = useRef<HTMLSpanElement>(null)
  const overlay = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const element = root.current
    const display = overlay.current
    if (!element || !display || !('IntersectionObserver' in window)) return

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const graphemes = segmenter ? Array.from(segmenter.segment(children), ({ segment }) => segment) : Array.from(children.normalize('NFC'))
    let frame = 0
    let observer: IntersectionObserver | undefined
    let played = false

    function clearScramble() {
      cancelAnimationFrame(frame)
      element?.removeAttribute('data-scrambling')
      if (display) display.textContent = ''
    }

    function stop() {
      observer?.disconnect()
      clearScramble()
      played = false
    }

    function setup() {
      stop()
      if (motion.matches || !element || !display) return
      observer = new IntersectionObserver(([entry]) => {
        if (!entry?.isIntersecting) {
          clearScramble()
          played = false
          return
        }
        if (played || entry.intersectionRatio < 0.25) return
        played = true
        element.dataset.scrambling = 'true'
        const start = performance.now()
        let lastUpdate = -50

        function animate(now: number) {
          const elapsed = now - start
          if (elapsed >= scrambleDuration) {
            clearScramble()
            return
          }
          if (elapsed - lastUpdate >= 42 && display) {
            const settled = (elapsed / scrambleDuration) * graphemes.length
            display.textContent = graphemes.map((character, index) => {
              if (index < settled || !/[\p{L}\p{N}]/u.test(character)) return character
              return scrambleCharacters[Math.floor(Math.random() * scrambleCharacters.length)]
            }).join('')
            lastUpdate = elapsed
          }
          frame = requestAnimationFrame(animate)
        }

        animate(start)
      }, { threshold: [0, 0.25] })
      observer.observe(element)
    }

    setup()
    motion.addEventListener('change', setup)
    return () => {
      stop()
      motion.removeEventListener('change', setup)
    }
  }, [children])

  return (
    <span className={`nc-scramble ${className ?? ''}`} ref={root}>
      <span className="nc-scramble__text">{children}</span>
      <span className="nc-scramble__overlay" aria-hidden="true" ref={overlay} />
    </span>
  )
}
