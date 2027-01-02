import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/app/authContext'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FoodCombobox, type FoodComboboxOption } from '@/components/shared/FoodCombobox'
import { StatusBadge } from '@/components/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { apiClient, ApiError } from '@/services/apiClient'
import { calculateFoodNutrition, formatUnitLabel, getAllowedFoodUnits, type CalculableFood } from '@/utils/nutritionCalc'

interface TemplateItem {
  id: string
  templateVersionId: string
  dayOffset: number
  slot: string
  foodVersionId: string
  foodName: string
  quantity: number
  unit: string
}

interface Template {
  id: string
  templateId: string
  versionNo: number
  name: string
  status: string
  reviewNote?: string | null
  items?: TemplateItem[]
}

const SLOT_LABELS: Record<string, string> = {
  BREAKFAST: 'Bữa sáng',
  AM_SNACK: 'Phụ sáng',
  LUNCH: 'Bữa trưa',
  PM_SNACK: 'Phụ chiều',
  DINNER: 'Bữa tối',
  EVENING_SNACK: 'Phụ tối',
}

const TEMPLATE_STATUS_LABELS: Record<string, string> = {
  IN_REVIEW: 'Chờ duyệt',
  PUBLISHED: 'Đã công bố',
  REJECTED: 'Từ chối',
  DRAFT: 'Bản nháp',
}

const fieldInput =
  'min-h-11 w-full min-w-0 truncate rounded-xl border border-input bg-cream px-3 text-sm font-medium text-ink transition-colors focus:border-pine focus:bg-paper'

const message = (e: unknown) => (e ? (e as Error).message : '')

export function TemplatesPage() {
  const { user } = useAuth()
  const toast = useToast()
  const client = useQueryClient()

  const [statusFilter, setStatusFilter] = useState('')
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [versionId, setVersionId] = useState('')
  const [dayNumber, setDayNumber] = useState('1')
  const [slot, setSlot] = useState('BREAKFAST')
  const [foodVersionId, setFoodVersionId] = useState('')
  const [quantity, setQuantity] = useState('100')
  const [unit, setUnit] = useState('G')
  const [formError, setFormError] = useState<string | null>(null)
  const [itemError, setItemError] = useState<string | null>(null)
  const [reviewError, setReviewError] = useState<string | null>(null)

  const query = useQuery({
    queryKey: ['templates', statusFilter],
    queryFn: () =>
      apiClient<Template[]>(
        statusFilter ? `/meal-plan-templates?status=${encodeURIComponent(statusFilter)}` : '/meal-plan-templates',
      ),
  })

  const foods = useQuery({
    queryKey: ['template-foods'],
    queryFn: () => apiClient<CalculableFood[]>('/foods'),
  })

  const create = useMutation({
    onMutate: () => setFormError(null),
    mutationFn: () => apiClient<{ id: string }>('/meal-plan-templates', { method: 'POST', body: { name: name.trim() } }),
    onSuccess: d => {
      setFormError(null)
      setName('')
      setVersionId(d.id)
      toast('Đã tạo thực đơn mẫu mới. Bạn có thể thêm món ăn vào mẫu.')
      void client.invalidateQueries({ queryKey: ['templates'] })
    },
    onError: err => setFormError(message(err)),
  })

  const addItem = useMutation({
    onMutate: () => setItemError(null),
    mutationFn: (payload: { dayOffset: number; quantity: number; unit: string }) =>
      apiClient(`/meal-plan-templates/${versionId}/items`, {
        method: 'POST',
        body: {
          dayOffset: payload.dayOffset,
          slot,
          foodVersionId,
          quantity: payload.quantity,
          unit: payload.unit,
        },
      }),
    onSuccess: () => {
      setItemError(null)
      toast('Đã thêm món vào thực đơn mẫu.')
      void client.invalidateQueries({ queryKey: ['templates'] })
    },
    onError: err => setItemError(message(err)),
  })

  const deleteItem = useMutation({
    onMutate: () => setItemError(null),
    mutationFn: ({ tplVersionId, itemId }: { tplVersionId: string; itemId: string }) =>
      apiClient(`/meal-plan-templates/${tplVersionId}/items/${itemId}`, { method: 'DELETE' }),
    onSuccess: () => {
      setItemError(null)
      toast('Đã xóa món khỏi thực đơn mẫu.')
      void client.invalidateQueries({ queryKey: ['templates'] })
    },
    onError: err => setItemError(message(err)),
  })

  const review = useMutation({
    onMutate: () => setReviewError(null),
    mutationFn: ({ id, result }: { id: string; result: string }) =>
      apiClient(`/meal-plan-templates/${id}/review`, {
        method: 'POST',
        body: { result, note: note.trim() },
      }),
    onSuccess: (_d, vars) => {
      setReviewError(null)
      toast(vars.result === 'PUBLISHED' ? 'Đã duyệt công bố thực đơn mẫu.' : 'Đã từ chối thực đơn mẫu.')
      void client.invalidateQueries({ queryKey: ['templates'] })
    },
    onError: err => setReviewError(message(err)),
  })

  if (query.isLoading) return <LoadingState />
  if (query.error instanceof ApiError && query.error.response.status === 403) return <ForbiddenState />
  if (query.error) return <ErrorState message={message(query.error)} onRetry={() => void query.refetch()} />

  const rows = query.data ?? []
  const editableTemplates = rows.filter(r => r.status === 'IN_REVIEW')
  const allFoods = foods.data ?? []
  const foodById = new Map(allFoods.map(f => [f.id, f]))
  const foodOptions: FoodComboboxOption[] = allFoods.map(f => ({
    id: f.id,
    name: f.name,
    meta: f.kcal != null ? `${Math.round(Number(f.kcal))} kcal / ${Number(f.baseQuantity ?? 100)} ${formatUnitLabel(String(f.baseUnit ?? 'G'))}` : undefined,
  }))
  const selectedFood = foodById.get(foodVersionId)
  const allowedUnits = getAllowedFoodUnits(selectedFood)
  const previewNutrition = calculateFoodNutrition(selectedFood, Number(quantity), unit)
  const mutationError = formError

  return (
    <section className="grid gap-5">
      <header className="portal-banner">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">Thực đơn mẫu</h1>
          <p className="text-sm text-quiet">Thiết lập lộ trình mẫu từ Ngày 1 đến Ngày 30, theo 6 khung bữa trong ngày.</p>
        </div>
        <select
          aria-label="Lọc trạng thái thực đơn mẫu"
          className="min-h-10 rounded-xl border border-input bg-cream px-3 text-sm font-semibold text-ink"
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="">Chờ duyệt &amp; Đã công bố</option>
          <option value="IN_REVIEW">Chờ duyệt</option>
          <option value="PUBLISHED">Đã công bố</option>
          <option value="REJECTED">Đã từ chối</option>
        </select>
      </header>

      {(user?.role === 'DOCTOR' || user?.role === 'HEAD_DOCTOR') && (
        <form
          noValidate
          className="feature-card flex flex-wrap items-end gap-3"
          onSubmit={e => {
            e.preventDefault()
            if (!name.trim()) {
              setFormError('Vui lòng nhập tên thực đơn mẫu.')
              return
            }
            setFormError(null)
            create.mutate()
          }}
        >
          <div className="form-field flex-1 min-w-[240px]">
            <label htmlFor="tpl-name">Tên thực đơn mẫu mới</label>
            <input
              id="tpl-name"
              placeholder="Ví dụ: Thực đơn kiểm soát đường huyết 1800 kcal"
              value={name}
              onChange={e => setName(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={create.isPending}>Tạo bản nháp</Button>
          {mutationError && <p className="form-error w-full" role="alert">{mutationError}</p>}
        </form>
      )}

      {(versionId || editableTemplates.length > 0) && (user?.role === 'DOCTOR' || user?.role === 'HEAD_DOCTOR') && (
        <section className="feature-card grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-ink">Thêm món vào thực đơn mẫu</h2>
            <select
              aria-label="Chọn thực đơn mẫu cần thêm món"
              className="min-h-10 rounded-xl border border-input bg-cream px-3 text-sm font-semibold text-ink"
              value={versionId}
              onChange={e => setVersionId(e.target.value)}
            >
              <option value="">-- Chọn mẫu đang chờ duyệt --</option>
              {editableTemplates.map(t => (
                <option key={t.id} value={t.id}>{t.name} (v{t.versionNo})</option>
              ))}
            </select>
          </div>
          {versionId && (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                <div className="form-field">
                  <label htmlFor="tpl-day">Ngày thứ (1–30)</label>
                  <input
                    id="tpl-day"
                    type="number"
                    min="1"
                    max="30"
                    value={dayNumber}
                    onChange={e => setDayNumber(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="tpl-slot">Khung bữa</label>
                  <select id="tpl-slot" className={fieldInput} value={slot} onChange={e => setSlot(e.target.value)}>
                    {Object.entries(SLOT_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>{label}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field lg:col-span-2">
                  <label htmlFor="tpl-food">Tìm &amp; chọn món ăn</label>
                  <FoodCombobox
                    id="tpl-food"
                    ariaLabel="Món ăn"
                    options={foodOptions}
                    value={foodVersionId}
                    placeholder={`Gõ tên món để tìm và chọn (${foodOptions.length} món)...`}
                    onChange={nextId => {
                      setFoodVersionId(nextId)
                      const selected = foodById.get(nextId)
                      if (selected?.baseUnit) {
                        setUnit(String(selected.baseUnit).trim().toUpperCase())
                      }
                    }}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="tpl-qty">Số lượng</label>
                  <input id="tpl-qty" type="number" min="0.1" step="any" value={quantity} onChange={e => setQuantity(e.target.value)} />
                </div>
                <div className="form-field">
                  <label htmlFor="tpl-unit">Đơn vị</label>
                  <select id="tpl-unit" className={fieldInput} value={allowedUnits.find(u => u.value.toLowerCase() === unit.toLowerCase())?.value ?? (allowedUnits[0]?.value ?? unit)} onChange={e => setUnit(e.target.value)}>
                    {allowedUnits.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              {selectedFood && previewNutrition.kcal != null && (
                <p className="rounded-xl border border-pine/25 bg-mint-soft/50 px-3 py-2 text-xs font-semibold text-ink tabular-nums">
                  Dự tính dinh dưỡng:{' '}
                  <strong className="text-pine">≈ {previewNutrition.kcal} kcal</strong>
                  {previewNutrition.proteinG != null && <> · Đạm {previewNutrition.proteinG}g</>}
                  {previewNutrition.carbG != null && <> · Tinh bột {previewNutrition.carbG}g</>}
                  {previewNutrition.sugarG != null && <> · Đường {previewNutrition.sugarG}g</>}
                  {previewNutrition.fatG != null && <> · Béo {previewNutrition.fatG}g</>}
                  {previewNutrition.sodiumMg != null && <> · Natri {previewNutrition.sodiumMg} mg</>}
                </p>
              )}
              {foods.isPending && <p className="text-xs text-quiet" role="status">Đang tải danh sách món ăn…</p>}
              {foods.isError && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900" role="alert">
                  <span>Không tải được danh sách món ăn để thêm vào thực đơn.</span>
                  <Button type="button" variant="outline" className="min-h-8 px-2.5 py-1 text-xs" onClick={() => void foods.refetch()}>
                    Thử lại
                  </Button>
                </div>
              )}
              {!foods.isPending && !foods.isError && (foods.data ?? []).length === 0 && (
                <p className="text-xs text-quiet">Chưa có món đã công bố để thêm vào thực đơn mẫu.</p>
              )}
              {itemError && <p className="form-error" role="alert">{itemError}</p>}
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  disabled={!foodVersionId || addItem.isPending || foods.isPending || foods.isError}
                  onClick={() => {
                    const dayNum = Number(dayNumber)
                    const qtyNum = Number(quantity)
                    const cleanUnit = unit.trim().toUpperCase()
                    if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 30) {
                      setItemError('Ngày thứ phải là số nguyên từ 1 đến 30.')
                      return
                    }
                    if (!foodVersionId) {
                      setItemError('Vui lòng chọn món ăn cần thêm.')
                      return
                    }
                    if (!quantity.trim() || !Number.isFinite(qtyNum) || qtyNum <= 0) {
                      setItemError('Số lượng phải là số lớn hơn 0.')
                      return
                    }
                    if (!cleanUnit) {
                      setItemError('Vui lòng nhập đơn vị tính (ví dụ: G, ML).')
                      return
                    }
                    setItemError(null)
                    addItem.mutate({ dayOffset: dayNum - 1, quantity: qtyNum, unit: cleanUnit })
                  }}
                >
                  {addItem.isPending ? 'Đang thêm món…' : 'Thêm món'}
                </Button>
                {!foodVersionId && <span className="text-xs text-quiet">Chọn một món ăn ở trên để bật nút Thêm món.</span>}
              </div>
            </>
          )}
        </section>
      )}

      {user?.role === 'HEAD_DOCTOR' && editableTemplates.length > 0 && (
        <div className="form-field rounded-2xl border border-line bg-paper p-4">
          <label htmlFor="tpl-review-note">Ghi chú duyệt (bắt buộc khi từ chối)</label>
          <input
            id="tpl-review-note"
            placeholder="Nhập nhận xét hoặc lý do từ chối thực đơn mẫu..."
            value={note}
            onChange={e => setNote(e.target.value)}
          />
        </div>
      )}

      {reviewError && <p className="form-error" role="alert">{reviewError}</p>}

      {rows.length === 0 ? (
        <EmptyState message="Chưa có thực đơn mẫu phù hợp." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {rows.map(row => {
            const items = row.items ?? []
            return (
              <article className="feature-card grid gap-3" key={row.id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-ink">{row.name}</h2>
                    <p className="text-xs text-quiet">Phiên bản v{row.versionNo} · {items.length} món đã cấu hình</p>
                  </div>
                  <StatusBadge
                    label={TEMPLATE_STATUS_LABELS[row.status] ?? row.status}
                    tone={row.status === 'PUBLISHED' ? 'success' : row.status === 'REJECTED' ? 'danger' : 'warning'}
                  />
                </div>

                {items.length === 0 ? (
                  <p className="text-xs text-quiet">Chưa có món ăn nào trong thực đơn mẫu này.</p>
                ) : (
                  <ul className="grid gap-1.5 rounded-xl border border-line bg-cream-soft p-3 text-xs text-ink">
                    {items.map(it => (
                      <li key={it.id} className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <strong>Ngày {it.dayOffset + 1} · {SLOT_LABELS[it.slot] ?? it.slot}:</strong> {it.foodName}
                        </span>
                        <span className="flex items-center gap-2 font-semibold text-pine tabular-nums">
                          <span>{it.quantity} {it.unit.toLowerCase()}</span>
                          {row.status === 'IN_REVIEW' && (
                            <ConfirmDialog
                              trigger={
                                <button
                                  type="button"
                                  className="text-xs font-semibold text-destructive underline"
                                  disabled={deleteItem.isPending}
                                >
                                  Xóa
                                </button>
                              }
                              title={`Xóa món "${it.foodName ?? 'này'}" khỏi thực đơn mẫu?`}
                              description={`Món ăn sẽ bị gỡ khỏi ngày ${it.dayOffset + 1} (${SLOT_LABELS[it.slot] ?? it.slot}) của thực đơn mẫu đang chỉnh sửa.`}
                              confirmLabel="Xóa món"
                              confirmVariant="danger"
                              onConfirm={() => deleteItem.mutate({ tplVersionId: row.id, itemId: it.id })}
                            />
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {row.reviewNote && (
                  <p className="text-xs text-quiet">Ghi chú duyệt: {row.reviewNote}</p>
                )}

                <div className="flex flex-wrap gap-2">
                  {row.status === 'IN_REVIEW' && (
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-9 px-3 py-1.5 text-xs"
                      onClick={() => setVersionId(row.id)}
                    >
                      Thêm món vào mẫu này
                    </Button>
                  )}
                  {user?.role === 'HEAD_DOCTOR' && row.status === 'IN_REVIEW' && (
                    <>
                      <Button type="button" onClick={() => review.mutate({ id: row.id, result: 'PUBLISHED' })}>
                        Duyệt
                      </Button>
                      {note.trim() ? (
                        <ConfirmDialog
                          trigger={<Button type="button" variant="outline">Từ chối</Button>}
                          title="Từ chối thực đơn mẫu?"
                          description="Thực đơn mẫu sẽ chuyển sang trạng thái Từ chối kèm ghi chú của bạn."
                          confirmLabel="Xác nhận từ chối"
                          onConfirm={() => review.mutate({ id: row.id, result: 'REJECTED' })}
                        />
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setReviewError('Vui lòng nhập lý do vào ô Ghi chú duyệt trước khi từ chối.')}
                        >
                          Từ chối
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
