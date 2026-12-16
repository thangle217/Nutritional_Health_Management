import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Clock, Droplets, Plus, Send, Utensils } from 'lucide-react'
import { Link } from 'react-router'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { StatusBadge } from '@/components/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { InteractiveWaterGlass } from '@/components/VitalWidgets'
import { ApiError } from '@/services/apiClient'
import { journalApi, MEAL_SLOTS, todayVietnamIso } from './api'
import type { MealInput, MealOutcome, MealSlot } from './api'

interface SlotDraft {
  enabled: boolean
  outcome: MealOutcome
  foodName: string
  quantity: string
  unit: string
  kcal: string
}

function defaultDrafts(): Record<MealSlot, SlotDraft> {
  const map = {} as Record<MealSlot, SlotDraft>
  for (const { slot } of MEAL_SLOTS) {
    map[slot] = { enabled: false, outcome: 'AS_PLANNED', foodName: '', quantity: '1', unit: 'phần', kcal: '' }
  }
  return map
}

function formatDateVi(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso
}

function formatPercent(val: number | null | undefined) {
  return Number(val ?? 0).toFixed(1).replace(/\.0$/, '')
}

export function JournalPage() {
  const [date, setDate] = useState(todayVietnamIso)
  const [drafts, setDrafts] = useState<Record<MealSlot, SlotDraft>>(defaultDrafts)
  const [waterMl, setWaterMl] = useState(500)
  const [revisionReason, setRevisionReason] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const toast = useToast()
  const qc = useQueryClient()

  const query = useQuery({
    queryKey: ['journal', date],
    queryFn: async () => {
      const data = await journalApi.getByDate(date)
      const next = defaultDrafts()
      for (const meal of data.meals) {
        const first = meal.items[0]
        next[meal.slot] = {
          enabled: true,
          outcome: meal.outcome,
          foodName: first?.foodName ?? '',
          quantity: first ? String(first.quantity) : '1',
          unit: first?.unit ?? 'phần',
          kcal: first?.kcal != null ? String(first.kcal) : '',
        }
      }
      setDrafts(next)
      setWaterMl(data.totalWaterMl || 0)
      return data
    },
    refetchOnWindowFocus: false,
  })

  function buildPayload() {
    const meals: MealInput[] = MEAL_SLOTS.filter(({ slot }) => drafts[slot].enabled).map(({ slot }) => {
      const d = drafts[slot]
      const items = d.outcome === 'SKIPPED' || !d.foodName.trim()
        ? []
        : [{
            foodName: d.foodName.trim(),
            quantity: Math.max(0.1, Number(d.quantity) || 1),
            unit: d.unit.trim() || 'phần',
            kcal: d.kcal.trim() ? Number(d.kcal) : null,
          }]
      return { slot, outcome: d.outcome, items }
    })
    const waterEntries = waterMl > 0 ? [{ quantityMl: Math.round(waterMl) }] : []
    return { meals, waterEntries, revisionReason: revisionReason || undefined }
  }

  const saveMutation = useMutation({
    onMutate: () => setFormError(null),
    mutationFn: () => journalApi.save(date, buildPayload()),
    onSuccess: () => {
      setFormError(null)
      toast('Đã lưu nhật ký dinh dưỡng.')
      void qc.invalidateQueries({ queryKey: ['journal', date] })
      void qc.invalidateQueries({ queryKey: ['journal-today-summary'] })
      void qc.invalidateQueries({ queryKey: ['patient-progress'] })
    },
    onError: (err) => setFormError(err instanceof ApiError ? err.message : 'Không thể lưu nhật ký.'),
  })

  const submitMutation = useMutation({
    onMutate: () => setFormError(null),
    mutationFn: async (confirmMissing: boolean) => {
      const payload = buildPayload()
      await journalApi.save(date, payload)
      return journalApi.submit(date, confirmMissing)
    },
    onSuccess: (res) => {
      setFormError(null)
      toast(res.yellowAlertTriggered
        ? 'Đã gửi nhật ký ngày. Hệ thống ghi nhận cảnh báo Vàng lệch Calo > 15%.'
        : 'Đã gửi nhật ký ngày thành công.')
      void qc.invalidateQueries({ queryKey: ['journal', date] })
      void qc.invalidateQueries({ queryKey: ['journal-today-summary'] })
      void qc.invalidateQueries({ queryKey: ['patient-progress'] })
    },
    onError: (err) => setFormError(err instanceof ApiError ? err.message : 'Không thể gửi nhật ký.'),
  })

  if (query.isPending) return <LoadingState />
  if (query.error instanceof ApiError && query.error.response.status === 403) return <ForbiddenState home="/patient" />
  if (query.isError) return <ErrorState message="Chưa tải được nhật ký dinh dưỡng." onRetry={() => void query.refetch()} />

  const data = query.data
  const isYellow = data.calorieAssessment?.state === 'YELLOW'

  return (
    <section className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-paper p-5">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">Nhật ký ăn uống &amp; nước (Hạn 48 giờ)</h1>
          <p className="mt-1 text-sm text-quiet">
            Ghi nhận 6 bữa theo giờ Việt Nam.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            aria-label="Chọn ngày nhật ký"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="min-h-11 rounded-xl border border-input bg-cream px-3 text-sm font-semibold text-ink transition-colors focus:border-pine focus:bg-paper"
          />
          <StatusBadge
            label={data.state === 'SUBMITTED' ? 'Đã gửi' : 'Bản nháp'}
            tone={data.state === 'SUBMITTED' ? 'success' : 'info'}
          />
          <StatusBadge
            label={data.editable ? 'Còn hạn sửa 48h' : 'Đã quá hạn 48h'}
            tone={data.editable ? 'info' : 'warning'}
          />
        </div>
      </div>

      {isYellow && (
        <div className="grid gap-1.5 rounded-2xl border border-[#fcd34d] bg-[#fef3c7] p-4" role="alert">
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge label="Cảnh báo Vàng > 15% Calo" tone="warning" />
            <p className="text-sm font-medium text-ink">
              Lệch {formatPercent(data.calorieAssessment?.deviationPercent)}% so với mục tiêu ({data.totalKcal ?? 0} / {data.targetKcal ?? 0} kcal).
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa
          </p>
        </div>
      )}

      {!data.editable && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-4">
          <div className="flex items-center gap-2 text-sm text-quiet">
            <Clock size={18} aria-hidden="true" />
            <span>Nhật ký ngày {formatDateVi(date)} đã quá hạn 48 giờ tự chỉnh sửa. Bạn có thể gửi yêu cầu hiệu chỉnh để bác sĩ duyệt.</span>
          </div>
          <Button asChild variant="outline">
            <Link to="/patient/corrections">Gửi yêu cầu hiệu chỉnh</Link>
          </Button>
        </div>
      )}

      {formError && <p className="form-error" role="alert">{formError}</p>}

      <div className="grid gap-6 lg:grid-cols-[1.5fr_0.9fr]">
        <div className="grid gap-3">
          {MEAL_SLOTS.map(({ slot, label }) => {
            const d = drafts[slot]
            return (
              <div key={slot} className="rounded-2xl border border-line bg-paper p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 font-bold">
                    <input
                      type="checkbox"
                      checked={d.enabled}
                      disabled={!data.editable}
                      onChange={(e) => setDrafts(prev => ({ ...prev, [slot]: { ...prev[slot], enabled: e.target.checked } }))}
                    />
                    <Utensils size={16} aria-hidden="true" />
                    {label}
                  </label>
                  {d.enabled && (
                    <select
                      aria-label={`Trạng thái ${label}`}
                      value={d.outcome}
                      disabled={!data.editable}
                      onChange={(e) => setDrafts(prev => ({ ...prev, [slot]: { ...prev[slot], outcome: e.target.value as MealOutcome } }))}
                      className="rounded-lg border border-input bg-cream px-2.5 py-1.5 text-sm font-semibold text-ink transition-colors focus:border-pine focus:bg-paper"
                    >
                      <option value="AS_PLANNED">Đúng thực đơn</option>
                      <option value="DIFFERENT">Ăn khác thực đơn</option>
                      <option value="SKIPPED">Bỏ bữa</option>
                    </select>
                  )}
                </div>
                {d.enabled && d.outcome !== 'SKIPPED' && (
                  <div className="mt-3 grid gap-2 sm:grid-cols-4">
                    <input
                      placeholder="Tên món ăn"
                      value={d.foodName}
                      disabled={!data.editable}
                      onChange={(e) => setDrafts(prev => ({ ...prev, [slot]: { ...prev[slot], foodName: e.target.value } }))}
                      className="rounded-lg border border-input bg-cream px-3 py-2 text-sm text-ink transition-colors focus:border-pine focus:bg-paper sm:col-span-2"
                    />
                    <input
                      placeholder="Số lượng"
                      type="number"
                      step="0.5"
                      min="0.1"
                      value={d.quantity}
                      disabled={!data.editable}
                      onChange={(e) => setDrafts(prev => ({ ...prev, [slot]: { ...prev[slot], quantity: e.target.value } }))}
                      className="rounded-lg border border-input bg-cream px-3 py-2 text-sm text-ink transition-colors focus:border-pine focus:bg-paper"
                    />
                    <input
                      placeholder="Kcal"
                      type="number"
                      min="0"
                      value={d.kcal}
                      disabled={!data.editable}
                      onChange={(e) => setDrafts(prev => ({ ...prev, [slot]: { ...prev[slot], kcal: e.target.value } }))}
                      className="rounded-lg border border-input bg-cream px-3 py-2 text-sm text-ink transition-colors focus:border-pine focus:bg-paper"
                    />
                  </div>
                )}
              </div>
            )
          })}
        </div>

        <aside className="grid content-start gap-4">
          <div className="rounded-2xl border border-line bg-paper p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-bold text-ink"><Droplets size={18} /> Lượng nước uống (ml)</h2>
              <span className="text-sm font-extrabold text-pine tabular-nums">{waterMl} ml</span>
            </div>
            <div className="my-3 flex justify-center">
              <InteractiveWaterGlass currentMl={waterMl} goalMl={2000} />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button variant="outline" disabled={!data.editable} onClick={() => setWaterMl(v => v + 250)}>
                <Plus size={16} /> +250 ml
              </Button>
              <Button variant="outline" disabled={!data.editable} onClick={() => setWaterMl(v => Math.max(0, v - 250))}>
                -250 ml
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-paper p-5 grid gap-3">
            <h2 className="text-lg font-bold text-ink">Tổng hợp dinh dưỡng ngày</h2>
            <p className="text-sm text-quiet">Tổng Calo: <strong className="text-ink">{data.totalKcal != null ? `${data.totalKcal} kcal` : 'Chưa có'}</strong> {data.targetKcal ? `/ Mục tiêu ${data.targetKcal} kcal` : ''}</p>
            <p className="text-sm text-quiet">Lượng nước: <strong className="text-ink">{waterMl} ml</strong> / Mục tiêu 2000 ml</p>
            <p className="text-sm text-quiet">Bữa đã ghi: <strong className="text-ink">{data.meals.length} / 6</strong></p>
            {data.state === 'SUBMITTED' && data.editable && (
              <input
                placeholder="Lý do chỉnh sửa trong hạn 48h..."
                value={revisionReason}
                onChange={(e) => setRevisionReason(e.target.value)}
                className="rounded-xl border border-input bg-cream px-3 py-2 text-sm text-ink transition-colors focus:border-pine focus:bg-paper"
              />
            )}
            <div className="flex flex-wrap gap-2">
              <Button disabled={!data.editable || saveMutation.isPending} onClick={() => saveMutation.mutate()}>
                Lưu nhật ký
              </Button>
              {data.missingSlots.length > 0 ? (
                <ConfirmDialog
                  trigger={
                    <Button variant="outline" disabled={!data.editable || submitMutation.isPending}>
                      <Send size={16} /> Gửi nhật ký ngày
                    </Button>
                  }
                  title="Vẫn còn bữa chưa ghi nhận"
                  description={`Còn ${data.missingSlots.length} khung bữa chưa nhập. Bạn có chắc chắn muốn chốt gửi nhật ký ngày ${formatDateVi(date)}?`}
                  confirmLabel="Xác nhận gửi"
                  onConfirm={() => submitMutation.mutate(true)}
                />
              ) : (
                <Button variant="outline" disabled={!data.editable || submitMutation.isPending} onClick={() => submitMutation.mutate(false)}>
                  <Send size={16} /> Gửi nhật ký ngày
                </Button>
              )}
            </div>
          </div>
        </aside>
      </div>
    </section>
  )
}
