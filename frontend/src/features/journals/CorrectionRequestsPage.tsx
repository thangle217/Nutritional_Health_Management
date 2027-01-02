import { HealthIllustration } from '@/components/shared/HealthIllustration'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/app/authContext'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { StatusBadge } from '@/components/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import { formatDateDMY } from '@/utils/format'
import { journalApi, MEAL_SLOTS, type MealSlot } from './api'

type AdjustmentType = 'NOTE_ONLY' | 'ADD_WATER' | 'ADD_MEAL_ITEM'

const slotLabel = (slot: unknown) => MEAL_SLOTS.find(m => m.slot === slot)?.label ?? String(slot ?? '')

const CORRECTION_STATUS_LABELS: Record<string, string> = {
  OPEN: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
}

export function CorrectionRequestsPage() {
  const { user } = useAuth()
  const isPatient = user?.role === 'PATIENT'
  const toast = useToast()
  const qc = useQueryClient()

  const [journalDate, setJournalDate] = useState('')
  const [patientReason, setPatientReason] = useState('')
  const [proposedNote, setProposedNote] = useState('')
  const [adjustmentType, setAdjustmentType] = useState<AdjustmentType>('NOTE_ONLY')
  const [addWaterMl, setAddWaterMl] = useState('250')
  const [itemSlot, setItemSlot] = useState<MealSlot>('LUNCH')
  const [itemName, setItemName] = useState('')
  const [itemQty, setItemQty] = useState('1')
  const [itemUnit, setItemUnit] = useState('phần')
  const [itemKcal, setItemKcal] = useState('0')
  const [reviewResponses, setReviewResponses] = useState<Record<string, string>>({})
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const query = useQuery({
    queryKey: ['journal-corrections'],
    queryFn: journalApi.listCorrections,
  })

  const createMutation = useMutation({
    mutationFn: () => {
      const proposedChange: Record<string, unknown> = { summary: proposedNote.trim() }
      if (adjustmentType === 'ADD_WATER') {
        proposedChange.addWaterMl = Math.round(Number(addWaterMl))
      } else if (adjustmentType === 'ADD_MEAL_ITEM') {
        proposedChange.addMealItem = {
          slot: itemSlot,
          foodName: itemName.trim(),
          quantity: Number(itemQty),
          unit: itemUnit.trim() || 'phần',
          kcal: Number(itemKcal),
        }
      }
      return journalApi.createCorrection(journalDate, {
        patientReason: patientReason.trim(),
        proposedChange,
      })
    },
    onSuccess: () => {
      setErrorMsg(null)
      setPatientReason('')
      setProposedNote('')
      setAdjustmentType('NOTE_ONLY')
      setAddWaterMl('250')
      setItemName('')
      setItemQty('1')
      setItemUnit('phần')
      setItemKcal('0')
      toast('Đã gửi yêu cầu hiệu chỉnh nhật ký sau 48 giờ.')
      void qc.invalidateQueries({ queryKey: ['journal-corrections'] })
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Không thể gửi yêu cầu hiệu chỉnh.'),
  })

  const reviewMutation = useMutation({
    mutationFn: ({ id, decision, response }: { id: string; decision: 'APPROVED' | 'REJECTED'; response: string }) =>
      journalApi.reviewCorrection(id, { decision, response }),
    onSuccess: () => {
      setErrorMsg(null)
      toast('Đã xử lý yêu cầu hiệu chỉnh.')
      void qc.invalidateQueries({ queryKey: ['journal-corrections'] })
      void qc.invalidateQueries({ queryKey: ['journal'] })
      void qc.invalidateQueries({ queryKey: ['journal-history'] })
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Không thể duyệt yêu cầu.'),
  })

  if (query.isPending) return <LoadingState />
  if (query.error instanceof ApiError && query.error.response.status === 403) return <ForbiddenState />
  if (query.isError) return <ErrorState message="Chưa tải được danh sách yêu cầu hiệu chỉnh." onRetry={() => void query.refetch()} />

  return (
    <section className="grid gap-6">
      <header className="border-b border-line pb-4">
        <h1 className="health-page-title text-2xl font-extrabold">
          {isPatient && <HealthIllustration kind="report" />}
          {isPatient ? 'Yêu cầu hiệu chỉnh nhật ký' : 'Duyệt hiệu chỉnh nhật ký'}
        </h1>
        <p className="mt-1 text-sm text-quiet">
          Dùng cho nhật ký đã hết hạn tự chỉnh sửa 48 giờ.
        </p>
      </header>

      {errorMsg && <p className="form-error" role="alert">{errorMsg}</p>}

      {isPatient && (
        <form
          noValidate
          className="grid gap-3 rounded-2xl border border-line bg-paper p-5"
          onSubmit={(e) => {
            e.preventDefault()
            if (!journalDate) {
              setErrorMsg('Vui lòng chọn ngày nhật ký cần hiệu chỉnh.')
              return
            }
            if (!patientReason.trim()) {
              setErrorMsg('Vui lòng nhập lý do gửi yêu cầu hiệu chỉnh.')
              return
            }
            if (!proposedNote.trim()) {
              setErrorMsg('Vui lòng mô tả nội dung cần sửa.')
              return
            }
            if (adjustmentType === 'ADD_WATER') {
              const mlNum = Number(addWaterMl)
              if (!addWaterMl.trim() || !Number.isFinite(mlNum) || mlNum <= 0) {
                setErrorMsg('Lượng nước cần bổ sung phải là số lớn hơn 0 (ml).')
                return
              }
            }
            if (adjustmentType === 'ADD_MEAL_ITEM') {
              const qtyNum = Number(itemQty)
              const kcalNum = Number(itemKcal)
              if (!itemName.trim()) {
                setErrorMsg('Vui lòng nhập tên món ăn cần bổ sung.')
                return
              }
              if (!itemQty.trim() || !Number.isFinite(qtyNum) || qtyNum <= 0) {
                setErrorMsg('Số lượng món ăn phải lớn hơn 0.')
                return
              }
              if (!itemKcal.trim() || !Number.isFinite(kcalNum) || kcalNum < 0) {
                setErrorMsg('Năng lượng (kcal) phải là số không âm (>= 0).')
                return
              }
            }
            setErrorMsg(null)
            createMutation.mutate()
          }}
        >
          <h2 className="text-lg font-bold">Yêu cầu mới</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-semibold">Ngày nhật ký
            <input
              type="date"
              aria-label="Ngày nhật ký cần hiệu chỉnh"
              value={journalDate}
              onChange={(e) => setJournalDate(e.target.value)}
              className="min-h-11 rounded-xl border border-input bg-cream px-3 text-sm text-ink transition-colors focus:border-pine focus:bg-paper"
            />
            </label>
            <label className="grid gap-1 text-sm font-semibold">Lý do
            <input
              value={patientReason}
              onChange={(e) => setPatientReason(e.target.value)}
              className="min-h-11 rounded-xl border border-input bg-cream px-3 text-sm text-ink transition-colors focus:border-pine focus:bg-paper"
            />
            </label>
          </div>
          <label className="grid gap-1 text-sm font-semibold">Loại điều chỉnh
            <select
              value={adjustmentType}
              onChange={(e) => setAdjustmentType(e.target.value as AdjustmentType)}
              className="min-h-11 rounded-xl border border-input bg-cream px-3 text-sm font-medium text-ink transition-colors focus:border-pine focus:bg-paper"
            >
              <option value="NOTE_ONLY">Chỉ ghi chú điều chỉnh</option>
              <option value="ADD_WATER">Bổ sung lượng nước (tự áp dụng khi duyệt)</option>
              <option value="ADD_MEAL_ITEM">Bổ sung món ăn (tự áp dụng khi duyệt)</option>
            </select>
          </label>
          {adjustmentType === 'ADD_WATER' && (
            <label className="grid max-w-xs gap-1 text-sm font-semibold">Lượng nước cần bổ sung (ml)
              <input
                type="number"
                min="1"
                step="50"
                value={addWaterMl}
                onChange={(e) => setAddWaterMl(e.target.value)}
                className="min-h-11 rounded-xl border border-input bg-cream px-3 text-sm text-ink"
              />
            </label>
          )}
          {adjustmentType === 'ADD_MEAL_ITEM' && (
            <div className="grid gap-3 rounded-xl border border-line bg-cream-soft p-3 sm:grid-cols-2 lg:grid-cols-5">
              <label className="grid gap-1 text-sm font-semibold">Khung bữa
                <select
                  value={itemSlot}
                  onChange={(e) => setItemSlot(e.target.value as MealSlot)}
                  className="min-h-11 rounded-xl border border-input bg-paper px-3 text-sm font-medium text-ink"
                >
                  {MEAL_SLOTS.map(s => (
                    <option key={s.slot} value={s.slot}>{s.label}</option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-sm font-semibold sm:col-span-2 lg:col-span-1">Tên món ăn
                <input
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="Ví dụ: Sữa chua ít đường"
                  className="min-h-11 rounded-xl border border-input bg-paper px-3 text-sm text-ink"
                />
              </label>
              <label className="grid gap-1 text-sm font-semibold">Số lượng
                <input
                  type="number"
                  min="0.1"
                  step="any"
                  value={itemQty}
                  onChange={(e) => setItemQty(e.target.value)}
                  className="min-h-11 rounded-xl border border-input bg-paper px-3 text-sm text-ink"
                />
              </label>
              <label className="grid gap-1 text-sm font-semibold">Đơn vị
                <input
                  value={itemUnit}
                  onChange={(e) => setItemUnit(e.target.value)}
                  className="min-h-11 rounded-xl border border-input bg-paper px-3 text-sm text-ink"
                />
              </label>
              <label className="grid gap-1 text-sm font-semibold">Năng lượng (kcal)
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={itemKcal}
                  onChange={(e) => setItemKcal(e.target.value)}
                  className="min-h-11 rounded-xl border border-input bg-paper px-3 text-sm text-ink"
                />
              </label>
            </div>
          )}
          <label className="grid gap-1 text-sm font-semibold">Nội dung cần sửa
          <textarea
            rows={2}
            placeholder="Ví dụ: thêm 250 ml nước vào bữa trưa"
            value={proposedNote}
            onChange={(e) => setProposedNote(e.target.value)}
            className="rounded-lg border border-input bg-cream p-3 text-sm font-normal text-ink transition-colors focus:border-pine focus:bg-paper"
          />
          </label>
          <div>
            <Button type="submit" disabled={createMutation.isPending}>Gửi bác sĩ duyệt</Button>
          </div>
        </form>
      )}

      {query.data.length === 0 ? (
        <EmptyState message="Chưa có yêu cầu hiệu chỉnh nhật ký nào." />
      ) : (
        <div className="grid gap-3">
          {query.data.map(item => (
            <div key={item.id} className="grid gap-3 rounded-2xl border border-line bg-paper p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold">{item.patientName} — Ngày {formatDateDMY(item.journalDate)}</p>
                  <p className="text-sm text-quiet">Lý do: {item.patientReason}</p>
                  {typeof item.proposedChange?.summary === 'string' && item.proposedChange.summary.trim() && (
                    <p className="text-sm text-ink">Nội dung đề xuất: {item.proposedChange.summary}</p>
                  )}
                  {typeof item.proposedChange?.addWaterMl === 'number' && item.proposedChange.addWaterMl > 0 && (
                    <p className="mt-1 inline-block rounded-full bg-mint-soft px-2.5 py-0.5 text-xs font-semibold text-pine">
                      Tự động áp dụng khi duyệt: +{item.proposedChange.addWaterMl} ml nước
                    </p>
                  )}
                  {item.proposedChange?.addMealItem != null && typeof item.proposedChange.addMealItem === 'object' && (() => {
                    const mi = item.proposedChange.addMealItem as Record<string, unknown>
                    return (
                      <p className="mt-1 inline-block rounded-full bg-mint-soft px-2.5 py-0.5 text-xs font-semibold text-pine">
                        Tự động áp dụng khi duyệt: Thêm vào {slotLabel(mi.slot)} — {String(mi.foodName ?? '')} ({String(mi.quantity ?? '')} {String(mi.unit ?? '')}, {String(mi.kcal ?? 0)} kcal)
                      </p>
                    )
                  })()}
                </div>
                <StatusBadge
                  label={CORRECTION_STATUS_LABELS[item.status] ?? item.status}
                  tone={item.status === 'APPROVED' ? 'success' : item.status === 'REJECTED' ? 'danger' : 'warning'}
                />
              </div>
              {item.response && <p className="text-sm text-ink">Phản hồi bác sĩ: {item.response}</p>}
              {!isPatient && item.status === 'OPEN' && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="grid min-w-48 flex-1 gap-1 text-sm font-semibold">
                    Phản hồi cho bệnh nhân
                    <textarea rows={2}
                      value={reviewResponses[item.id] ?? ''}
                      onChange={(e) => setReviewResponses(prev => ({ ...prev, [item.id]: e.target.value }))}
                      className="rounded-lg border border-input bg-cream p-3 text-sm font-normal text-ink transition-colors focus:border-pine focus:bg-paper"
                    />
                  </label>
                  <Button
                    disabled={reviewMutation.isPending}
                    onClick={() => reviewMutation.mutate({
                      id: item.id,
                      decision: 'APPROVED',
                      response: (reviewResponses[item.id] ?? '').trim() || 'Đã duyệt hiệu chỉnh',
                    })}
                  >
                    Duyệt
                  </Button>
                  {(reviewResponses[item.id] ?? '').trim() ? (
                    <ConfirmDialog
                      trigger={
                        <Button variant="danger" disabled={reviewMutation.isPending}>
                          Từ chối
                        </Button>
                      }
                      title="Từ chối yêu cầu sửa nhật ký?"
                      description={`Phản hồi gửi bệnh nhân: "${(reviewResponses[item.id] ?? '').trim()}"`}
                      confirmLabel="Xác nhận từ chối"
                      confirmVariant="danger"
                      onConfirm={() => reviewMutation.mutate({
                        id: item.id,
                        decision: 'REJECTED',
                        response: (reviewResponses[item.id] ?? '').trim(),
                      })}
                    />
                  ) : (
                    <Button
                      variant="danger"
                      disabled={reviewMutation.isPending}
                      onClick={() => {
                        setErrorMsg('Vui lòng nhập phản hồi/lý do vào ô Phản hồi trước khi từ chối yêu cầu hiệu chỉnh.')
                      }}
                    >
                      Từ chối
                    </Button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
