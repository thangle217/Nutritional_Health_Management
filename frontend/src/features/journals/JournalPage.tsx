import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Clock, PencilLine, Plus, Utensils } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { foodPhoto } from '@/components/shared/catalogPhotos'
import { CatalogPhoto } from '@/components/shared/CatalogPhoto'
import { EnergyCounter } from '@/components/shared/HealthIllustration'
import { usePublishedFoodDetails } from '@/components/shared/publishedFoodDetails'
import { InteractiveWaterGlass } from '@/components/shared/WaterGlass'
import { StatusBadge } from '@/components/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import { journalApi, MEAL_SLOTS, todayVietnamIso } from './api'
import type { DailyJournalResponse, JournalItemInput, MealInput, MealOutcome, MealSlot } from './api'
import { MealArc } from './MealArc'
import './journal.css'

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

const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })
const field = 'min-h-11 w-full min-w-0 rounded-lg border border-input bg-cream px-2.5 py-2 text-sm'
const standardUnits = new Set(['g', 'kg', 'mg', 'ml', 'l'])

function shiftDay(date: string, days = 0) {
  const value = new Date(`${date}T12:00:00Z`)
  if (!Number.isFinite(value.valueOf()) || value.toISOString().slice(0, 10) !== date) return null
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

function MealSummary({ meal, slot, label, canEdit, onEdit }: {
  meal: MealDraft
  slot: MealSlot
  label: string
  canEdit: boolean
  onEdit: () => void
}) {
  const hasItems = meal.enabled && meal.outcome !== 'SKIPPED' && meal.items.length > 0
  const catalog = usePublishedFoodDetails(hasItems && meal.items.some(item => !!item.original?.foodVersionId))
  const knownEnergy = meal.items.every(item => item.kcal !== ''
    && (!item.original?.foodVersionId || String(item.original.quantity) === item.quantity))
  const energy = meal.items.reduce((sum, item) => sum + Number(item.kcal), 0)
  const dishes = meal.items.map(item => {
    const food = catalog.data?.find(entry => entry.id === item.original?.foodVersionId)
    return { item, photo: food ? foodPhoto(food.foodId) : undefined }
  })
  const featured = dishes.find(({ photo }) => photo)

  return (
    <section aria-labelledby={`meal-${slot}`} className="journal-meal">
      {hasItems && featured && (
        <figure className="journal-meal__cover">
          <CatalogPhoto src={featured.photo} fallback={<Utensils size={32} aria-hidden="true" />} eager />
          <figcaption>{featured.item.foodName}</figcaption>
        </figure>
      )}
      <div className="journal-meal__heading">
        <div>
          <h3 id={`meal-${slot}`}>{label}</h3>
          {hasItems && <p>{meal.items.length} món{knownEnergy && ` · ${number.format(energy)} kcal`}</p>}
        </div>
        {canEdit && meal.enabled && (
          <Button type="button" variant="outline" onClick={onEdit} aria-label={`Chỉnh sửa ${label.toLowerCase()}`}>
            <PencilLine size={16} aria-hidden="true" /> Chỉnh sửa
          </Button>
        )}
      </div>
      {hasItems ? (
        <ul className="journal-meal__items">
          {dishes.map(({ item, photo }) => {
            const showEnergy = item.kcal && (!item.original?.foodVersionId || String(item.original.quantity) === item.quantity)
            const normalizedUnit = item.unit.toLowerCase()
            const unit = standardUnits.has(normalizedUnit) ? normalizedUnit : item.unit
            return (
              <li key={item.key}>
                <span className="journal-meal__photo" aria-hidden="true">
                  <CatalogPhoto src={photo} fallback={<Utensils size={18} />} />
                </span>
                <span>
                  <strong>{item.foodName.trim() || 'Món chưa đặt tên'}</strong>
                  <small>{item.quantity && `${number.format(Number(item.quantity))} ${unit}`}</small>
                </span>
                {showEnergy && <span className="journal-meal__energy">{number.format(Number(item.kcal))} kcal</span>}
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="journal-meal__empty">
          <Utensils size={20} aria-hidden="true" />
          <p>{!meal.enabled ? 'Chưa ghi bữa này.' : meal.outcome === 'SKIPPED' ? 'Bạn đã đánh dấu bỏ bữa.' : 'Bữa này chưa có món.'}</p>
        </div>
      )}
      {canEdit && !meal.enabled && (
        <Button type="button" className="justify-self-start" onClick={onEdit}>
          <Plus size={17} aria-hidden="true" /> Ghi bữa này
        </Button>
      )}
    </section>
  )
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

function foodInput(item: FoodDraft): JournalItemInput {
  const foodName = item.foodName.trim()
  const quantity = Number(item.quantity)
  const unit = item.unit.trim()
  const kcal = item.kcal.trim() ? Number(item.kcal) : null
  if (!foodName || !unit || !Number.isFinite(quantity) || quantity <= 0 || (kcal != null && (!Number.isFinite(kcal) || kcal < 0))) {
    throw new Error('Nhập tên món, đơn vị và số lượng lớn hơn 0. Năng lượng không được âm.')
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

function MealEditor({ slot, label, meal, onChange, onDone }: {
  slot: MealSlot
  label: string
  meal: MealDraft
  onChange: (meal: MealDraft) => void
  onDone: () => void
}) {
  const status = useRef<HTMLSelectElement>(null)
  useEffect(() => { status.current?.focus({ preventScroll: true }) }, [])

  return (
    <section aria-labelledby={`meal-${slot}`} className="journal-meal-editor grid gap-3 p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h3 className="mr-auto font-bold" id={`meal-${slot}`}>Chỉnh sửa {label.toLowerCase()}</h3>
        <Button variant="outline" onClick={onDone}>Xem bữa ăn</Button>
      </div>
      <label className="grid justify-items-start gap-1 text-sm font-semibold">
        Trạng thái bữa ăn
          <select
            ref={status}
            aria-label={`Trạng thái ${label}`}
            value={meal.enabled ? meal.outcome : ''}
            onChange={(event) => onChange({
              ...meal,
              enabled: !!event.target.value,
              outcome: (event.target.value || 'AS_PLANNED') as MealOutcome,
            })}
            className="min-h-11 max-w-full rounded-lg border border-input bg-cream px-2.5 text-sm font-semibold text-ink"
          >
            <option value="">Chưa ghi</option>
            <option value="AS_PLANNED">Đúng thực đơn</option>
            <option value="DIFFERENT">Ăn khác thực đơn</option>
            <option value="SKIPPED">Bỏ bữa</option>
          </select>
      </label>
      {meal.enabled && meal.outcome !== 'SKIPPED' && (
        <>
          {meal.items.map((item, index) => {
            const isCatalog = Boolean(item.original?.foodVersionId)
            const update = (property: 'foodName' | 'quantity' | 'unit' | 'kcal', value: string) =>
              onChange({ ...meal, items: meal.items.map(entry => entry.key === item.key ? { ...entry, [property]: value } : entry) })
            return (
              <div key={item.key} className="rounded-lg bg-cream-soft p-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="col-span-2 min-w-0 text-sm font-medium">
                    Tên món
                    <input className={field} aria-label={`Tên món ${index + 1}, ${label}`} value={item.foodName} readOnly={isCatalog} onChange={event => update('foodName', event.target.value)} />
                  </label>
                  <label className="min-w-0 text-sm font-medium">
                    Số lượng
                    <input className={field} aria-label={`Số lượng món ${index + 1}, ${label}`} type="number" min="0.001" step="any" value={item.quantity} onChange={event => update('quantity', event.target.value)} />
                  </label>
                  <label className="min-w-0 text-sm font-medium">
                    Đơn vị
                    <input className={field} aria-label={`Đơn vị món ${index + 1}, ${label}`} value={item.unit} readOnly={isCatalog} onChange={event => update('unit', event.target.value)} />
                  </label>
                  <label className="col-span-2 min-w-0 text-sm font-medium">
                    kcal {isCatalog ? '' : '(nếu biết)'}
                    <input className={field} aria-label={`Năng lượng món ${index + 1}, ${label}`} type={isCatalog ? 'text' : 'number'} min="0" step="any" placeholder={isCatalog ? 'Tự tính khi lưu' : ''} value={isCatalog && String(item.original?.quantity) !== item.quantity ? '' : item.kcal} readOnly={isCatalog} onChange={event => update('kcal', event.target.value)} />
                  </label>
                </div>
                <Button variant="ghost" aria-label={`Bỏ món ${index + 1}, ${label}`} onClick={() => onChange({ ...meal, items: meal.items.filter(entry => entry.key !== item.key) })}>Bỏ món</Button>
              </div>
            )
          })}
          <Button className="justify-self-start" variant="outline" aria-label={`Thêm món, ${label}`}
            onClick={() => onChange({ ...meal, items: [...meal.items, { key: crypto.randomUUID(), foodName: '', quantity: '1', unit: 'phần', kcal: '' }] })}>
            <Plus size={16} aria-hidden="true" /> Thêm món
          </Button>
        </>
      )}
      {(!meal.enabled || meal.outcome !== 'SKIPPED' && meal.items.length === 0) && (
        <p className="text-sm text-quiet">{meal.enabled ? 'Bữa này chưa có món nào.' : 'Chưa ghi bữa này.'}</p>
      )}
      {!meal.enabled && (
        <Button type="button" className="justify-self-start" variant="outline"
          onClick={() => onChange({ ...meal, enabled: true, outcome: 'AS_PLANNED' })}>
          Ghi bữa này
        </Button>
      )}
    </section>
  )
}

export function JournalPage() {
  const [search, setSearch] = useSearchParams()
  const requestedDate = search.get('date')
  const today = todayVietnamIso()
  const date = requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ? shiftDay(requestedDate) ?? today : today
  const selectedSlot = MEAL_SLOTS.find(({ slot }) => slot === search.get('slot'))?.slot ?? 'BREAKFAST'
  const [changes, setChanges] = useState<Record<string, JournalDraft>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [editingMeal, setEditingMeal] = useState<string | null>(null)
  const toast = useToast()
  const qc = useQueryClient()
  const query = useQuery({ queryKey: ['journal', date], queryFn: () => journalApi.getByDate(date) })
  const savedDraft = query.data ? toDraft(query.data) : null
  const draft = changes[date] ?? savedDraft
  const dirty = !!changes[date]
  const editKey = `${date}-${selectedSlot}`

  function chooseDate(next: string | null) {
    if (!next) return
    setSearch({ date: next, slot: selectedSlot }, { replace: true, preventScrollReset: true })
    setEditingMeal(null)
    setFormError(null)
  }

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
  }

  const save = useMutation({
    onMutate: () => setFormError(null),
    mutationFn: (entry: JournalDraft) => {
      const meals: MealInput[] = MEAL_SLOTS.filter(({ slot }) => entry.meals[slot].enabled).map(({ slot }) => ({
        slot,
        outcome: entry.meals[slot].outcome,
        items: entry.meals[slot].outcome === 'SKIPPED' ? [] : entry.meals[slot].items.map(foodInput),
      }))
      const waterEntries = entry.water.map(quantityMl => ({ quantityMl }))
      return journalApi.save(date, { meals, waterEntries, revisionReason: entry.revisionReason.trim() || undefined })
    },
    onSuccess: saved => {
      updateCache(saved)
      setEditingMeal(null)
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

  const busy = save.isPending || submit.isPending
  const data = query.data
  const selectedLabel = MEAL_SLOTS.find(({ slot }) => slot === selectedSlot)?.label ?? 'Bữa ăn'
  const waterMl = draft?.water.reduce((sum, received) => sum + received, 0) ?? 0
  return (
    <section className="journal-page">
      <header className="journal-header">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">Nhật ký ăn uống &amp; nước</h1>
          {data && !query.isError && <div className="journal-day-state">
            <StatusBadge label={data.state === 'SUBMITTED' ? 'Đã gửi' : 'Bản nháp'} tone={data.state === 'SUBMITTED' ? 'success' : 'info'} />
            <span>{data.editable ? 'Còn hạn sửa 48h' : 'Đã hết hạn tự sửa'}</span>
            {dirty && <strong>Có thay đổi chưa lưu</strong>}
          </div>}
        </div>
        <div className="journal-date" role="group" aria-label="Ngày nhật ký">
          <Button type="button" variant="outline" disabled={busy} aria-label="Ngày trước" onClick={() => chooseDate(shiftDay(date, -1))}><ChevronLeft size={18} aria-hidden="true" /></Button>
          <label>
            <input aria-label="Chọn ngày nhật ký" type="date" value={date} disabled={busy}
              onChange={event => chooseDate(shiftDay(event.target.value))} />
          </label>
          <Button type="button" variant="outline" disabled={busy || date >= today} aria-label="Ngày sau" onClick={() => chooseDate(shiftDay(date, 1))}><ChevronRight size={18} aria-hidden="true" /></Button>
          {date !== today && <Button type="button" variant="outline" disabled={busy} onClick={() => chooseDate(today)}>Hôm nay</Button>}
        </div>
      </header>
      {query.isPending ? <LoadingState /> : query.error instanceof ApiError && query.error.response.status === 403 ? <ForbiddenState home="/patient" />
        : query.isError || !data || !draft ? <ErrorState message="Chưa tải được nhật ký dinh dưỡng." onRetry={() => void query.refetch()} />
          : (
            <>
              {data.calorieAssessment?.state === 'YELLOW' && (
                <div className="grid gap-1.5 rounded-lg border border-[#fcd34d] bg-[#fef3c7] p-4" role="alert">
                  <p className="text-sm font-semibold text-ink">Năng lượng lệch {data.calorieAssessment.deviationPercent ?? 0}% so với mục tiêu</p>
                  <p className="text-xs text-muted-foreground">Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa</p>
                </div>
              )}
              {!data.editable && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-paper p-4">
                  <p className="flex items-center gap-2 text-sm text-quiet"><Clock size={18} aria-hidden="true" /> Bác sĩ có thể xem xét các thay đổi sau 48 giờ.</p>
                  <Button asChild variant="outline"><Link to="/patient/corrections">Gửi yêu cầu hiệu chỉnh</Link></Button>
                </div>
              )}
              <fieldset disabled={busy} className="journal-board" aria-labelledby="journal-board-title">
                  <div className="journal-timeline">
                    <div className="journal-timeline__heading">
                      <h2 id="journal-board-title">Bữa ăn trong ngày</h2>
                      <div className="journal-timeline__progress">
                        <span>{data.meals.length} / {MEAL_SLOTS.length} bữa đã ghi</span>
                        <span className="journal-timeline__segments" aria-hidden="true">
                          {MEAL_SLOTS.map(({ slot }) => <i key={slot} data-filled={data.meals.some(meal => meal.slot === slot) || undefined} />)}
                        </span>
                      </div>
                    </div>
                    <MealArc selected={selectedSlot} select={slot => {
                      if (slot === selectedSlot) return
                      setEditingMeal(null)
                      setSearch({ date, slot }, { replace: true, preventScrollReset: true })
                    }} recorded={new Map(data.meals.map(({ slot, outcome }) => [slot, outcome]))} />
                  </div>
                  <div id="meal-arc-detail" className="journal-detail">
                    {data.editable && editingMeal === editKey ? (
                      <MealEditor key={editKey} slot={selectedSlot} label={selectedLabel} meal={draft.meals[selectedSlot]}
                        onDone={() => {
                          setEditingMeal(null)
                          window.requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('#meal-arc-detail button')?.focus({ preventScroll: true }))
                        }}
                        onChange={meal => updateDraft({ ...draft, meals: { ...draft.meals, [selectedSlot]: meal } })} />
                    ) : (
                      <MealSummary slot={selectedSlot} label={selectedLabel} meal={draft.meals[selectedSlot]} canEdit={data.editable}
                        onEdit={() => {
                          const meal = draft.meals[selectedSlot]
                          if (!meal.enabled) updateDraft({ ...draft, meals: { ...draft.meals, [selectedSlot]: { ...meal, enabled: true } } })
                          setEditingMeal(editKey)
                        }} />
                    )}
                  </div>
              </fieldset>
              <div className="journal-rollup">
                  <section className="journal-nutrition">
                    <h2>Tổng hợp dinh dưỡng ngày</h2>
                    <EnergyCounter value={data.totalKcal} target={data.targetKcal} />
                    <dl className="journal-nutrition__macros">
                      {[['Đạm', data.proteinG], ['Tinh bột', data.carbG], ['Chất béo', data.fatG]].map(([label, value]) => (
                        <div key={label}>
                          <dt>{label}</dt>
                          <dd>{typeof value === 'number' ? `${number.format(value)} g` : '—'}</dd>
                        </div>
                      ))}
                    </dl>
                    {dirty && <p className="text-sm text-quiet">Dinh dưỡng trong ngày cập nhật sau khi lưu.</p>}
                  </section>
                  <section className="health-hydration journal-water">
                    <div className="health-hydration__info">
                      <h2>Nước uống</h2>
                      <output aria-label="Lượng nước đã ghi">{number.format(waterMl)} <span>ml</span></output>
                      <p>{draft.water.length} lần ghi</p>
                    </div>
                    <InteractiveWaterGlass currentMl={waterMl} useAsScale />
                    {data.editable && (
                      <div className="health-hydration__actions">
                        <Button disabled={busy} onClick={() => updateDraft({ ...draft, water: [...draft.water, 250] })}>Thêm 250 ml</Button>
                        <Button variant="ghost" disabled={busy || draft.water.length === 0} onClick={() => updateDraft({ ...draft, water: draft.water.slice(0, -1) })}>Bỏ lần uống cuối</Button>
                      </div>
                    )}
                  </section>
              </div>
              {(data.editable || formError) && (
                <div className="journal-actions">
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
                          <Button disabled={busy || !dirty} onClick={() => save.mutate(draft)}>{save.isPending ? 'Đang lưu…' : 'Lưu nhật ký'}</Button>
                          {data.state !== 'SUBMITTED' && (data.missingSlots.length > 0 ? (
                            <ConfirmDialog trigger={<Button variant="outline" disabled={busy || dirty}>Gửi nhật ký ngày</Button>}
                              title="Vẫn còn bữa chưa ghi nhận" description={`Còn ${data.missingSlots.length} bữa chưa ghi. Bạn muốn gửi nhật ký ngày này?`}
                              confirmLabel="Xác nhận gửi" onConfirm={() => submit.mutate(true)} />
                          ) : (
                            <Button variant="outline" disabled={busy || dirty} onClick={() => submit.mutate(false)}>Gửi nhật ký ngày</Button>
                          ))}
                        </div>
                      </>
                    )}
                </div>
              )}
            </>
          )}
    </section>
  )
}
