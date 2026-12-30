import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Search, ShieldAlert, Utensils, X } from 'lucide-react'
import { useAuth } from '@/app/authContext'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { CatalogPhoto } from '@/components/shared/CatalogPhoto'
import { foodPhoto } from '@/components/shared/catalogPhotos'
import { StatusBadge } from '@/components/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { apiClient, ApiError } from '@/services/apiClient'
import { useDebounce } from '@/utils/useDebounce'
import { PatientFoodCatalog } from './PatientFoodCatalog'

type Food = Record<string, unknown>
type Group = { id: string; name: string; active: boolean }

const fieldInput =
  'h-11 min-h-11 w-full rounded-xl border border-input bg-cream px-3 py-2 text-sm font-medium text-ink transition-colors focus:border-pine focus:bg-paper'

const REVIEW_STATUS_LABELS: Record<string, string> = {
  PUBLISHED: 'Đã công bố',
  IN_REVIEW: 'Chờ duyệt',
  REJECTED: 'Từ chối',
}

const FOOD_STATUS_LABELS: Record<string, string> = {
  AVAILABLE: 'Đang dùng',
  RESTRICTED: 'Hạn chế',
  SUSPENDED: 'Đình chỉ',
  DRAFT: 'Nháp',
}

const message = (error: unknown) => (error ? (error as Error).message : '')

export function FoodsPage() {
  const { user } = useAuth()
  return user?.role === 'PATIENT' ? <PatientFoodCatalog /> : <StaffFoodsPage />
}

function StaffFoodsPage() {
  const { user } = useAuth()
  const role = user?.role
  const toast = useToast()
  const client = useQueryClient()

  const [q, setQ] = useState('')
  const debouncedQ = useDebounce(q.trim(), 300)
  const [statusFilter, setStatusFilter] = useState(role === 'HEAD_DOCTOR' ? 'IN_REVIEW' : 'PUBLISHED')
  const [groupName, setGroupName] = useState('')
  const [foodName, setFoodName] = useState('')
  const [selectedGroup, setSelectedGroup] = useState('')
  const [baseUnit, setBaseUnit] = useState<'G' | 'ML'>('G')
  const [baseQuantity, setBaseQuantity] = useState('100')
  const [kcal, setKcal] = useState('120')
  const [proteinG, setProteinG] = useState('5')
  const [carbG, setCarbG] = useState('20')
  const [sugarG, setSugarG] = useState('0')
  const [fatG, setFatG] = useState('2')
  const [sodiumMg, setSodiumMg] = useState('45')
  const [note, setNote] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [groupError, setGroupError] = useState<string | null>(null)
  const [reviewError, setReviewError] = useState<string | null>(null)

  const groups = useQuery({
    queryKey: ['food-groups', role],
    queryFn: () => apiClient<Group[]>(role === 'ADMIN' ? '/admin/food-groups' : '/food-groups'),
  })

  const foods = useQuery({
    queryKey: ['foods', debouncedQ, statusFilter],
    queryFn: () =>
      apiClient<Food[]>(`/foods?status=${statusFilter}${debouncedQ ? `&q=${encodeURIComponent(debouncedQ)}` : ''}`),
  })

  const groupMutation = useMutation({
    onMutate: () => setGroupError(null),
    mutationFn: (name: string) => apiClient('/admin/food-groups', { method: 'POST', body: { name } }),
    onSuccess: () => {
      setGroupError(null)
      setGroupName('')
      toast('Đã thêm nhóm thực phẩm mới.')
      void client.invalidateQueries({ queryKey: ['food-groups'] })
    },
    onError: (err) => setGroupError(message(err)),
  })

  const disableGroupMutation = useMutation({
    onMutate: () => setGroupError(null),
    mutationFn: (id: string) => apiClient(`/admin/food-groups/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setGroupError(null)
      toast('Đã ẩn nhóm thực phẩm.')
      void client.invalidateQueries({ queryKey: ['food-groups'] })
    },
    onError: (err) => setGroupError(message(err)),
  })

  const foodMutation = useMutation({
    onMutate: () => setFormError(null),
    mutationFn: (payload: {
      baseQuantity: number
      kcal: number
      proteinG: number
      carbG: number
      sugarG: number
      fatG: number
      sodiumMg: number
    }) =>
      apiClient('/foods', {
        method: 'POST',
        body: {
          foodGroupId: selectedGroup,
          name: foodName.trim(),
          preparation: '',
          baseUnit,
          baseQuantity: payload.baseQuantity,
          kcal: payload.kcal,
          proteinG: payload.proteinG,
          carbG: payload.carbG,
          fatG: payload.fatG,
          fiberG: 0,
          sugarG: payload.sugarG,
          sodiumMg: payload.sodiumMg,
          cholesterolMg: 0,
          glycemicIndex: null,
        },
      }),
    onSuccess: () => {
      setFormError(null)
      setFoodName('')
      setStatusFilter('IN_REVIEW')
      toast('Đã gửi đề xuất món ăn chờ Trưởng khoa duyệt.')
      void client.invalidateQueries({ queryKey: ['foods'] })
    },
    onError: (err) => setFormError(message(err)),
  })

  const review = useMutation({
    onMutate: () => setReviewError(null),
    mutationFn: ({ id, result }: { id: string; result: string }) =>
      apiClient(`/head-doctor/food-versions/${id}/review`, { method: 'POST', body: { result, note } }),
    onSuccess: (_data, vars) => {
      setReviewError(null)
      toast(vars.result === 'PUBLISHED' ? 'Đã duyệt công bố món ăn.' : 'Đã từ chối món ăn.')
      void client.invalidateQueries({ queryKey: ['foods'] })
    },
    onError: (err) => setReviewError(message(err)),
  })

  const changeStatus = useMutation({
    onMutate: () => setReviewError(null),
    mutationFn: ({ id, value }: { id: string; value: string }) =>
      apiClient(`/head-doctor/foods/${id}/status`, {
        method: 'PATCH',
        body: { status: value, reason: value === 'RESTRICTED' ? note.trim() : null },
      }),
    onSuccess: (_data, vars) => {
      setReviewError(null)
      toast(`Đã chuyển trạng thái món sang ${FOOD_STATUS_LABELS[vars.value] ?? vars.value}.`)
      void client.invalidateQueries({ queryKey: ['foods'] })
    },
    onError: (err) => setReviewError(message(err)),
  })

  if (foods.isLoading || groups.isLoading) return <LoadingState />
  if (foods.error instanceof ApiError && foods.error.response.status === 403) return <ForbiddenState />
  if (foods.error) return <ErrorState message={message(foods.error)} onRetry={() => void foods.refetch()} />

  const rows = foods.data ?? []
  const groupList = groups.data ?? []
  const mutationError = formError

  return (
    <section className="grid gap-5">
      <header className="portal-banner">
        <Search aria-hidden="true" className="text-pine" />
        <div className="grid min-w-[220px] flex-1 gap-1">
          <h1 className="text-2xl font-extrabold text-ink">
            {role === 'ADMIN' ? 'Quản lý nhóm thực phẩm & món ăn' : 'Danh mục món ăn'}
          </h1>
          <p className="text-sm text-quiet">Tra cứu và quản trị món ăn, giá trị dinh dưỡng theo vai trò.</p>
        </div>
        <div className="relative w-full sm:w-64">
          <input
            className="min-h-11 w-full rounded-xl border border-input bg-cream px-3 pr-9 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
            placeholder="Tìm món (không cần dấu)..."
            value={q}
            onChange={e => setQ(e.target.value)}
            aria-label="Tìm món ăn"
          />
          {q && (
            <button
              type="button"
              aria-label="Xóa từ khóa tìm kiếm"
              onClick={() => setQ('')}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1 text-quiet transition-colors hover:bg-cream-soft hover:text-ink"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      {role === 'ADMIN' && (
        <div className="grid gap-4 rounded-2xl border border-line bg-paper p-5">
          {groups.isError && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900" role="alert">
              <span>Không tải được nhóm thực phẩm; các món mới chưa thể chọn nhóm.</span>
              <Button type="button" variant="outline" className="min-h-9 px-3 py-1.5 text-xs" onClick={() => void groups.refetch()}>
                Thử lại
              </Button>
            </div>
          )}
          <form
            noValidate
            className="flex flex-wrap items-end gap-3"
            onSubmit={e => {
              e.preventDefault()
              if (!groupName.trim()) {
                setGroupError('Vui lòng nhập tên nhóm thực phẩm mới.')
                return
              }
              setGroupError(null)
              groupMutation.mutate(groupName.trim())
            }}
          >
            <div className="form-field flex-1 min-w-[220px]">
              <label htmlFor="admin-group-name">Nhóm thực phẩm mới</label>
              <input
                id="admin-group-name"
                placeholder="Ví dụ: Rau lá xanh"
                value={groupName}
                onChange={e => setGroupName(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={groupMutation.isPending}>
              Thêm nhóm
            </Button>
          </form>
          {groupError && <p className="form-error" role="alert">{groupError}</p>}

          <div>
            <h2 className="mb-2 text-sm font-bold text-ink">Danh sách nhóm thực phẩm ({groupList.length})</h2>
            {groupList.length === 0 ? (
              <EmptyState message="Chưa có nhóm thực phẩm nào." />
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {groupList.map(g => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-line bg-cream-soft px-3.5 py-2.5 text-sm"
                  >
                    <span className="font-semibold text-ink">{g.name}</span>
                    <div className="flex items-center gap-2">
                      <StatusBadge label={g.active ? 'Đang dùng' : 'Đã ẩn'} tone={g.active ? 'success' : 'muted'} />
                      {g.active && (
                        <ConfirmDialog
                          trigger={(
                            <Button
                              type="button"
                              variant="ghost"
                              className="min-h-8 px-2.5 py-1 text-xs"
                              disabled={disableGroupMutation.isPending}
                            >
                              Ẩn
                            </Button>
                          )}
                          title={`Ẩn nhóm thực phẩm “${g.name}”?`}
                          description="Nhóm này sẽ không hiển thị khi đề xuất món ăn mới (dữ liệu cũ vẫn được giữ nguyên)."
                          confirmLabel="Xác nhận ẩn"
                          onConfirm={() => disableGroupMutation.mutate(g.id)}
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {(role === 'DOCTOR' || role === 'HEAD_DOCTOR') && (
        <form
          noValidate
          className="feature-card grid gap-4"
          onSubmit={e => {
            e.preventDefault()
            if (!foodName.trim()) {
              setFormError('Vui lòng nhập tên món ăn cần đề xuất.')
              return
            }
            if (!selectedGroup) {
              setFormError('Vui lòng chọn nhóm thực phẩm.')
              return
            }
            const qtyNum = Number(baseQuantity)
            const kcalNum = Number(kcal)
            const proNum = Number(proteinG)
            const carbNum = Number(carbG)
            const sugarNum = Number(sugarG)
            const fatNum = Number(fatG)
            const sodiumNum = Number(sodiumMg)
            if (!baseQuantity.trim() || !Number.isFinite(qtyNum) || qtyNum <= 0) {
              setFormError('Khối lượng gốc phải là số lớn hơn 0.')
              return
            }
            if (!kcal.trim() || !Number.isFinite(kcalNum) || kcalNum < 0) {
              setFormError('Năng lượng (kcal) phải là số không âm (>= 0).')
              return
            }
            if (!proteinG.trim() || !Number.isFinite(proNum) || proNum < 0) {
              setFormError('Đạm (g) phải là số không âm (>= 0).')
              return
            }
            if (!carbG.trim() || !Number.isFinite(carbNum) || carbNum < 0) {
              setFormError('Tinh bột (g) phải là số không âm (>= 0).')
              return
            }
            if (!sugarG.trim() || !Number.isFinite(sugarNum) || sugarNum < 0) {
              setFormError('Đường (g) phải là số không âm (>= 0).')
              return
            }
            if (sugarNum > carbNum) {
              setFormError('Lượng đường (g) không được lớn hơn tổng tinh bột (g).')
              return
            }
            if (!fatG.trim() || !Number.isFinite(fatNum) || fatNum < 0) {
              setFormError('Chất béo (g) phải là số không âm (>= 0).')
              return
            }
            if (!sodiumMg.trim() || !Number.isFinite(sodiumNum) || sodiumNum < 0) {
              setFormError('Natri (mg) phải là số không âm (>= 0).')
              return
            }
            setFormError(null)
            foodMutation.mutate({
              baseQuantity: qtyNum,
              kcal: kcalNum,
              proteinG: proNum,
              carbG: carbNum,
              sugarG: sugarNum,
              fatG: fatNum,
              sodiumMg: sodiumNum,
            })
          }}
        >
          <h2 className="text-lg font-bold text-ink">Đề xuất món ăn mới</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="form-field sm:col-span-2">
              <label htmlFor="new-food-name">Tên món ăn</label>
              <input
                id="new-food-name"
                placeholder="Ví dụ: Cháo yến mạch bí đỏ"
                value={foodName}
                onChange={e => setFoodName(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="new-food-group">Nhóm thực phẩm</label>
              <select
                id="new-food-group"
                className={fieldInput}
                value={selectedGroup}
                disabled={groups.isPending || groups.isError}
                onChange={e => setSelectedGroup(e.target.value)}
              >
                <option value="">{groups.isPending ? 'Đang tải nhóm…' : '-- Chọn nhóm --'}</option>
                {groupList.map(g => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="form-field">
                <label htmlFor="new-food-qty">Khối lượng gốc</label>
                <input
                  id="new-food-qty"
                  type="number"
                  min="1"
                  value={baseQuantity}
                  onChange={e => setBaseQuantity(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="new-food-unit">Đơn vị</label>
                <select
                  id="new-food-unit"
                  className={fieldInput}
                  value={baseUnit}
                  onChange={e => setBaseUnit(e.target.value as 'G' | 'ML')}
                >
                  <option value="G">g</option>
                  <option value="ML">ml</option>
                </select>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-pine/25 bg-mint-soft/40 px-3.5 py-2.5 text-xs leading-relaxed text-ink">
            <p className="font-semibold">
              Hướng dẫn nhập dinh dưỡng: Toàn bộ chỉ số bên dưới (kcal, đạm, tinh bột, đường, chất béo, natri) được tính theo đúng khối lượng gốc ở trên — hiện tại là{' '}
              <strong>{baseQuantity.trim() || '—'} {baseUnit === 'ML' ? 'ml' : 'g'}</strong>.
            </p>
            <p className="mt-1 text-quiet">
              Ví dụ: để mặc định 100 g thì nhập dinh dưỡng của 100 g món ăn; nếu bạn tra số liệu cho 1 ly 350 ml (như trà sữa) thì đổi Khối lượng gốc thành 350 và Đơn vị thành ml để hệ thống quy đổi calo/macro chính xác khi kê đơn.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="form-field">
              <label htmlFor="new-food-kcal">Năng lượng (kcal)</label>
              <input id="new-food-kcal" type="number" min="0" value={kcal} onChange={e => setKcal(e.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="new-food-pro">Đạm (g)</label>
              <input id="new-food-pro" type="number" min="0" step="0.1" value={proteinG} onChange={e => setProteinG(e.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="new-food-carb">Tinh bột (g)</label>
              <input id="new-food-carb" type="number" min="0" step="0.1" value={carbG} onChange={e => setCarbG(e.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="new-food-sugar">Đường (g)</label>
              <input id="new-food-sugar" type="number" min="0" step="0.1" value={sugarG} onChange={e => setSugarG(e.target.value)} placeholder="Trong tổng tinh bột" />
            </div>
            <div className="form-field">
              <label htmlFor="new-food-fat">Chất béo (g)</label>
              <input id="new-food-fat" type="number" min="0" step="0.1" value={fatG} onChange={e => setFatG(e.target.value)} placeholder="Béo (g)" />
            </div>
            <div className="form-field">
              <label htmlFor="new-food-sodium">Natri (mg)</label>
              <input id="new-food-sodium" type="number" min="0" step="1" value={sodiumMg} onChange={e => setSodiumMg(e.target.value)} placeholder="Natri (mg)" />
            </div>
          </div>
          {mutationError && <p className="form-error" role="alert">{mutationError}</p>}
          {groups.isError && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900" role="alert">
              <span>Không tải được nhóm thực phẩm để gửi đề xuất.</span>
              <Button type="button" variant="outline" className="min-h-8 px-2.5 py-1 text-xs" onClick={() => void groups.refetch()}>
                Thử lại
              </Button>
            </div>
          )}
          <div>
            <Button type="submit" disabled={foodMutation.isPending || groups.isPending || groups.isError}>
              {foodMutation.isPending ? 'Đang gửi…' : 'Gửi duyệt món'}
            </Button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-end gap-4 rounded-2xl border border-line bg-paper p-4">
        {role !== 'PATIENT' && (
          <div className="form-field min-w-[200px]">
            <label htmlFor="food-status-filter">Trạng thái duyệt</label>
            <select
              id="food-status-filter"
              className={fieldInput}
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
            >
              <option value="PUBLISHED">Đã công bố</option>
              <option value="IN_REVIEW">Chờ duyệt</option>
              <option value="REJECTED">Từ chối</option>
            </select>
          </div>
        )}
        {role === 'HEAD_DOCTOR' && (
          <div className="form-field flex-1 min-w-[240px]">
            <label htmlFor="hd-food-note">Ghi chú duyệt / Lý do hạn chế món</label>
            <input
              id="hd-food-note"
              placeholder="Nhập ghi chú khi từ chối hoặc chuyển trạng thái hạn chế..."
              value={note}
              onChange={e => setNote(e.target.value)}
            />
          </div>
        )}
      </div>

      {reviewError && <p className="form-error" role="alert">{reviewError}</p>}

      <p className="text-sm text-quiet">
        <ShieldAlert className="mr-1 inline" size={16} />
        Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa.
      </p>

      {rows.length === 0 ? (
        <EmptyState message="Chưa có món ăn phù hợp bộ lọc." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {rows.map(row => {
            const verStatus = String(row.status)
            const foodStatus = String(row.foodStatus)
            const badgeText = verStatus === 'PUBLISHED'
              ? `${REVIEW_STATUS_LABELS[verStatus] ?? verStatus} · ${FOOD_STATUS_LABELS[foodStatus] ?? foodStatus}`
              : (REVIEW_STATUS_LABELS[verStatus] ?? verStatus)
            return (
              <article className="feature-card grid gap-2" key={String(row.id)}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-cream-soft text-quiet [&_img]:size-full [&_img]:object-cover">
                      <CatalogPhoto
                        src={(typeof row.imageUrl === 'string' && row.imageUrl) || foodPhoto(String(row.foodId))}
                        fallback={<Utensils size={18} aria-hidden="true" />}
                      />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-bold text-ink">{String(row.name)}</h2>
                      <p className="text-xs text-quiet">
                        Định mức: {String(row.baseQuantity)} {String(row.baseUnit).toLowerCase()}
                        {Array.isArray(row.unitConversions) && row.unitConversions.length > 0 && (
                          <> · Quy đổi: {row.unitConversions.map(u => String(u).replace(/_/g, ' ').toLowerCase()).join(', ')}</>
                        )}
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    label={badgeText}
                    tone={verStatus === 'PUBLISHED' && foodStatus === 'AVAILABLE' ? 'success' : foodStatus === 'SUSPENDED' ? 'danger' : 'muted'}
                  />
                </div>
                <p className="text-sm text-quiet">
                  {Number(row.kcal)} kcal · Đạm {Number(row.proteinG)}g · Tinh bột {Number(row.carbG)}g · Đường {Number(row.sugarG ?? 0)}g · Béo {Number(row.fatG)}g · Natri {Number(row.sodiumMg)} mg
                </p>
                {role === 'HEAD_DOCTOR' && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {verStatus === 'IN_REVIEW' && (
                      <>
                        <Button type="button" onClick={() => review.mutate({ id: String(row.id), result: 'PUBLISHED' })}>
                          Duyệt công bố
                        </Button>
                        {note.trim() ? (
                          <ConfirmDialog
                            trigger={
                              <Button type="button" variant="outline">
                                Từ chối
                              </Button>
                            }
                            title={`Từ chối món "${String(row.name)}"?`}
                            description={`Phiên bản v${String(row.versionNo)} sẽ bị từ chối với ghi chú: "${note.trim()}"`}
                            confirmLabel="Xác nhận từ chối"
                            confirmVariant="danger"
                            onConfirm={() => review.mutate({ id: String(row.id), result: 'REJECTED' })}
                          />
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setReviewError('Vui lòng nhập ghi chú lý do khi từ chối món ăn.')}
                          >
                            Từ chối
                          </Button>
                        )}
                      </>
                    )}
                    {verStatus === 'PUBLISHED' && (
                      (['AVAILABLE', 'RESTRICTED', 'SUSPENDED'] as const).map(value => {
                        if (value === 'SUSPENDED' && foodStatus !== 'SUSPENDED') {
                          return (
                            <ConfirmDialog
                              key={value}
                              trigger={
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="min-h-9 px-3 py-1.5 text-xs"
                                >
                                  {FOOD_STATUS_LABELS[value]}
                                </Button>
                              }
                              title={`Đình chỉ món "${String(row.name)}"?`}
                              description="Món bị đình chỉ sẽ ngừng sử dụng trong danh mục kê đơn mới."
                              confirmLabel="Xác nhận đình chỉ"
                              confirmVariant="danger"
                              onConfirm={() => changeStatus.mutate({ id: String(row.foodId), value })}
                            />
                          )
                        }
                        if (value === 'RESTRICTED' && foodStatus !== 'RESTRICTED' && note.trim()) {
                          return (
                            <ConfirmDialog
                              key={value}
                              trigger={
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="min-h-9 px-3 py-1.5 text-xs"
                                >
                                  {FOOD_STATUS_LABELS[value]}
                                </Button>
                              }
                              title={`Đánh dấu hạn chế món "${String(row.name)}"?`}
                              description={`Lý do: "${note.trim()}". Món sẽ hiển thị cảnh báo hạn chế khi bác sĩ kê đơn.`}
                              confirmLabel="Xác nhận hạn chế"
                              confirmVariant="danger"
                              onConfirm={() => changeStatus.mutate({ id: String(row.foodId), value })}
                            />
                          )
                        }
                        return (
                          <Button
                            key={value}
                            type="button"
                            variant={foodStatus === value ? 'primary' : 'outline'}
                            className="min-h-9 px-3 py-1.5 text-xs"
                            onClick={() => {
                              if (value === 'RESTRICTED' && !note.trim()) {
                                setReviewError('Vui lòng nhập lý do hạn chế món vào ô Ghi chú duyệt.')
                                return
                              }
                              changeStatus.mutate({ id: String(row.foodId), value })
                            }}
                          >
                            {FOOD_STATUS_LABELS[value]}
                          </Button>
                        )
                      })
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
