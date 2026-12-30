import type { CSSProperties } from 'react'
import { Coffee, Moon, Sun, Sunrise, Sunset, Utensils } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { MEAL_SLOTS } from './api'
import type { MealSlot } from './api'

const stops = {
  BREAKFAST: { icon: Sunrise, caption: 'Sáng', x: 9, y: 69 },
  AM_SNACK: { icon: Coffee, caption: 'Phụ sáng', x: 25.4, y: 40 },
  LUNCH: { icon: Sun, caption: 'Trưa', x: 41.8, y: 28 },
  PM_SNACK: { icon: Utensils, caption: 'Phụ chiều', x: 58.2, y: 28 },
  DINNER: { icon: Sunset, caption: 'Tối', x: 74.6, y: 40 },
  EVENING_SNACK: { icon: Moon, caption: 'Phụ tối', x: 91, y: 69 },
} satisfies Record<MealSlot, { icon: LucideIcon; caption: string; x: number; y: number }>

export function MealArc({ selected, select, recorded, draftSlots }: {
  selected: MealSlot
  select: (slot: MealSlot) => void
  recorded: ReadonlySet<MealSlot>
  draftSlots?: ReadonlySet<MealSlot>
}) {
  return (
    <div className="meal-arc" role="group" aria-label="Các bữa theo thời gian trong ngày">
      <svg viewBox="0 0 400 160" preserveAspectRatio="none" fill="none" aria-hidden="true" focusable="false">
        <path className="meal-arc__land" d="M0 133 32 115Q90 147 136 121T224 126T304 124T400 117V160H0Z" />
        <circle cx="92" cy="79" r="24" fill="#ffe299" opacity=".75" />
        <path d="M277 90h30m-21-10h25m9 17h23" stroke="#f6e5a7" strokeOpacity=".6" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M343 26v9m-4-4h8m16 12v6m-3-3h6m-58-31v7m-4-4h8" stroke="#fff4cf" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M36 110C81 49 121 45 167 45H233C279 45 319 49 364 110" stroke="#fff2bd" strokeOpacity=".88" strokeWidth="2.4" strokeDasharray="1 5" strokeLinecap="round" />
      </svg>
      {MEAL_SLOTS.map(({ slot, label }) => {
        const { icon: Icon, caption, x, y } = stops[slot]
        const saved = recorded.has(slot)
        const hasDraft = Boolean(draftSlots?.has(slot))
        const stateLabel = saved ? (hasDraft ? 'Đã sửa nháp' : 'Đã ghi') : (hasDraft ? 'Đang soạn' : 'Chưa ghi')
        return (
          <button key={slot} type="button" className="meal-arc__stop"
            style={{ '--meal-x': `${x}%`, '--meal-y': `${y}%` } as CSSProperties}
            aria-pressed={slot === selected} aria-controls="meal-arc-detail"
            aria-label={`${label} · ${stateLabel}`} onClick={() => select(slot)}>
            <span className="meal-arc__dial" data-recorded={(saved || hasDraft) || undefined}>
              <Icon size={19} aria-hidden="true" />
            </span>
            <span aria-hidden="true" className="meal-arc__caption">{caption}</span>
          </button>
        )
      })}
    </div>
  )
}
