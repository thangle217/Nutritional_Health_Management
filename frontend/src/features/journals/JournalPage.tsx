import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Clock } from 'lucide-react'
import { Link } from 'react-router'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { EnergyCounter } from '@/components/shared/HealthIllustration'
import { InteractiveWaterGlass } from '@/components/shared/WaterGlass'
import { StatusBadge } from '@/components/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import { journalApi, MEAL_SLOTS, todayVietnamIso } from './api'
import type { DailyJournalResponse, JournalItemInput, MealInput, MealOutcome, MealSlot } from './api'
import { MealArc } from './MealArc'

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

function MealEditor({ slot, label, meal, editable, onChange }: {
  slot: MealSlot
  label: string
  meal: MealDraft
  editable: boolean
  onChange: (meal: MealDraft) => void
}) {
  return (
    <section aria-labelledby={`meal-${slot}`} className="grid gap-3 px-3 py-4 sm:px-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h3 className="mr-auto font-bold" id={`meal-${slot}`}>{label}</h3>
        {editable ? (
          <select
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
        ) : (
          <span className="text-sm text-quiet">
            {!meal.enabled ? 'Chưa ghi' : meal.outcome === 'AS_PLANNED' ? 'Đúng thực đơn' : meal.outcome === 'DIFFERENT' ? 'Ăn khác thực đơn' : 'Bỏ bữa'}
          </span>
        )}
      </div>
      {meal.enabled && meal.outcome !== 'SKIPPED' && (
        <>
          {meal.items.map((item, index) => {
            const isCatalog = Boolean(item.original?.foodVersionId)
            const update = (property: 'foodName' | 'quantity' | 'unit' | 'kcal', value: string) =>
              onChange({ ...meal, items: meal.items.map(entry => entry.key === item.key ? { ...entry, [property]: value } : entry) })
            if (!editable) {
              return <p key={item.key} className="text-sm"><strong>{item.foodName}</strong> <span className="text-quiet">· {number.format(Number(item.quantity))} {item.unit}{item.kcal ? ` · ${number.format(Number(item.kcal))} kcal` : ''}</span></p>
            }
            return (
              <div key={item.key} className="rounded-lg bg-cream-soft p-3">
                <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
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
                  <label className="col-span-2 min-w-0 text-sm font-medium md:col-span-1">
                    kcal {isCatalog ? '' : '(nếu biết)'}
                    <input className={field} aria-label={`Năng lượng món ${index + 1}, ${label}`} type={isCatalog ? 'text' : 'number'} min="0" step="any" placeholder={isCatalog ? 'Tự tính khi lưu' : ''} value={isCatalog && String(item.original?.quantity) !== item.quantity ? '' : item.kcal} readOnly={isCatalog} onChange={event => update('kcal', event.target.value)} />
                  </label>
                </div>
                <Button variant="ghost" aria-label={`Bỏ món ${index + 1}, ${label}`} onClick={() => onChange({ ...meal, items: meal.items.filter(entry => entry.key !== item.key) })}>Bỏ món</Button>
              </div>
            )
          })}
          {editable && (
            <Button className="justify-self-start" variant="outline" aria-label={`Thêm món, ${label}`}
              onClick={() => onChange({ ...meal, items: [...meal.items, { key: crypto.randomUUID(), foodName: '', quantity: '1', unit: 'phần', kcal: '' }] })}>
              Thêm món
            </Button>
          )}
        </>
      )}
      {(!meal.enabled || meal.outcome !== 'SKIPPED' && meal.items.length === 0) && (
        <p className="text-sm text-quiet">{meal.enabled ? 'Bữa này chưa có món nào.' : 'Chưa ghi bữa này.'}</p>
      )}
    </section>
  )
}

export function JournalPage() {
  const [date, setDate] = useState(todayVietnamIso)
  const [selectedSlot, setSelectedSlot] = useState<MealSlot>('BREAKFAST')
  const [changes, setChanges] = useState<Record<string, JournalDraft>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const toast = useToast()
  const qc = useQueryClient()
  const query = useQuery({ queryKey: ['journal', date], queryFn: () => journalApi.getByDate(date) })
  const savedDraft = query.data ? toDraft(query.data) : null
  const draft = changes[date] ?? savedDraft
  const dirty = !!changes[date]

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
    <section className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">Nhật ký ăn uống &amp; nước</h1>
          <p className="mt-1 text-sm text-quiet">Chọn ngày để ghi bữa ăn và lượng nước đã uống.</p>
        </div>
        <label className="grid gap-1 text-sm font-semibold">
          Ngày nhật ký
          <input aria-label="Chọn ngày nhật ký" type="date" value={date} disabled={busy}
            onChange={event => { if (event.target.value) { setDate(event.target.value); setFormError(null) } }}
            className="min-h-11 rounded-lg border border-input bg-paper px-3" />
        </label>
      </header>
      {query.isPending ? <LoadingState /> : query.error instanceof ApiError && query.error.response.status === 403 ? <ForbiddenState home="/patient" />
        : query.isError || !data || !draft ? <ErrorState message="Chưa tải được nhật ký dinh dưỡng." onRetry={() => void query.refetch()} />
          : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge label={data.state === 'SUBMITTED' ? 'Đã gửi' : 'Bản nháp'} tone={data.state === 'SUBMITTED' ? 'success' : 'info'} />
                <span className="text-sm text-quiet">{data.editable ? 'Còn hạn sửa 48h' : 'Đã hết hạn tự sửa'}</span>
                {dirty && <span className="text-sm font-semibold text-ink">Có thay đổi chưa lưu</span>}
              </div>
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
              <div className="health-journal-grid">
                <fieldset disabled={busy} className="health-meals">
                  <div className="health-meals__heading">
                    <h2>Bữa ăn trong ngày</h2>
                    <p>Chọn một bữa để xem hoặc ghi món ăn.</p>
                  </div>
                  <MealArc selected={selectedSlot} select={setSelectedSlot} recorded={new Set(data.meals.map(({ slot }) => slot))} />
                  <div id="meal-arc-detail" className="health-meals__detail">
                    <MealEditor key={selectedSlot} slot={selectedSlot} label={selectedLabel}
                      meal={draft.meals[selectedSlot]} editable={data.editable}
                      onChange={meal => updateDraft({ ...draft, meals: { ...draft.meals, [selectedSlot]: meal } })} />
                  </div>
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
                        <Button disabled={busy} onClick={() => updateDraft({ ...draft, water: [...draft.water, 250] })}>Thêm 250 ml</Button>
                        <Button variant="ghost" disabled={busy || draft.water.length === 0} onClick={() => updateDraft({ ...draft, water: draft.water.slice(0, -1) })}>Bỏ lần uống cuối</Button>
                      </div>
                    )}
                  </section>
                  <section className="grid gap-3 rounded-xl border border-line bg-paper p-4 sm:p-5">
                    <h2 className="text-lg font-bold">Tổng hợp dinh dưỡng ngày</h2>
                    <EnergyCounter value={data.totalKcal} target={data.targetKcal} />
                    <p className="text-sm text-quiet">Bữa đã lưu <strong className="text-ink">{data.meals.length} / {MEAL_SLOTS.length}</strong>{dirty && ' · Bộ đếm cập nhật sau khi lưu'}</p>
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
                  </section>
                </aside>
              </div>
            </>
          )}
    </section>
  )
}
