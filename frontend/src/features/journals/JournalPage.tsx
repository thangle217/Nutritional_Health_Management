import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  History,
  Plus,
  Search,
  Trash2,
  Utensils,
  X,
} from 'lucide-react'
import { Link } from 'react-router'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { CatalogPhoto } from '@/components/shared/CatalogPhoto'
import { foodPhoto } from '@/components/shared/catalogPhotos'
import { EnergyCounter } from '@/components/shared/HealthIllustration'
import { InteractiveWaterGlass } from '@/components/shared/WaterGlass'
import { StatusBadge } from '@/components/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { apiClient, ApiError } from '@/services/apiClient'
import { formatDateDMY } from '@/utils/format'
import {
  calculateFoodNutrition,
  formatUnitLabel,
  getAllowedFoodUnits,
  type CalculableFood,
} from '@/utils/nutritionCalc'
import { normalizeVietnamese } from '@/utils/vietnamese'
import { journalApi, MEAL_SLOTS, todayVietnamIso } from './api'
import type {
  DailyJournalResponse,
  JournalHistoryDayView,
  JournalItemInput,
  MealInput,
  MealOutcome,
  MealSlot,
} from './api'
import { MealArc } from './MealArc'

interface PrescribedItem {
  slot: MealSlot
  foodVersionId: string
  foodName: string
  quantity: number
  unit: string
  warningCode?: string | null
  patientInstruction?: string | null
  kcal?: number | null
}

interface PrescribedDay {
  planDate: string
  dayId?: string
  targetKcal?: number | null
  items?: PrescribedItem[]
}

interface FoodDraft {
  key: string
  foodName: string
  quantity: string
  unit: string
  kcal: string
  original?: JournalItemInput
}

interface MealDraft {
  enabled: boolean
  outcome: MealOutcome
  items: FoodDraft[]
}

interface JournalDraft {
  meals: Record<MealSlot, MealDraft>
  water: number[]
  revisionReason: string
}

const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })
const percentNumber = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })
const field = 'min-h-11 w-full min-w-0 rounded-lg border border-input bg-cream px-2.5 py-2 text-sm text-ink transition-colors focus:border-pine focus:bg-paper'

const OUTCOME_LABELS: Record<MealOutcome, string> = {
  AS_PLANNED: 'Đúng thực đơn',
  DIFFERENT: 'Ăn khác thực đơn',
  SKIPPED: 'Bỏ bữa',
}

const WATER_PRESETS = [100, 200, 250, 350, 500] as const

function slotLabelOf(slot: MealSlot): string {
  return MEAL_SLOTS.find(m => m.slot === slot)?.label ?? slot
}

function shiftDaysIso(baseIso: string, deltaDays: number): string {
  const d = new Date(`${baseIso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + deltaDays)
  return d.toISOString().slice(0, 10)
}

function toDraft(data: DailyJournalResponse): JournalDraft {
  const meals = {} as Record<MealSlot, MealDraft>
  for (const { slot } of MEAL_SLOTS) {
    const meal = data.meals.find(entry => entry.slot === slot)
    meals[slot] = {
      enabled: !!meal,
      outcome: meal?.outcome ?? 'AS_PLANNED',
      items: (meal?.items ?? []).map(item => ({
        key: item.id,
        foodName: item.foodName,
        quantity: String(item.quantity),
        unit: item.unit,
        kcal: item.kcal == null ? '' : String(item.kcal),
        original: item,
      })),
    }
  }
  return { meals, water: data.waterEntries.map(entry => entry.quantityMl), revisionReason: '' }
}

function foodInput(item: FoodDraft, slotLabel?: string, rowIdx?: number): JournalItemInput {
  const foodName = item.foodName.trim()
  const quantity = Number(item.quantity)
  const unit = item.unit.trim()
  const kcal = item.kcal.trim() ? Number(item.kcal) : null
  if (!foodName || !unit || !Number.isFinite(quantity) || quantity <= 0 || (kcal != null && (!Number.isFinite(kcal) || kcal < 0))) {
    const loc = slotLabel ? ` (${slotLabel}${rowIdx != null ? `, dòng ${rowIdx + 1}` : ''})` : ''
    throw new Error(`Nhập tên món, đơn vị và số lượng lớn hơn 0. Năng lượng không được âm${loc}.`)
  }
  const original = item.original
  if (original?.foodVersionId) return { foodVersionId: original.foodVersionId, foodName, quantity, unit, kcal }
  const sameMeal = original && foodName === original.foodName && quantity === original.quantity && unit === original.unit
  return {
    foodName, quantity, unit, kcal,
    proteinG: sameMeal ? original.proteinG : null,
    carbG: sameMeal ? original.carbG : null,
    fatG: sameMeal ? original.fatG : null,
    sodiumMg: sameMeal ? original.sodiumMg : null,
  }
}

function sumMealKcal(meal: MealDraft): number {
  if (!meal.enabled || meal.outcome === 'SKIPPED') return 0
  return Math.round(
    meal.items.reduce((sum, it) => {
      const val = Number(it.kcal)
      return sum + (it.kcal.trim() !== '' && Number.isFinite(val) && val >= 0 ? val : 0)
    }, 0) * 10,
  ) / 10
}

function MealEditor({ slot, label, meal, editable, catalogFoods, catalogById, onChange }: {
  slot: MealSlot
  label: string
  meal: MealDraft
  editable: boolean
  catalogFoods: CalculableFood[]
  catalogById: Map<string, CalculableFood>
  onChange: (meal: MealDraft) => void
}) {
  const [quickQuery, setQuickQuery] = useState('')
  const normalizedQuick = normalizeVietnamese(quickQuery)
  const matchingFoods = normalizedQuick
    ? catalogFoods.filter(f => normalizeVietnamese(f.name).includes(normalizedQuick)).slice(0, 8)
    : []

  function addCatalogFood(food: CalculableFood) {
    const qty = Number(food.baseQuantity) || 100
    const unit = food.baseUnit
    const calc = calculateFoodNutrition(food, qty, unit)
    const kcal = calc.kcal ?? (Number(food.kcal) || 0)
    onChange({
      enabled: true,
      outcome: meal.enabled && meal.outcome !== 'SKIPPED' ? meal.outcome : 'DIFFERENT',
      items: [
        ...meal.items,
        {
          key: crypto.randomUUID(),
          foodName: food.name,
          quantity: String(qty),
          unit,
          kcal: String(kcal),
          original: {
            foodVersionId: food.id,
            foodName: food.name,
            quantity: qty,
            unit,
            kcal,
            proteinG: calc.proteinG,
            carbG: calc.carbG,
            fatG: calc.fatG,
            sodiumMg: calc.sodiumMg,
          },
        },
      ],
    })
    setQuickQuery('')
  }

  function addManualFood() {
    onChange({
      enabled: true,
      outcome: meal.enabled && meal.outcome !== 'SKIPPED' ? meal.outcome : 'DIFFERENT',
      items: [...meal.items, { key: crypto.randomUUID(), foodName: '', quantity: '1', unit: 'phần', kcal: '' }],
    })
  }

  function updateCatalogAwareItem(item: FoodDraft, property: 'foodName' | 'quantity' | 'unit' | 'kcal', value: string) {
    const nextItem: FoodDraft = { ...item, [property]: value }
    const versionId = item.original?.foodVersionId
    const catalogFood = versionId ? catalogById.get(versionId) : undefined
    if (catalogFood && (property === 'quantity' || property === 'unit')) {
      const qtyNum = Number(nextItem.quantity)
      if (Number.isFinite(qtyNum) && qtyNum > 0) {
        const calc = calculateFoodNutrition(catalogFood, qtyNum, nextItem.unit)
        nextItem.kcal = calc.kcal == null ? '' : String(calc.kcal)
      } else {
        nextItem.kcal = ''
      }
    }
    onChange({
      ...meal,
      items: meal.items.map(entry => (entry.key === item.key ? nextItem : entry)),
    })
  }

  const mealKcal = sumMealKcal(meal)

  return (
    <section aria-labelledby={`meal-${slot}`} className="grid gap-3 px-3 py-4 sm:px-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="mr-auto flex flex-wrap items-center gap-2">
          <h3 className="font-bold text-ink" id={`meal-${slot}`}>{label}</h3>
          {meal.enabled && meal.outcome !== 'SKIPPED' && meal.items.length > 0 && (
            <span className="rounded-full bg-mint-soft px-2.5 py-0.5 text-xs font-bold text-pine tabular-nums">
              {number.format(mealKcal)} kcal
            </span>
          )}
        </div>
        {editable ? (
          <select
            aria-label={`Trạng thái ${label}`}
            value={meal.enabled ? meal.outcome : ''}
            onChange={(event) => {
              const val = event.target.value as MealOutcome | ''
              onChange({
                ...meal,
                enabled: !!val,
                outcome: val || 'AS_PLANNED',
                items: val === '' ? [] : meal.items,
              })
            }}
            className="min-h-11 max-w-full rounded-lg border border-input bg-cream px-2.5 text-sm font-semibold text-ink"
          >
            <option value="">Chưa ghi</option>
            <option value="AS_PLANNED">Đúng thực đơn</option>
            <option value="DIFFERENT">Ăn khác thực đơn</option>
            <option value="SKIPPED">Bỏ bữa</option>
          </select>
        ) : (
          <span className="text-sm text-quiet">
            {!meal.enabled ? 'Chưa ghi' : OUTCOME_LABELS[meal.outcome]}
          </span>
        )}
      </div>

      {meal.outcome === 'SKIPPED' && meal.enabled && (
        <p className="rounded-lg bg-cream-soft px-3 py-2 text-sm text-quiet">
          Bạn đã đánh dấu <strong>bỏ bữa</strong> cho {label}.
        </p>
      )}

      {meal.enabled && meal.outcome !== 'SKIPPED' && meal.items.map((item, index) => {
        const versionId = item.original?.foodVersionId
        const isCatalog = Boolean(versionId)
        const catalogFood = versionId ? catalogById.get(versionId) : undefined
        const unitOptions = catalogFood ? getAllowedFoodUnits(catalogFood) : []
        const selectedUnitValue = unitOptions.find(u => u.value.toLowerCase() === item.unit.trim().toLowerCase())?.value ?? item.unit
        if (!editable) {
          return (
            <p key={item.key} className="text-sm">
              <strong>{item.foodName}</strong>{' '}
              <span className="text-quiet">
                · {number.format(Number(item.quantity))} {formatUnitLabel(item.unit)}
                {item.kcal ? ` · ${number.format(Number(item.kcal))} kcal` : ''}
              </span>
            </p>
          )
        }
        const invalidRow = !item.foodName.trim() || !item.unit.trim() || !Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0 || (item.kcal.trim() !== '' && (!Number.isFinite(Number(item.kcal)) || Number(item.kcal) < 0))
        return (
          <div key={item.key} className={`rounded-lg p-3 ${invalidRow ? 'border border-destructive/60 bg-red-50/60' : 'bg-cream-soft'}`}>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
              <label className="col-span-2 min-w-0 text-sm font-medium">
                Tên món
                <input
                  className={field}
                  aria-label={`Tên món ${index + 1}, ${label}`}
                  value={item.foodName}
                  readOnly={isCatalog}
                  onChange={event => updateCatalogAwareItem(item, 'foodName', event.target.value)}
                />
              </label>
              <label className="min-w-0 text-sm font-medium">
                Số lượng
                <input
                  className={field}
                  aria-label={`Số lượng món ${index + 1}, ${label}`}
                  type="number"
                  min="0.001"
                  step="any"
                  value={item.quantity}
                  onChange={event => updateCatalogAwareItem(item, 'quantity', event.target.value)}
                />
              </label>
              <label className="min-w-0 text-sm font-medium">
                Đơn vị
                {isCatalog && unitOptions.length > 0 ? (
                  <select
                    className={field}
                    aria-label={`Đơn vị món ${index + 1}, ${label}`}
                    value={selectedUnitValue}
                    onChange={event => updateCatalogAwareItem(item, 'unit', event.target.value)}
                  >
                    {unitOptions.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    className={field}
                    aria-label={`Đơn vị món ${index + 1}, ${label}`}
                    value={item.unit}
                    readOnly={isCatalog}
                    onChange={event => updateCatalogAwareItem(item, 'unit', event.target.value)}
                  />
                )}
              </label>
              <label className="col-span-2 min-w-0 text-sm font-medium md:col-span-1">
                kcal {isCatalog ? '(tự tính)' : '(nếu biết)'}
                <input
                  className={`${field} tabular-nums ${isCatalog ? 'font-bold text-pine' : ''}`}
                  aria-label={`Năng lượng món ${index + 1}, ${label}`}
                  type={isCatalog ? 'text' : 'number'}
                  min="0"
                  step="any"
                  placeholder={isCatalog ? '—' : ''}
                  value={isCatalog && item.kcal ? number.format(Number(item.kcal)) : item.kcal}
                  readOnly={isCatalog}
                  onChange={event => updateCatalogAwareItem(item, 'kcal', event.target.value)}
                />
              </label>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              {isCatalog && catalogFood && (
                <span className="text-[11px] text-quiet">
                  Gốc: {number.format(catalogFood.baseQuantity)} {formatUnitLabel(catalogFood.baseUnit)} = {number.format(Number(catalogFood.kcal ?? 0))} kcal
                </span>
              )}
              <Button
                type="button"
                variant="ghost"
                className="ml-auto min-h-8 px-2 py-1 text-xs text-destructive"
                aria-label={`Bỏ món ${index + 1}, ${label}`}
                onClick={() => {
                  const nextItems = meal.items.filter(entry => entry.key !== item.key)
                  onChange({ ...meal, items: nextItems })
                }}
              >
                <Trash2 size={13} aria-hidden="true" /> Bỏ món
              </Button>
            </div>
          </div>
        )
      })}

      {editable && (!meal.enabled || meal.outcome !== 'SKIPPED') && (
        <div className="grid gap-2">
          {catalogFoods.length > 0 && (
            <div className="grid gap-1.5 rounded-lg border border-dashed border-line bg-cream-soft/70 p-2.5">
              <div className="relative">
                <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-quiet" aria-hidden="true" />
                <input
                  type="search"
                  aria-label={`Chọn nhanh từ danh mục món ăn, ${label}`}
                  placeholder={`Tìm & thêm nhanh món cho ${label.toLowerCase()} (gõ không dấu)...`}
                  value={quickQuery}
                  onChange={event => setQuickQuery(event.target.value)}
                  className="min-h-10 w-full rounded-lg border border-input bg-paper pr-8 pl-8 text-sm text-ink transition-colors focus:border-pine"
                />
                {quickQuery && (
                  <button
                    type="button"
                    aria-label="Xóa từ khóa chọn nhanh"
                    onClick={() => setQuickQuery('')}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-quiet hover:bg-cream-soft hover:text-ink"
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
              {normalizedQuick && (
                matchingFoods.length === 0 ? (
                  <p className="px-1 text-xs text-quiet">Không tìm thấy món phù hợp trong danh mục.</p>
                ) : (
                  <ul className="grid gap-1">
                    {matchingFoods.map(food => (
                      <li key={food.id}>
                        <button
                          type="button"
                          className="flex w-full items-center justify-between gap-2.5 rounded-lg border border-transparent bg-paper px-2.5 py-2 text-left text-xs transition-colors hover:border-pine hover:bg-cream-soft"
                          onClick={() => addCatalogFood(food)}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-md border border-line bg-cream-soft text-quiet [&_img]:size-full [&_img]:object-cover">
                              <CatalogPhoto
                                src={food.imageUrl || (food.foodId ? foodPhoto(food.foodId) : undefined)}
                                fallback={<Utensils size={13} aria-hidden="true" />}
                              />
                            </span>
                            <span className="truncate font-semibold text-ink">{food.name}</span>
                          </span>
                          <span className="shrink-0 text-quiet tabular-nums">
                            {number.format(Number(food.baseQuantity))} {formatUnitLabel(food.baseUnit)} · <strong className="text-pine">{number.format(Number(food.kcal ?? 0))} kcal</strong>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="justify-self-start" variant="outline" aria-label={`Thêm món, ${label}`} onClick={addManualFood}>
              <Plus size={14} aria-hidden="true" /> Thêm món tự do
            </Button>
          </div>
        </div>
      )}

      {(!meal.enabled || (meal.outcome !== 'SKIPPED' && meal.items.length === 0)) && (
        <p className="text-sm text-quiet">
          {meal.enabled ? 'Bữa này chưa có món nào. Chọn món từ ô tìm kiếm phía trên.' : 'Chưa ghi bữa này — gõ tên món phía trên để thêm trực tiếp không cần bật trạng thái trước.'}
        </p>
      )}
    </section>
  )
}

function JournalHistoryTab({ onOpenDate }: { onOpenDate: (iso: string) => void }) {
  const [rangeDays, setRangeDays] = useState(30)
  const [expandedDate, setExpandedDate] = useState<string | null>(null)
  const todayIso = todayVietnamIso()
  const fromIso = shiftDaysIso(todayIso, -(rangeDays - 1))

  const historyQuery = useQuery({
    queryKey: ['journal-history', fromIso, todayIso],
    queryFn: () => journalApi.getHistory({ from: fromIso, to: todayIso }),
  })

  if (historyQuery.isPending) return <LoadingState />
  if (historyQuery.error instanceof ApiError && historyQuery.error.response.status === 403) return <ForbiddenState home="/patient" />
  if (historyQuery.isError) return <ErrorState message="Chưa tải được lịch sử thực đơn đã ăn." onRetry={() => void historyQuery.refetch()} />

  const days: JournalHistoryDayView[] = historyQuery.data ?? []

  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-4">
        <div>
          <h2 className="text-lg font-extrabold text-ink">Lịch sử thực đơn đã ăn</h2>
          <p className="text-xs text-quiet">Xem lại chi tiết từng bữa ăn, lượng nước và mức năng lượng theo ngày.</p>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Khoảng thời gian lịch sử">
          {[7, 14, 30, 90].map(period => (
            <Button
              key={period}
              type="button"
              variant={rangeDays === period ? 'primary' : 'outline'}
              className="min-h-9 px-3 py-1 text-xs"
              aria-pressed={rangeDays === period}
              onClick={() => setRangeDays(period)}
            >
              {period} ngày
            </Button>
          ))}
        </div>
      </div>

      {days.length === 0 ? (
        <EmptyState message="Chưa có nhật ký ăn uống nào trong khoảng thời gian này." />
      ) : (
        <div className="grid gap-3">
          {days.map(day => {
            const expanded = expandedDate === day.journalDate
            return (
              <article key={day.journalDate} className="rounded-2xl border border-line bg-paper p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-ink">Ngày {formatDateDMY(day.journalDate)}</h3>
                    <StatusBadge
                      label={day.state === 'SUBMITTED' ? 'Đã gửi' : 'Bản nháp'}
                      tone={day.state === 'SUBMITTED' ? 'success' : 'info'}
                    />
                    {day.calorieState === 'YELLOW' && (
                      <StatusBadge label="Lệch calo > 15%" tone="warning" />
                    )}
                    {day.editable && (
                      <span className="text-xs text-quiet">Còn hạn sửa 48h</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-9 px-3 py-1 text-xs"
                      onClick={() => setExpandedDate(expanded ? null : day.journalDate)}
                    >
                      {expanded ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
                      {expanded ? 'Thu gọn' : 'Xem chi tiết'}
                    </Button>
                    <Button
                      type="button"
                      className="min-h-9 px-3 py-1 text-xs"
                      onClick={() => onOpenDate(day.journalDate)}
                    >
                      Mở ngày này
                    </Button>
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-quiet tabular-nums">
                  <span>
                    Bữa đã ghi: <strong className="text-ink">{day.mealsCount} / {MEAL_SLOTS.length}</strong>
                  </span>
                  <span>
                    Năng lượng:{' '}
                    <strong className="text-pine">
                      {day.totalKcal != null ? `${number.format(Number(day.totalKcal))} kcal` : 'Chưa có'}
                    </strong>
                    {day.targetKcal != null && <> / {number.format(Number(day.targetKcal))} kcal</>}
                  </span>
                  <span>
                    Nước: <strong className="text-ink">{number.format(day.totalWaterMl)} ml</strong>
                  </span>
                </div>

                {expanded && (
                  <div className="mt-3 grid gap-2 border-t border-line pt-3">
                    {day.meals.length === 0 ? (
                      <p className="text-xs text-quiet">Ngày này chưa ghi món ăn nào.</p>
                    ) : (
                      day.meals.map(meal => (
                        <div key={meal.slot} className="rounded-xl bg-cream-soft p-3 text-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-bold text-ink">{slotLabelOf(meal.slot)}</p>
                            <span className="text-xs text-quiet">{OUTCOME_LABELS[meal.outcome]}</span>
                          </div>
                          {meal.outcome !== 'SKIPPED' && meal.items.length > 0 && (
                            <ul className="mt-1.5 grid gap-1 text-xs text-ink">
                              {meal.items.map(it => (
                                <li key={it.id} className="flex flex-wrap justify-between gap-2">
                                  <span>{it.foodName}</span>
                                  <span className="text-quiet tabular-nums">
                                    {number.format(Number(it.quantity))} {formatUnitLabel(it.unit)}
                                    {it.kcal != null ? ` · ${number.format(Number(it.kcal))} kcal` : ''}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

export function JournalPage() {
  const todayIso = todayVietnamIso()
  const [activeTab, setActiveTab] = useState<'daily' | 'history'>('daily')
  const [date, setDate] = useState(todayIso)
  const [selectedSlot, setSelectedSlot] = useState<MealSlot>('BREAKFAST')
  const [changes, setChanges] = useState<Record<string, JournalDraft>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [quickBusy, setQuickBusy] = useState(false)
  const [pendingDate, setPendingDate] = useState<string | null>(null)
  const [customWater, setCustomWater] = useState('')
  const [showPrescriptionPanel, setShowPrescriptionPanel] = useState(false)
  const [confirmApplyAllOpen, setConfirmApplyAllOpen] = useState(false)
  const toast = useToast()
  const qc = useQueryClient()

  const query = useQuery({ queryKey: ['journal', date], queryFn: () => journalApi.getByDate(date) })
  const catalogFoodsQuery = useQuery({
    queryKey: ['journal-catalog-foods'],
    queryFn: () => apiClient<CalculableFood[]>('/foods?status=PUBLISHED'),
    retry: false,
    staleTime: 60_000,
  })
  const calendarQuery = useQuery({
    queryKey: ['journal-prescription-calendar'],
    queryFn: () => apiClient<PrescribedDay[]>('/prescriptions/my-calendar'),
    retry: false,
    staleTime: 60_000,
    enabled: showPrescriptionPanel,
  })

  const catalogFoods = useMemo(
    () => (Array.isArray(catalogFoodsQuery.data) ? catalogFoodsQuery.data : []),
    [catalogFoodsQuery.data],
  )
  const catalogById = useMemo(
    () => new Map(catalogFoods.map(f => [f.id, f])),
    [catalogFoods],
  )

  const savedDraft = query.data ? toDraft(query.data) : null
  const draft = changes[date] ?? savedDraft
  const dirty = !!changes[date]
  const activeSlot: MealSlot = selectedSlot

  const draftSlots = useMemo(() => {
    const s = new Set<MealSlot>()
    if (!draft) return s
    for (const { slot } of MEAL_SLOTS) {
      if (draft.meals[slot].enabled) s.add(slot)
    }
    return s
  }, [draft])

  const liveTotalKcal = useMemo(() => {
    if (!draft) return null
    let hasAny = false
    let total = 0
    for (const { slot } of MEAL_SLOTS) {
      const m = draft.meals[slot]
      if (!m.enabled || m.outcome === 'SKIPPED') continue
      for (const it of m.items) {
        const val = Number(it.kcal)
        if (it.kcal.trim() !== '' && Number.isFinite(val) && val >= 0) {
          total += val
          hasAny = true
        }
      }
    }
    return hasAny ? Math.round(total * 10) / 10 : null
  }, [draft])

  useEffect(() => {
    if (!dirty) return
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [dirty])

  function updateDraft(next: JournalDraft) {
    setChanges(previous => {
      if (!savedDraft || JSON.stringify(next) !== JSON.stringify(savedDraft)) return { ...previous, [date]: next }
      const remaining = { ...previous }
      delete remaining[date]
      return remaining
    })
  }

  function updateCache(saved: DailyJournalResponse) {
    qc.setQueryData(['journal', date], saved)
    void qc.invalidateQueries({ queryKey: ['journal-today-summary'] })
    void qc.invalidateQueries({ queryKey: ['patient-progress'] })
    void qc.invalidateQueries({ queryKey: ['journal-history'] })
  }

  const save = useMutation({
    onMutate: () => setFormError(null),
    mutationFn: (entry: JournalDraft) => {
      const meals: MealInput[] = MEAL_SLOTS.filter(({ slot }) => entry.meals[slot].enabled).map(({ slot, label }) => ({
        slot,
        outcome: entry.meals[slot].outcome,
        items: entry.meals[slot].outcome === 'SKIPPED' ? [] : entry.meals[slot].items.map((item, idx) => foodInput(item, label, idx)),
      }))
      const waterEntries = entry.water.map(quantityMl => ({ quantityMl }))
      return journalApi.save(date, { meals, waterEntries, revisionReason: entry.revisionReason.trim() || undefined })
    },
    onSuccess: saved => {
      updateCache(saved)
      setChanges(previous => {
        const remaining = { ...previous }
        delete remaining[date]
        return remaining
      })
      setFormError(null)
      toast('Đã lưu nhật ký dinh dưỡng.')
    },
    onError: err => setFormError(err instanceof Error ? err.message : 'Không thể lưu nhật ký.'),
  })

  const submit = useMutation({
    onMutate: () => setFormError(null),
    mutationFn: (confirmMissing: boolean) => journalApi.submit(date, confirmMissing),
    onSuccess: result => {
      updateCache(result.journal)
      setFormError(null)
      toast(result.yellowAlertTriggered ? 'Đã gửi nhật ký. Năng lượng chênh lệch hơn 15% so với mục tiêu.' : 'Đã gửi nhật ký.')
    },
    onError: err => setFormError(err instanceof Error ? err.message : 'Không thể gửi nhật ký.'),
  })

  function mapPrescribedItems(items: PrescribedItem[]): FoodDraft[] {
    return items.map(it => {
      const catalogFood = catalogById.get(it.foodVersionId)
      const calc = catalogFood ? calculateFoodNutrition(catalogFood, Number(it.quantity), it.unit) : null
      const kcalVal = calc?.kcal ?? (it.kcal != null ? Number(it.kcal) : null)
      return {
        key: crypto.randomUUID(),
        foodName: it.foodName,
        quantity: String(it.quantity),
        unit: it.unit,
        kcal: kcalVal == null ? '' : String(kcalVal),
        original: {
          foodVersionId: it.foodVersionId,
          foodName: it.foodName,
          quantity: Number(it.quantity),
          unit: it.unit,
          kcal: kcalVal,
          proteinG: calc?.proteinG,
          carbG: calc?.carbG,
          fatG: calc?.fatG,
          sodiumMg: calc?.sodiumMg,
        },
      }
    })
  }

  function buildDraftFromPrescription(day: PrescribedDay): JournalDraft | null {
    if (!draft || !day.items || day.items.length === 0) return null
    const nextMeals: Record<MealSlot, MealDraft> = { ...draft.meals }
    for (const { slot } of MEAL_SLOTS) {
      const prescribed = day.items.filter(it => it.slot === slot)
      if (prescribed.length > 0) {
        nextMeals[slot] = {
          enabled: true,
          outcome: 'AS_PLANNED',
          items: mapPrescribedItems(prescribed),
        }
      }
    }
    return { ...draft, meals: nextMeals }
  }

  function applyPrescriptionSlot(slot: MealSlot, items: PrescribedItem[]) {
    if (!draft || items.length === 0) return
    updateDraft({
      ...draft,
      meals: {
        ...draft.meals,
        [slot]: {
          enabled: true,
          outcome: 'AS_PLANNED',
          items: mapPrescribedItems(items),
        },
      },
    })
    setSelectedSlot(slot)
    toast(`Đã áp dụng ${slotLabelOf(slot)} từ thực đơn bác sĩ. Nhấn “Lưu nhật ký” để hoàn tất.`)
  }

  async function fillFromPrescription(saveImmediately = false) {
    if (!draft) return
    setQuickBusy(true)
    setFormError(null)
    try {
      const calendar = await apiClient<PrescribedDay[]>('/prescriptions/my-calendar')
      const day = calendar.find(row => row.planDate === date)
      const next = day ? buildDraftFromPrescription(day) : null
      if (!next) {
        toast('Không tìm thấy thực đơn bác sĩ áp dụng cho ngày này.')
        return
      }
      if (saveImmediately) {
        save.mutate(next)
      } else {
        updateDraft(next)
        toast('Đã điền các bữa ăn theo thực đơn bác sĩ. Nhấn “Lưu nhật ký” để hoàn tất.')
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Chưa tải được thực đơn bác sĩ.')
    } finally {
      setQuickBusy(false)
    }
  }

  async function copyFromYesterday() {
    if (!draft) return
    setQuickBusy(true)
    setFormError(null)
    try {
      const prevIso = shiftDaysIso(date, -1)
      const prevJournal = await journalApi.getByDate(prevIso)
      if (!prevJournal.meals || prevJournal.meals.length === 0) {
        toast('Ngày hôm qua chưa có bữa ăn nào để sao chép.')
        return
      }
      const nextMeals: Record<MealSlot, MealDraft> = { ...draft.meals }
      for (const meal of prevJournal.meals) {
        nextMeals[meal.slot] = {
          enabled: true,
          outcome: meal.outcome,
          items: meal.items.map(it => ({
            key: crypto.randomUUID(),
            foodName: it.foodName,
            quantity: String(it.quantity),
            unit: it.unit,
            kcal: it.kcal == null ? '' : String(it.kcal),
            original: it,
          })),
        }
      }
      updateDraft({ ...draft, meals: nextMeals })
      toast(`Đã sao chép ${prevJournal.meals.length} bữa từ ngày hôm qua. Nhấn “Lưu nhật ký” để hoàn tất.`)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Chưa sao chép được dữ liệu hôm qua.')
    } finally {
      setQuickBusy(false)
    }
  }

  function addWater(amount: number) {
    if (!draft || !Number.isFinite(amount) || amount <= 0) return
    updateDraft({ ...draft, water: [...draft.water, Math.round(amount)] })
  }

  function removeWaterAt(index: number) {
    if (!draft) return
    updateDraft({ ...draft, water: draft.water.filter((_, i) => i !== index) })
  }

  const busy = save.isPending || submit.isPending || quickBusy
  const data = query.data
  const selectedLabel = slotLabelOf(activeSlot)
  const waterMl = draft?.water.reduce((sum, received) => sum + received, 0) ?? 0
  const prescribedDay = showPrescriptionPanel
    ? (Array.isArray(calendarQuery.data) ? calendarQuery.data.find(row => row.planDate === date) : undefined)
    : undefined
  const recordedDraftMeals = draft ? MEAL_SLOTS.filter(({ slot }) => draft.meals[slot].enabled) : []
  const savedMealsSet = useMemo(() => new Set(data?.meals.map(m => m.slot) ?? []), [data])
  const hasExistingMealItems = recordedDraftMeals.some(({ slot }) => draft?.meals[slot].items.length)
  const displayKcal = dirty ? liveTotalKcal : (data?.totalKcal ?? liveTotalKcal)

  return (
    <section className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">Nhật ký ăn uống &amp; nước</h1>
          <p className="mt-1 text-sm text-quiet">Chọn ngày để ghi bữa ăn, tính năng lượng trực tiếp và xem lại lịch sử thực đơn.</p>
        </div>
        {activeTab === 'daily' && (
          <label className="grid gap-1 text-sm font-semibold">
            Ngày nhật ký
            <input
              aria-label="Chọn ngày nhật ký"
              type="date"
              value={date}
              max={todayIso}
              disabled={busy}
              onChange={event => {
                if (!event.target.value) return
                if (event.target.value > todayIso) {
                  setFormError('Không thể ghi nhật ký cho ngày trong tương lai.')
                  return
                }
                if (dirty && event.target.value !== date) {
                  setPendingDate(event.target.value)
                  return
                }
                setDate(event.target.value)
                setFormError(null)
              }}
              className="min-h-11 rounded-lg border border-input bg-paper px-3"
            />
          </label>
        )}
      </header>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Chế độ xem nhật ký">
        <Button
          type="button"
          role="tab"
          aria-selected={activeTab === 'daily'}
          variant={activeTab === 'daily' ? 'primary' : 'outline'}
          onClick={() => setActiveTab('daily')}
        >
          <CalendarDays size={16} aria-hidden="true" /> Ghi nhật ký ngày
        </Button>
        <Button
          type="button"
          role="tab"
          aria-selected={activeTab === 'history'}
          variant={activeTab === 'history' ? 'primary' : 'outline'}
          onClick={() => setActiveTab('history')}
        >
          <History size={16} aria-hidden="true" /> Lịch sử thực đơn đã ăn
        </Button>
      </div>

      {activeTab === 'history' ? (
        <JournalHistoryTab
          onOpenDate={iso => {
            if (dirty && iso !== date) {
              setPendingDate(iso)
              return
            }
            setDate(iso)
            setActiveTab('daily')
            setFormError(null)
          }}
        />
      ) : query.isPending ? (
        <LoadingState />
      ) : query.error instanceof ApiError && query.error.response.status === 403 ? (
        <ForbiddenState home="/patient" />
      ) : query.isError || !data || !draft ? (
        <ErrorState message="Chưa tải được nhật ký dinh dưỡng." onRetry={() => void query.refetch()} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge label={data.state === 'SUBMITTED' ? 'Đã gửi' : 'Bản nháp'} tone={data.state === 'SUBMITTED' ? 'success' : 'info'} />
            <span className="text-sm text-quiet">{data.editable ? 'Còn hạn sửa 48h' : 'Đã hết hạn tự sửa'}</span>
            {dirty && <span className="rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-xs font-semibold text-[#92400e]">Có thay đổi chưa lưu</span>}
          </div>

          {data.pausedDay && (
            <div className="grid gap-1 rounded-lg border border-[#bfdbfe] bg-[#e3eef9] p-4 text-sm text-[#1e40af]" role="status">
              <p className="font-semibold">Ngày {formatDateDMY(date)} thuộc kỳ tạm dừng theo dõi đã được duyệt.</p>
              <p className="text-xs">Hệ thống sẽ không tính thiếu nhật ký trong ngày tạm dừng này.</p>
            </div>
          )}

          {data.calorieAssessment?.state === 'YELLOW' && (
            <div className="grid gap-1.5 rounded-lg border border-[#fcd34d] bg-[#fef3c7] p-4" role="alert">
              <p className="text-sm font-semibold text-ink">Năng lượng lệch {percentNumber.format(Number((data.calorieAssessment.deviationPercent ?? 0).toFixed(1)))}% so với mục tiêu</p>
              <p className="text-xs text-muted-foreground">Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa</p>
            </div>
          )}

          {!data.editable && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-paper p-4">
              <p className="flex items-center gap-2 text-sm text-quiet"><Clock size={18} aria-hidden="true" /> Bác sĩ có thể xem xét các thay đổi sau 48 giờ.</p>
              <Button asChild variant="outline"><Link to="/patient/corrections">Gửi yêu cầu hiệu chỉnh</Link></Button>
            </div>
          )}

          <div className="health-journal-grid">
            <fieldset disabled={busy} className="health-meals">
              <div className="health-meals__heading">
                <h2>Bữa ăn trong ngày</h2>
                <p>Bấm bất kỳ khung bữa nào trên vòng cung để xem hoặc thêm món ăn trực tiếp.</p>
                {data.editable && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant={showPrescriptionPanel ? 'primary' : 'outline'}
                      className="min-h-9 px-3 py-1 text-xs"
                      disabled={busy}
                      onClick={() => setShowPrescriptionPanel(prev => !prev)}
                    >
                      <Utensils size={14} aria-hidden="true" /> {showPrescriptionPanel ? 'Ẩn thực đơn bác sĩ' : 'Xem thực đơn bác sĩ chỉ định'}
                    </Button>
                    <Button type="button" variant="outline" className="min-h-9 px-3 py-1 text-xs" disabled={busy} onClick={() => void fillFromPrescription(false)}>
                      <CalendarCheck2 size={14} aria-hidden="true" /> Điền theo thực đơn hôm nay
                    </Button>
                    <Button type="button" variant="ghost" className="min-h-9 px-3 py-1 text-xs" disabled={busy} onClick={() => void copyFromYesterday()}>
                      <Copy size={14} aria-hidden="true" /> Sao chép từ hôm qua
                    </Button>
                  </div>
                )}
              </div>

              {showPrescriptionPanel && data.editable && (
                <section className="mx-3 mb-3 grid gap-3 rounded-xl border border-pine/30 bg-mint-soft/50 p-4 sm:mx-4" aria-label="Thực đơn bác sĩ chỉ định">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-ink">Thực đơn bác sĩ chỉ định ngày {formatDateDMY(date)}</h3>
                      {prescribedDay?.targetKcal != null && (
                        <p className="text-xs text-quiet">Mục tiêu: {number.format(Number(prescribedDay.targetKcal))} kcal</p>
                      )}
                    </div>
                    {prescribedDay?.items && prescribedDay.items.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-9 px-3 py-1 text-xs"
                          disabled={busy}
                          onClick={() => {
                            const next = buildDraftFromPrescription(prescribedDay)
                            if (next) {
                              updateDraft(next)
                              toast('Đã điền toàn bộ thực đơn bác sĩ vào bản nháp.')
                            }
                          }}
                        >
                          Điền toàn bộ vào bản nháp
                        </Button>
                        {hasExistingMealItems ? (
                          <Button
                            type="button"
                            className="min-h-9 px-3 py-1 text-xs"
                            disabled={busy}
                            onClick={() => setConfirmApplyAllOpen(true)}
                          >
                            <CheckCircle2 size={13} aria-hidden="true" /> Áp dụng toàn bộ &amp; Lưu ngay
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            className="min-h-9 px-3 py-1 text-xs"
                            disabled={busy}
                            onClick={() => {
                              const next = buildDraftFromPrescription(prescribedDay)
                              if (next) save.mutate(next)
                            }}
                          >
                            <CheckCircle2 size={13} aria-hidden="true" /> Áp dụng toàn bộ &amp; Lưu ngay
                          </Button>
                        )}
                      </div>
                    )}
                  </div>

                  {calendarQuery.isPending ? (
                    <p className="text-xs text-quiet">Đang tải thực đơn bác sĩ chỉ định…</p>
                  ) : !prescribedDay || !prescribedDay.items || prescribedDay.items.length === 0 ? (
                    <p className="text-xs text-quiet">Không có thực đơn bác sĩ áp dụng cho ngày {formatDateDMY(date)}.</p>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {MEAL_SLOTS.map(({ slot, label }) => {
                        const slotItems = (prescribedDay.items ?? []).filter(it => it.slot === slot)
                        if (slotItems.length === 0) return null
                        return (
                          <div key={slot} className="grid content-between gap-2 rounded-lg border border-line bg-paper p-3 text-xs">
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <p className="font-bold text-ink">{label}</p>
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="min-h-7 px-2.5 py-0.5 text-[11px]"
                                  onClick={() => applyPrescriptionSlot(slot, slotItems)}
                                >
                                  Áp dụng bữa này
                                </Button>
                              </div>
                              <ul className="mt-1.5 grid gap-1 text-ink">
                                {slotItems.map((it, idx) => (
                                  <li key={`${it.foodVersionId}-${idx}`}>
                                    <strong>{it.foodName}</strong> · {number.format(Number(it.quantity))} {formatUnitLabel(it.unit)}
                                    {it.patientInstruction && (
                                      <span className="block text-[11px] text-[#92400e]">Lưu ý: {it.patientInstruction}</span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </section>
              )}

              <MealArc selected={activeSlot} select={setSelectedSlot} recorded={savedMealsSet} draftSlots={draftSlots} />

              <div id="meal-arc-detail" className="health-meals__detail">
                <MealEditor
                  key={`${date}-${activeSlot}`}
                  slot={activeSlot}
                  label={selectedLabel}
                  meal={draft.meals[activeSlot]}
                  editable={data.editable}
                  catalogFoods={catalogFoods}
                  catalogById={catalogById}
                  onChange={meal => updateDraft({ ...draft, meals: { ...draft.meals, [activeSlot]: meal } })}
                />
              </div>

              <section className="mx-3 mb-4 grid gap-2.5 border-t border-line pt-4 sm:mx-4" aria-label="Tổng quan các bữa đã nhập trong ngày">
                <h3 className="text-sm font-extrabold text-ink">
                  Các bữa đã nhập trong ngày ({recordedDraftMeals.length} / {MEAL_SLOTS.length})
                </h3>
                {recordedDraftMeals.length === 0 ? (
                  <p className="text-xs text-quiet">Chưa có bữa nào được ghi trong ngày {formatDateDMY(date)}.</p>
                ) : (
                  <div className="grid gap-2">
                    {recordedDraftMeals.map(({ slot, label }) => {
                      const meal = draft.meals[slot]
                      const isSaved = savedMealsSet.has(slot)
                      const savedMealJson = data.meals.find(m => m.slot === slot)
                      const mealChanged = !isSaved || JSON.stringify(meal.items.map(i => [i.foodName, i.quantity, i.unit])) !== JSON.stringify((savedMealJson?.items ?? []).map(i => [i.foodName, String(i.quantity), i.unit])) || savedMealJson?.outcome !== meal.outcome
                      return (
                        <div key={slot} className="rounded-xl border border-line bg-cream-soft/70 p-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <strong className="text-sm text-ink">{label}</strong>
                              <span className="text-quiet">({OUTCOME_LABELS[meal.outcome]})</span>
                              <StatusBadge label={mealChanged ? 'Chưa lưu' : 'Đã lưu'} tone={mealChanged ? 'warning' : 'success'} />
                              {meal.outcome !== 'SKIPPED' && meal.items.length > 0 && (
                                <span className="font-bold text-pine tabular-nums">{number.format(sumMealKcal(meal))} kcal</span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                className="min-h-7 px-2.5 py-0.5 text-[11px]"
                                onClick={() => setSelectedSlot(slot)}
                              >
                                Sửa
                              </Button>
                              {data.editable && (
                                <ConfirmDialog
                                  trigger={
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      className="min-h-7 px-2 py-0.5 text-[11px] text-destructive"
                                    >
                                      <Trash2 size={12} aria-hidden="true" /> Xóa bữa
                                    </Button>
                                  }
                                  title={`Xóa ${label}?`}
                                  description={`Toàn bộ ${meal.items.length} món ăn trong ${label} sẽ bị gỡ khỏi nhật ký ngày ${formatDateDMY(date)}.`}
                                  confirmLabel="Xóa bữa"
                                  confirmVariant="danger"
                                  onConfirm={() => {
                                    updateDraft({
                                      ...draft,
                                      meals: {
                                        ...draft.meals,
                                        [slot]: { enabled: false, outcome: 'AS_PLANNED', items: [] },
                                      },
                                    })
                                    toast(`Đã xóa ${label}. Nhấn “Lưu nhật ký” để cập nhật.`)
                                  }}
                                />
                              )}
                            </div>
                          </div>
                          {meal.outcome !== 'SKIPPED' && meal.items.length > 0 && (
                            <ul className="mt-2 grid gap-1">
                              {meal.items.map(it => (
                                <li key={it.key} className="flex items-center justify-between gap-2 rounded-lg bg-paper px-2.5 py-1.5">
                                  <span className="min-w-0 truncate text-ink">
                                    <strong>{it.foodName || '(chưa đặt tên)'}</strong> · {number.format(Number(it.quantity) || 0)} {formatUnitLabel(it.unit)}
                                    {it.kcal ? ` · ${number.format(Number(it.kcal))} kcal` : ''}
                                  </span>
                                  {data.editable && (
                                    <button
                                      type="button"
                                      aria-label={`Xóa món ${it.foodName} khỏi ${label}`}
                                      className="rounded-full p-0.5 text-quiet hover:bg-cream-soft hover:text-destructive"
                                      onClick={() => {
                                        updateDraft({
                                          ...draft,
                                          meals: {
                                            ...draft.meals,
                                            [slot]: { ...meal, items: meal.items.filter(entry => entry.key !== it.key) },
                                          },
                                        })
                                      }}
                                    >
                                      <X size={13} aria-hidden="true" />
                                    </button>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>
            </fieldset>

            <aside className="grid gap-4">
              <section className="health-hydration">
                <div className="health-hydration__info">
                  <h2>Nước uống</h2>
                  <output aria-label="Lượng nước đã ghi">{number.format(waterMl)} <span>ml</span></output>
                  <p>{draft.water.length} lần ghi</p>
                </div>
                <InteractiveWaterGlass currentMl={waterMl} useAsScale />
                {data.editable && (
                  <div className="health-hydration__actions">
                    <div className="flex flex-wrap gap-1.5">
                      {WATER_PRESETS.map(amount => (
                        <Button
                          key={amount}
                          type="button"
                          variant={amount === 250 ? 'primary' : 'outline'}
                          className="min-h-9 px-3 py-1 text-xs tabular-nums"
                          disabled={busy}
                          onClick={() => addWater(amount)}
                        >
                          {amount === 250 ? 'Thêm 250 ml' : `+${amount} ml`}
                        </Button>
                      ))}
                    </div>
                    <form
                      noValidate
                      className="flex items-center gap-2"
                      onSubmit={event => {
                        event.preventDefault()
                        const parsed = Number(customWater)
                        if (!customWater.trim() || !Number.isFinite(parsed) || parsed < 10 || parsed > 3000) {
                          setFormError('Lượng nước tùy chỉnh phải từ 10 đến 3000 ml.')
                          return
                        }
                        setFormError(null)
                        addWater(parsed)
                        setCustomWater('')
                      }}
                    >
                      <input
                        type="number"
                        min="10"
                        max="3000"
                        step="10"
                        aria-label="Nhập lượng nước tùy chỉnh (ml)"
                        placeholder="Nhập ml khác (VD: 330)"
                        value={customWater}
                        onChange={e => setCustomWater(e.target.value)}
                        className="min-h-10 min-w-0 flex-1 rounded-lg border border-input bg-paper px-3 text-sm text-ink"
                      />
                      <Button type="submit" variant="outline" className="min-h-10 px-3 text-xs" disabled={busy}>
                        Thêm
                      </Button>
                    </form>
                    {draft.water.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {draft.water.map((qty, idx) => (
                          <span
                            key={`${qty}-${idx}`}
                            className="inline-flex items-center gap-1 rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs font-semibold text-ink tabular-nums"
                          >
                            {qty} ml
                            <button
                              type="button"
                              aria-label={`Bỏ lần uống ${qty} ml thứ ${idx + 1}`}
                              disabled={busy}
                              onClick={() => removeWaterAt(idx)}
                              className="rounded-full p-0.5 text-quiet hover:text-destructive"
                            >
                              <X size={11} aria-hidden="true" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      className="w-full justify-center text-xs sm:w-fit"
                      disabled={busy || draft.water.length === 0}
                      onClick={() => updateDraft({ ...draft, water: draft.water.slice(0, -1) })}
                    >
                      Bỏ lần uống cuối
                    </Button>
                  </div>
                )}
              </section>

              <section className="grid gap-3 rounded-xl border border-line bg-paper p-4 sm:p-5">
                <h2 className="text-lg font-bold">Tổng hợp dinh dưỡng ngày</h2>
                <EnergyCounter value={displayKcal} target={data.targetKcal} />
                <p className="text-sm text-quiet">
                  Bữa đã lưu <strong className="text-ink">{data.meals.length} / {MEAL_SLOTS.length}</strong>
                  {dirty && <span className="ml-1 font-semibold text-[#92400e]">· Đang hiện kcal dự kiến chưa lưu</span>}
                </p>
                {data.state === 'SUBMITTED' && data.editable && (
                  <label className="grid gap-1 text-sm font-semibold">
                    Lý do chỉnh sửa
                    <input className={field} disabled={busy} value={draft.revisionReason} onChange={event => updateDraft({ ...draft, revisionReason: event.target.value })} />
                  </label>
                )}
                {formError && <p className="form-error" role="alert">{formError}</p>}
                {data.editable && (
                  <>
                    {dirty && data.state !== 'SUBMITTED' && <p className="text-sm text-quiet">Lưu thay đổi trước khi gửi nhật ký.</p>}
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" disabled={busy || !dirty} onClick={() => save.mutate(draft)}>{save.isPending ? 'Đang lưu…' : 'Lưu nhật ký'}</Button>
                      {data.state !== 'SUBMITTED' && (data.missingSlots.length > 0 ? (
                        <ConfirmDialog
                          trigger={<Button type="button" variant="outline" disabled={busy || dirty}>Gửi nhật ký ngày</Button>}
                          title="Vẫn còn bữa chưa ghi nhận"
                          description={`Còn ${data.missingSlots.length} bữa chưa ghi. Bạn muốn gửi nhật ký ngày này?`}
                          confirmLabel="Xác nhận gửi"
                          confirmVariant="primary"
                          onConfirm={() => submit.mutate(true)}
                        />
                      ) : (
                        <Button type="button" variant="outline" disabled={busy || dirty} onClick={() => submit.mutate(false)}>Gửi nhật ký ngày</Button>
                      ))}
                    </div>
                  </>
                )}
              </section>
            </aside>
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirmApplyAllOpen}
        onOpenChange={setConfirmApplyAllOpen}
        title="Ghi đè các bữa đang có?"
        description="Áp dụng toàn bộ thực đơn bác sĩ và lưu ngay sẽ thay thế các bữa ăn trùng khung giờ trong ngày hiện tại."
        cancelLabel="Hủy"
        confirmLabel="Áp dụng & Lưu ngay"
        confirmVariant="primary"
        onConfirm={() => {
          if (prescribedDay) {
            const next = buildDraftFromPrescription(prescribedDay)
            if (next) save.mutate(next)
          }
          setConfirmApplyAllOpen(false)
        }}
      />

      <ConfirmDialog
        open={pendingDate !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDate(null)
        }}
        title="Bạn có thay đổi chưa lưu"
        description={`Nhật ký ngày ${formatDateDMY(date)} có dữ liệu chưa được lưu. Chuyển sang ngày ${pendingDate ? formatDateDMY(pendingDate) : ''} sẽ bỏ các thay đổi này.`}
        cancelLabel="Ở lại để lưu"
        confirmLabel="Chuyển ngày & bỏ thay đổi"
        confirmVariant="danger"
        onConfirm={() => {
          if (!pendingDate) return
          const targetDate = pendingDate
          setChanges(previous => {
            const remaining = { ...previous }
            delete remaining[date]
            return remaining
          })
          setDate(targetDate)
          setActiveTab('daily')
          setFormError(null)
          setPendingDate(null)
        }}
      />
    </section>
  )
}
