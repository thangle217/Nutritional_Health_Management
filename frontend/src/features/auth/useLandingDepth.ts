import { useEffect, useRef } from 'react'

export function useLandingDepth() {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const page = root.current
    if (!page) return

    const scenes = Array.from(page.querySelectorAll<HTMLElement>('[data-depth-scene]'))
    const revealItems = Array.from(page.querySelectorAll<HTMLElement>('[data-scroll-reveal]'))
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let revealObserver: IntersectionObserver | undefined

    function draw() {
      frame = 0
      const viewport = window.innerHeight
      const scrollTop = Math.max(0, window.scrollY)
      const progress = scenes.map((scene) => {
        const { top, height } = scene.getBoundingClientRect()
        if (scene.dataset.depthScene === 'hero') {
          const distance = Math.max(1, Math.min(height, viewport) * 0.62)
          return { scene, value: Math.min(1, scrollTop / distance) }
        }
        return { scene, value: Math.max(-1, Math.min(1, (viewport - 2 * top - height) / (viewport + height))) }
      })

      progress.forEach(({ scene, value }) => {
        scene.style.setProperty('--nc-depth', value.toFixed(3))
      })
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw)
    }

    function stop() {
      cancelAnimationFrame(frame)
      frame = 0
      revealObserver?.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      scenes.forEach((scene) => scene.style.removeProperty('--nc-depth'))
      revealItems.forEach((item) => item.removeAttribute('data-reveal-state'))
    }

    function setup() {
      stop()
      if (motion.matches) return
      if ('IntersectionObserver' in window) {
        revealObserver = new IntersectionObserver((entries, observer) => {
          entries.forEach(({ isIntersecting, target }) => {
            if (!isIntersecting || !(target instanceof HTMLElement)) return
            target.dataset.revealState = 'shown'
            observer.unobserve(target)
          })
        }, { rootMargin: '0px 0px -4% 0px' })

        const fold = window.innerHeight * 0.96
        const pending = revealItems.filter((item) => item.getBoundingClientRect().top >= fold)
        pending.forEach((item) => {
          item.dataset.revealState = 'pending'
          revealObserver?.observe(item)
        })
      }

      window.addEventListener('scroll', schedule, { passive: true })
      window.addEventListener('resize', schedule)
      schedule()
    }

    setup()
    motion.addEventListener('change', setup)
    return () => {
      stop()
      motion.removeEventListener('change', setup)
    }
  }, [])

  return root
}
