import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/app/authContext'
import { HealthIllustration } from '@/components/shared/HealthIllustration'
import { StatusBadge } from '@/components/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { apiClient, ApiError } from '@/services/apiClient'
import { formatDateDMY } from '@/utils/format'
import { MedicationsSection } from './MedicationsSection'

type Row = Record<string, unknown>
type Catalog = { id: string; name: string }

const fieldInput =
  'min-h-11 w-full rounded-xl border border-input bg-cream px-3 text-sm font-medium text-ink transition-colors focus:border-pine focus:bg-paper'

const KIND_LABELS: Record<string, string> = {
  CONDITION: 'Bệnh lý',
  ALLERGY: 'Dị ứng',
}

const DECL_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Chờ duyệt',
  NEEDS_INFORMATION: 'Cần bổ sung',
  CONFIRMED: 'Đã xác nhận',
  DECLINED: 'Từ chối',
  INACTIVE: 'Ngưng hiệu lực',
}

const SEVERITY_LABELS: Record<string, string> = {
  UNKNOWN: 'Chưa rõ mức độ',
  NON_CRITICAL: 'Không nghiêm trọng',
  CRITICAL: 'Nghiêm trọng',
}

const SAFETY_STATE_LABELS: Record<string, string> = {
  OPEN: 'Chờ xử lý',
  CLOSED: 'Đã đóng',
}

const message = (e: unknown) => (e ? (e as Error).message : '')

export function DeclarationsPage() {
  const { user } = useAuth()
  const toast = useToast()
  const client = useQueryClient()
  const patient = user?.role === 'PATIENT'

  const [description, setDescription] = useState('')
  const [kind, setKind] = useState('ALLERGY')
  const [severity, setSeverity] = useState('UNKNOWN')
  const [catalogId, setCatalogId] = useState('')
  const [patientFilter, setPatientFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState(user?.role === 'HEAD_DOCTOR' ? 'OPEN' : 'ALL')
  const [formError, setFormError] = useState<string | null>(null)
  const [reviewReplies, setReviewReplies] = useState<Record<string, string>>({})
  const [reviewSeverities, setReviewSeverities] = useState<Record<string, string>>({})
  const [safetyResolutions, setSafetyResolutions] = useState<Record<string, string>>({})
  const [reviewError, setReviewError] = useState<string | null>(null)
  const [safetyError, setSafetyError] = useState<string | null>(null)

  const query = useQuery({
    queryKey: ['declarations', user?.role, statusFilter],
    queryFn: () =>
      apiClient<Row[]>(patient ? '/patients/me/declarations' : `/declarations?status=${statusFilter}`),
    enabled: Boolean(user),
  })

  const catalog = useQuery({
    queryKey: ['declaration-catalog', kind],
    queryFn: () => apiClient<Catalog[]>(kind === 'ALLERGY' ? '/allergens' : '/condition-catalog'),
    enabled: patient,
  })

  const safety = useQuery({
    queryKey: ['food-safety-reviews'],
    queryFn: () => apiClient<Row[]>('/food-safety-reviews'),
    enabled: Boolean(user) && !patient,
  })

  const create = useMutation({
    onMutate: () => setFormError(null),
    mutationFn: () =>
      apiClient('/patients/me/declarations', {
        method: 'POST',
        body: {
          kind,
          conditionId: kind === 'CONDITION' ? catalogId || null : null,
          allergenId: kind === 'ALLERGY' ? catalogId || null : null,
          description,
          severity: kind === 'ALLERGY' ? severity : null,
        },
      }),
    onSuccess: () => {
      setFormError(null)
      setDescription('')
      setCatalogId('')
      toast('Đã gửi khai báo bệnh lý/dị ứng.')
      void client.invalidateQueries({ queryKey: ['declarations'] })
    },
    onError: err => setFormError(message(err)),
  })

  const review = useMutation({
    onMutate: () => setReviewError(null),
    mutationFn: ({ id, result, severity, reply }: { id: string; result: string; severity?: string; reply?: string }) =>
      apiClient(`/declarations/${id}/reviews`, { method: 'POST', body: { result, severity: severity || null, reply: reply || null } }),
    onSuccess: (_d, vars) => {
      setReviewError(null)
      toast(vars.result === 'CONFIRMED' ? 'Đã xác nhận khai báo.' : 'Đã yêu cầu bệnh nhân bổ sung thông tin.')
      void client.invalidateQueries({ queryKey: ['declarations'] })
      void client.invalidateQueries({ queryKey: ['food-safety-reviews'] })
    },
    onError: err => setReviewError(message(err)),
  })

  const resolve = useMutation({
    onMutate: () => setSafetyError(null),
    mutationFn: ({ id, resolution }: { id: string; resolution: string }) =>
      apiClient(`/food-safety-reviews/${id}/resolve`, {
        method: 'POST',
        body: { resolution },
      }),
    onSuccess: () => {
      setSafetyError(null)
      toast('Đã đóng mục rà soát an toàn thực đơn.')
      void client.invalidateQueries({ queryKey: ['food-safety-reviews'] })
    },
    onError: err => setSafetyError(message(err)),
  })

  if (query.isLoading) return <LoadingState />
  if (query.error instanceof ApiError && query.error.response.status === 403) return <ForbiddenState />
  if (query.error) return <ErrorState message={message(query.error)} onRetry={() => void query.refetch()} />

  const rows = query.data ?? []
  const uniquePatients = Array.from(
    new Map(
      rows
        .filter(r => r.patientId && r.patientName)
        .map(r => [String(r.patientId), String(r.patientName)]),
    ).entries(),
  )
  const visibleRows = patientFilter ? rows.filter(r => String(r.patientId) === patientFilter) : rows
  const mutationError = formError

  return (
    <section className="grid gap-5">
      <header className="portal-banner">
        <div>
          <h1 className="health-page-title text-2xl font-extrabold text-ink">{patient && <HealthIllustration kind="profile" />} Bệnh lý và dị ứng</h1>
          <p className="text-sm text-quiet">
            {patient ? 'Khai báo để bác sĩ phụ trách xem xét và xác nhận.' : 'Các khai báo bệnh lý/dị ứng của bệnh nhân đang phụ trách.'}
          </p>
        </div>
        {!patient && uniquePatients.length > 0 && (
          <select
            aria-label="Lọc theo bệnh nhân"
            className="min-h-10 rounded-xl border border-input bg-cream px-3 text-sm font-semibold text-ink"
            value={patientFilter}
            onChange={e => setPatientFilter(e.target.value)}
          >
            <option value="">Tất cả bệnh nhân</option>
            {uniquePatients.map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
        )}
      </header>

      {!patient && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc trạng thái khai báo">
          {([
            { value: 'OPEN', label: 'Chờ duyệt & Cần bổ sung' },
            { value: 'CONFIRMED', label: 'Đã xác nhận' },
            { value: 'DECLINED', label: 'Từ chối' },
            { value: 'ALL', label: 'Tất cả' },
          ] as const).map(opt => {
            const active = statusFilter === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(opt.value)}
                className={`rounded-full border px-4 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'border-pine bg-pine text-paper'
                    : 'border-line bg-cream-soft text-ink hover:border-pine'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      )}

      {patient && (
        <form
          noValidate
          className="feature-card grid gap-3"
          onSubmit={e => {
            e.preventDefault()
            create.mutate()
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="form-field">
              <label htmlFor="decl-kind">Loại khai báo</label>
              <select
                id="decl-kind"
                className={fieldInput}
                value={kind}
                onChange={e => {
                  setKind(e.target.value)
                  setCatalogId('')
                }}
              >
                <option value="ALLERGY">Dị ứng</option>
                <option value="CONDITION">Bệnh lý</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="decl-cat">Danh mục</label>
              <select
                id="decl-cat"
                className={fieldInput}
                value={catalogId}
                disabled={catalog.isPending || catalog.isError}
                onChange={e => setCatalogId(e.target.value)}
              >
                <option value="">{catalog.isPending ? 'Đang tải danh mục…' : '-- Chọn từ danh mục --'}</option>
                {(catalog.data ?? []).map(x => (
                  <option key={x.id} value={x.id}>{x.name}</option>
                ))}
              </select>
            </div>
          </div>
          {catalog.isError && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900" role="alert">
              <span>Không tải được danh mục; bạn có thể thử lại hoặc nhập mô tả chi tiết.</span>
              <Button type="button" variant="outline" className="min-h-8 px-2.5 py-1 text-xs" onClick={() => void catalog.refetch()}>
                Thử lại
              </Button>
            </div>
          )}
          {kind === 'ALLERGY' && (
            <div className="form-field">
              <label htmlFor="decl-sev">Mức độ dị ứng</label>
              <select id="decl-sev" className={fieldInput} value={severity} onChange={e => setSeverity(e.target.value)}>
                <option value="UNKNOWN">Chưa rõ mức độ</option>
                <option value="NON_CRITICAL">Không nghiêm trọng</option>
                <option value="CRITICAL">Nghiêm trọng</option>
              </select>
            </div>
          )}
          <div className="form-field">
            <label htmlFor="decl-desc">Mô tả thêm</label>
            <textarea
              id="decl-desc"
              className="min-h-24 w-full rounded-xl border border-input bg-cream p-3 text-sm text-ink focus:border-pine focus:bg-paper"
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={create.isPending || (!catalogId && !description.trim())}>
              {create.isPending ? 'Đang gửi…' : 'Gửi khai báo'}
            </Button>
            {!catalogId && !description.trim() && (
              <span className="text-xs text-quiet">Chọn một mục trong danh mục hoặc nhập mô tả để gửi khai báo.</span>
            )}
          </div>
        </form>
      )}

      {mutationError && <p className="form-error" role="alert">{mutationError}</p>}
      {reviewError && <p className="form-error" role="alert">{reviewError}</p>}

      {visibleRows.length === 0 ? (
        <EmptyState message="Chưa có khai báo phù hợp." />
      ) : (
        <div className="grid gap-3">
          {visibleRows.map(item => {
            const k = String(item.kind)
            const st = String(item.status)
            const sev = item.severity ? String(item.severity) : null
            const catName = item.catalogName ? String(item.catalogName) : null
            return (
              <article className="feature-card flex flex-wrap items-center justify-between gap-3" key={String(item.id)}>
                <div className="space-y-1">
                  <h2 className="font-bold text-ink">
                    {KIND_LABELS[k] ?? k}
                    {catName ? `: ${catName}` : ''}
                    {!patient && item.patientName ? ` — ${String(item.patientName)}` : ''}
                  </h2>
                  {sev && (
                    <p className="text-xs font-semibold text-quiet">
                      Mức độ: {SEVERITY_LABELS[sev] ?? sev}
                    </p>
                  )}
                  <p className="text-sm text-quiet">{String(item.patientDescription ?? '')}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    label={DECL_STATUS_LABELS[st] ?? st}
                    tone={st === 'CONFIRMED' ? 'success' : st === 'DECLINED' ? 'danger' : 'warning'}
                  />
                  {!patient && st !== 'CONFIRMED' && (
                    <div className="flex w-full flex-wrap items-center gap-2 pt-2">
                      {k === 'ALLERGY' && (
                        <select
                          aria-label="Mức độ dị ứng bác sĩ đánh giá"
                          className="min-h-10 rounded-xl border border-input bg-cream px-2.5 text-xs font-semibold text-ink"
                          value={reviewSeverities[String(item.id)] ?? sev ?? 'UNKNOWN'}
                          onChange={e => setReviewSeverities(prev => ({ ...prev, [String(item.id)]: e.target.value }))}
                        >
                          <option value="UNKNOWN">Chưa rõ mức độ</option>
                          <option value="NON_CRITICAL">Không nghiêm trọng</option>
                          <option value="CRITICAL">Nghiêm trọng</option>
                        </select>
                      )}
                      <input
                        className="min-h-10 min-w-[200px] flex-1 rounded-xl border border-input bg-cream px-3 text-xs text-ink"
                        placeholder="Phản hồi / lý do (bắt buộc khi yêu cầu bổ sung)"
                        value={reviewReplies[String(item.id)] ?? ''}
                        onChange={e => setReviewReplies(prev => ({ ...prev, [String(item.id)]: e.target.value }))}
                      />
                      <Button
                        variant="outline"
                        onClick={() => review.mutate({
                          id: String(item.id),
                          result: 'CONFIRMED',
                          severity: k === 'ALLERGY' ? (reviewSeverities[String(item.id)] ?? sev ?? 'UNKNOWN') : undefined,
                          reply: (reviewReplies[String(item.id)] ?? '').trim() || undefined,
                        })}
                      >
                        Xác nhận
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => {
                          const reply = (reviewReplies[String(item.id)] ?? '').trim()
                          if (!reply) {
                            setReviewError('Vui lòng nhập nội dung phản hồi trước khi yêu cầu bệnh nhân bổ sung.')
                            return
                          }
                          review.mutate({ id: String(item.id), result: 'NEEDS_INFORMATION', reply })
                        }}
                      >
                        Cần bổ sung
                      </Button>
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {!patient && (
        <section className="grid gap-3">
          <h2 className="text-xl font-extrabold text-ink">Rà soát an toàn thực đơn</h2>
          {safetyError && <p className="form-error" role="alert">{safetyError}</p>}
          {safety.error ? (
            <ErrorState message={message(safety.error)} onRetry={() => void safety.refetch()} />
          ) : (safety.data ?? []).length === 0 ? (
            <EmptyState message="Không có xung đột món ăn đang mở." />
          ) : (
            safety.data?.map(item => (
              <article className="feature-card flex flex-wrap items-center justify-between gap-3" key={String(item.id)}>
                <div className="min-w-[200px] flex-1">
                  <strong className="text-ink">
                    {item.patientName ? `${String(item.patientName)} — ` : ''}Ngày {formatDateDMY(String(item.planDate))}
                  </strong>
                  <p className="text-sm text-quiet">
                    Trạng thái: {SAFETY_STATE_LABELS[String(item.state)] ?? String(item.state)}
                  </p>
                </div>
                <form
                  noValidate
                  className="flex flex-1 flex-wrap items-center gap-2"
                  onSubmit={e => {
                    e.preventDefault()
                    const text = (safetyResolutions[String(item.id)] ?? '').trim()
                    if (!text) {
                      setSafetyError('Vui lòng nhập kết luận xử lý trước khi đóng rà soát.')
                      return
                    }
                    resolve.mutate({ id: String(item.id), resolution: text })
                  }}
                >
                  <input
                    className="min-h-10 min-w-[220px] flex-1 rounded-xl border border-input bg-cream px-3 text-xs text-ink"
                    placeholder="Nhập kết luận xử lý (bắt buộc)..."
                    value={safetyResolutions[String(item.id)] ?? ''}
                    onChange={e => setSafetyResolutions(prev => ({ ...prev, [String(item.id)]: e.target.value }))}
                  />
                  <Button type="submit">
                    Đóng rà soát
                  </Button>
                </form>
              </article>
            ))
          )}
        </section>
      )}

      {patient ? (
        <MedicationsSection />
      ) : (
        patientFilter && <MedicationsSection patientId={patientFilter} />
      )}
    </section>
  )
}
