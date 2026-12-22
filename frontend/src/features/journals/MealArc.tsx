import { useEffect, useRef } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { Check, ChevronLeft, ChevronRight, Coffee, Moon, MoveHorizontal, Sun, Sunrise, Sunset, Utensils } from 'lucide-react'
import { MEAL_SLOTS } from './api'
import type { MealOutcome, MealSlot } from './api'
import { createMealScene } from './mealScene'
import './meal-arc.css'

const icons = {
  BREAKFAST: Sunrise,
  AM_SNACK: Coffee,
  LUNCH: Sun,
  PM_SNACK: Utensils,
  DINNER: Sunset,
  EVENING_SNACK: Moon,
}

const captions = ['Sáng', 'Phụ sáng', 'Trưa', 'Phụ chiều', 'Tối', 'Phụ tối']
const fallbackX = [8, 26, 42, 58, 74, 92]
const fallbackY = [71, 47, 37, 37, 47, 71]
const lastIndex = MEAL_SLOTS.length - 1

function mealStatus(outcome?: MealOutcome) {
  if (outcome === 'SKIPPED') return 'Đã bỏ bữa'
  return outcome ? 'Đã ghi' : 'Chưa ghi'
}

export function MealArc({ selected, select, recorded }: {
  selected: MealSlot
  select: (slot: MealSlot) => void
  recorded: ReadonlyMap<MealSlot, MealOutcome>
}) {
  const selectedIndex = MEAL_SLOTS.findIndex(({ slot }) => slot === selected)
  const canvas = useRef<HTMLCanvasElement>(null)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const scene = useRef<ReturnType<typeof createMealScene>>(undefined)
  const gesture = useRef<{ pointer: number; x: number; y: number } | null>(null)

  useEffect(() => {
    const layer = canvas.current
    if (!layer) return
    scene.current = createMealScene(layer, 0, points => {
      for (const [i, { x, y }] of points.entries()) {
        const button = buttons.current[i]
        button?.style.setProperty('--stop-x', `${x}px`)
        button?.style.setProperty('--stop-y', `${y}px`)
      }
      layer.dataset.ready = 'true'
    })
    return () => {
      scene.current?.dispose()
      scene.current = undefined
      delete layer.dataset.ready
    }
  }, [])

  useEffect(() => { scene.current?.select(selectedIndex) }, [selectedIndex])

  function choose(index: number) {
    const slot = MEAL_SLOTS[index]?.slot
    if (slot) select(slot)
  }

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next
    switch (event.key) {
      case 'ArrowRight': next = Math.min(lastIndex, index + 1); break
      case 'ArrowLeft': next = Math.max(0, index - 1); break
      case 'Home': next = 0; break
      case 'End': next = lastIndex; break
      default: return
    }
    event.preventDefault()
    choose(next)
    buttons.current[next]?.focus()
  }

  function moveCamera(event: PointerEvent<HTMLDivElement>) {
    const drag = gesture.current
    if (!drag && (event.pointerType !== 'mouse' || (event.target instanceof Element && event.target.closest('button')))) return
    const bounds = canvas.current?.getBoundingClientRect()
    if (!bounds?.width || !bounds.height) return
    const x = drag ? (event.clientX - drag.x) / (bounds.width * .31) : (event.clientX - bounds.left) / bounds.width * 2 - 1
    const y = drag ? (event.clientY - drag.y) / (bounds.height * .36) : (event.clientY - bounds.top) / bounds.height * 2 - 1
    scene.current?.pointCamera(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)), !!drag)
  }

  function resetCamera(target: HTMLDivElement) {
    scene.current?.pointCamera()
    gesture.current = null
    delete target.dataset.dragging
  }

  return (
    <div className="day-orbit" role="group" aria-label="Các bữa theo thời gian trong ngày"
      onPointerMove={moveCamera} onPointerLeave={() => { if (!gesture.current) scene.current?.pointCamera() }}>
      <div className="day-orbit__scene"
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0 || (event.target instanceof Element && event.target.closest('button'))) return
          gesture.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY }
          event.currentTarget.setPointerCapture?.(event.pointerId)
          event.currentTarget.dataset.dragging = 'true'
        }}
        onPointerUp={event => {
          const drag = gesture.current
          if (!drag || drag.pointer !== event.pointerId) return
          const x = event.clientX - drag.x
          const y = event.clientY - drag.y
          if (Math.abs(x) > Math.max(48, Math.abs(y) * 1.25)) choose(Math.min(lastIndex, Math.max(0, selectedIndex - Math.sign(x))))
          resetCamera(event.currentTarget)
        }}
        onPointerCancel={event => resetCamera(event.currentTarget)}
        onLostPointerCapture={event => resetCamera(event.currentTarget)}>
        <svg className="day-orbit__fallback" viewBox="0 0 600 280" preserveAspectRatio="none" aria-hidden="true">
          <circle cx="459" cy="80" r="34" fill="#f4cf86" />
          <path d="M0 166 99 139 160 154 226 127 280 148 335 119 423 155 484 128 600 160V280H0Z" fill="#34594a" />
          <path d="M0 206 92 185 205 221 343 172 465 206 600 184V280H0Z" fill="#244639" />
          <path d="M48 199Q300 20 552 199" fill="none" stroke="#f7e8a5" strokeWidth="2" />
        </svg>
        <canvas ref={canvas} className="day-orbit__canvas" aria-hidden="true" />
        <div className="day-orbit__readout" aria-live="polite" aria-atomic="true">
          <span>{MEAL_SLOTS[selectedIndex]?.label}</span>
          <small>{mealStatus(recorded.get(selected))}</small>
        </div>
        <span className="day-orbit__gesture"><MoveHorizontal size={15} aria-hidden="true" /> Kéo để đổi bữa</span>
      </div>

      <div className="day-orbit__stops">
        {MEAL_SLOTS.map(({ slot, label }, index) => {
          const Icon = icons[slot]
          const outcome = recorded.get(slot)
          return (
            <button key={slot} ref={element => { buttons.current[index] = element }} type="button" className="day-orbit__stop"
              style={{ left: `var(--stop-x, ${fallbackX[index]}%)`, top: `var(--stop-y, ${fallbackY[index]}%)` }}
              aria-pressed={slot === selected} aria-controls="meal-arc-detail"
              aria-label={`${label} · ${mealStatus(outcome)}`} onClick={() => choose(index)}
              onKeyDown={event => moveFocus(event, index)}>
              <span className="day-orbit__dial" aria-hidden="true">
                <Icon size={18} strokeWidth={1.9} />
                {outcome && outcome !== 'SKIPPED' && <Check className="day-orbit__check" size={12} strokeWidth={3} />}
              </span>
              <span className="day-orbit__caption" aria-hidden="true">{captions[index]}</span>
            </button>
          )
        })}
      </div>

      <div className="day-orbit__step">
        <button type="button" disabled={selectedIndex === 0} aria-label="Bữa trước" onClick={() => choose(selectedIndex - 1)}><ChevronLeft size={20} aria-hidden="true" /></button>
        <button type="button" disabled={selectedIndex === lastIndex} aria-label="Bữa tiếp theo" onClick={() => choose(selectedIndex + 1)}><ChevronRight size={20} aria-hidden="true" /></button>
      </div>
    </div>
  )
}
