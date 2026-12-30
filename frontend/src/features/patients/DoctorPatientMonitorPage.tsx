import { Activity as ReactActivity, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Activity,
  FileText,
  History,
  MessageCircle,
  Search,
  Stethoscope,
  Users,
  X,
} from 'lucide-react'
import { Link } from 'react-router'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useAuth } from '@/app/authContext'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { getActiveAssignments } from '@/features/assignments/api'
import { MedicationsSection } from '@/features/declarations/MedicationsSection'
import { journalApi, MEAL_SLOTS, todayVietnamIso } from '@/features/journals/api'
import { metricsApi } from '@/features/metrics/api'
import { apiClient, ApiError } from '@/services/apiClient'
import { formatDateDMY, formatDateTimeDMY } from '@/utils/format'
import { formatUnitLabel } from '@/utils/nutritionCalc'
import { normalizeVietnamese } from '@/utils/vietnamese'

interface PatientOption {
  patientId: string
  patientCode: number | null
  fullName: string
  status: string
}

const numFmt = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })
const axis = { fontSize: 12, fill: '#304740' }

const STATUS_LABELS: Record<string, string> = {
  TRACKING: 'Đang theo dõi',
  PAUSED: 'Tạm dừng',
  AUTO_SUSPENDED: 'Tự tạm ngưng',
  WAITING_CAPACITY: 'Chờ suất',
}

function shiftDaysIso(baseIso: string, deltaDays: number): string {
  const d = new Date(`${baseIso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + deltaDays)
  return d.toISOString().slice(0, 10)
}

function slotLabelOf(slot: string): string {
  return MEAL_SLOTS.find(m => m.slot === slot)?.label ?? slot
}

export function DoctorPatientMonitorPage() {
  const { user } = useAuth()
  const isHeadDoctor = user?.role === 'HEAD_DOCTOR'
  const basePath = isHeadDoctor ? '/head-doctor' : '/doctor'

  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const [activeTab, setActiveTab] = useState<'journal' | 'progress' | 'clinical'>('journal')
  const [visitedClinical, setVisitedClinical] = useState(false)
  const [days, setDays] = useState(30)

  const patientsQuery = useQuery({
    queryKey: ['monitor-patients', user?.role, user?.userId],
    queryFn: async (): Promise<PatientOption[]> => {
      if (!isHeadDoctor) {
        const res = await apiClient<{ content: PatientOption[] }>('/doctors/me/patients?size=100')
        return res.content ?? []
      }
      const list = await getActiveAssignments()
      return list.map(a => ({
        patientId: a.patientId,
        patientCode: a.patientCode,
        fullName: a.patientFullName,
        status: a.status,
      }))
    },
  })

  const filteredPatients = useMemo(() => {
    const all = patientsQuery.data ?? []
    const q = normalizeVietnamese(search)
    if (!q) return all
    return all.filter(p => {
      const code = p.patientCode != null ? `bn-${p.patientCode} bn-${String(p.patientCode).padStart(6, '0')}` : ''
      return normalizeVietnamese(`${p.fullName} ${code}`).includes(q)
    })
  }, [patientsQuery.data, search])

  const effectivePatientId = selectedId || filteredPatients[0]?.patientId || ''
  const selectedPatient = (patientsQuery.data ?? []).find(p => p.patientId === effectivePatientId) ?? null

  const todayIso = todayVietnamIso()
  const fromIso = shiftDaysIso(todayIso, -(days - 1))

  const historyQuery = useQuery({
    queryKey: ['doctor-patient-journal-history', effectivePatientId, fromIso, todayIso],
    queryFn: () => journalApi.getHistory({ patientId: effectivePatientId, from: fromIso, to: todayIso }),
    enabled: Boolean(effectivePatientId) && activeTab === 'journal',
  })

  const progressQuery = useQuery({
    queryKey: ['doctor-patient-progress', effectivePatientId, days],
    queryFn: () => metricsApi.patientProgress(effectivePatientId, days),
    enabled: Boolean(effectivePatientId) && activeTab === 'progress',
  })

  const metricsQuery = useQuery({
    queryKey: ['doctor-patient-metrics', effectivePatientId],
    queryFn: () => metricsApi.listByPatient(effectivePatientId),
    enabled: Boolean(effectivePatientId) && activeTab === 'progress',
  })

  if (patientsQuery.isPending) return <LoadingState />
  if (patientsQuery.error instanceof ApiError && patientsQuery.error.response.status === 403) return <ForbiddenState home={basePath} />
  if (patientsQuery.isError) return <ErrorState message="Chưa tải được danh sách bệnh nhân." onRetry={() => void patientsQuery.refetch()} />

  const weight = progressQuery.data?.weightSeries.map(p => ({ date: formatDateTimeDMY(p.measuredAt), value: p.weightKg, bmi: p.bmi })) ?? []
  const bp = progressQuery.data?.bpSeries.map(p => ({ date: formatDateTimeDMY(p.measuredAt), systolic: p.systolic, diastolic: p.diastolic })) ?? []
  const glucose = progressQuery.data?.glucoseSeries.map(p => ({
    date: formatDateTimeDMY(p.measuredAt),
    value: p.unit === 'MG_DL' ? Number((p.value / 18).toFixed(1)) : p.value,
  })) ?? []
  const nutrition = progressQuery.data?.nutritionSeries.map(p => ({ ...p, date: formatDateDMY(p.date) })) ?? []

  return (
    <section className="grid gap-5">
      <header className="portal-banner">
        <Users aria-hidden="true" className="text-pine" />
        <div className="min-w-[220px] flex-1">
          <h1 className="text-2xl font-extrabold text-ink">Theo dõi bệnh nhân</h1>
          <p className="text-sm text-quiet">Xem lịch sử ăn uống thực tế, biểu đồ sinh hiệu và hồ sơ thuốc/dị ứng của từng bệnh nhân.</p>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Khoảng thời gian theo dõi">
          {[7, 14, 30, 90].map(period => (
            <Button
              key={period}
              type="button"
              variant={days === period ? 'primary' : 'outline'}
              className="min-h-9 px-3 py-1 text-xs"
              onClick={() => setDays(period)}
            >
              {period} ngày
            </Button>
          ))}
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[19rem_minmax(0,1fr)]">
        <aside className="grid content-start gap-3 rounded-2xl border border-line bg-paper p-4">
          <div className="relative">
            <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-quiet" aria-hidden="true" />
            <input
              type="search"
              aria-label="Tìm bệnh nhân theo tên hoặc mã BN"
              placeholder="Tìm tên hoặc BN-4..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-input bg-cream pr-8 pl-9 text-sm text-ink focus:border-pine focus:bg-paper"
            />
            {search && (
              <button
                type="button"
                aria-label="Xóa từ khóa tìm bệnh nhân"
                onClick={() => setSearch('')}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-quiet hover:text-ink"
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </div>

          {filteredPatients.length === 0 ? (
            <EmptyState message="Không có bệnh nhân phù hợp." />
          ) : (
            <ul className="grid max-h-[520px] gap-1.5 overflow-y-auto pr-1">
              {filteredPatients.map(p => {
                const active = p.patientId === effectivePatientId
                return (
                  <li key={p.patientId}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(p.patientId)}
                      className={`grid w-full gap-1 rounded-xl border p-3 text-left text-sm transition-colors ${active ? 'border-pine bg-mint-soft/70' : 'border-line bg-cream-soft/50 hover:border-pine/50'}`}
                    >
                      <span className="font-bold text-ink">{p.fullName}</span>
                      <span className="flex flex-wrap items-center justify-between gap-2 text-xs text-quiet">
                        <span>BN-{p.patientCode ?? '—'}</span>
                        <span>{STATUS_LABELS[p.status] ?? p.status}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </aside>

        <div className="grid content-start gap-4">
          {!selectedPatient ? (
            <EmptyState message="Chọn một bệnh nhân ở danh sách bên trái để xem chi tiết." />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-4">
                <div>
                  <h2 className="text-xl font-extrabold text-ink">{selectedPatient.fullName}</h2>
                  <p className="text-xs text-quiet">
                    Mã bệnh nhân: BN-{selectedPatient.patientCode ?? '—'} · Trạng thái: {STATUS_LABELS[selectedPatient.status] ?? selectedPatient.status}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="outline" className="min-h-9 px-3 py-1 text-xs">
                    <Link to={`${basePath}/prescriptions`}><FileText size={14} aria-hidden="true" /> Phiếu thực đơn</Link>
                  </Button>
                  <Button asChild variant="outline" className="min-h-9 px-3 py-1 text-xs">
                    <Link to={`${basePath}/chat`}><MessageCircle size={14} aria-hidden="true" /> Nhắn tin</Link>
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2" role="tablist">
                <Button type="button" variant={activeTab === 'journal' ? 'primary' : 'outline'} onClick={() => setActiveTab('journal')}>
                  <History size={15} aria-hidden="true" /> Nhật ký ăn uống
                </Button>
                <Button type="button" variant={activeTab === 'progress' ? 'primary' : 'outline'} onClick={() => setActiveTab('progress')}>
                  <Activity size={15} aria-hidden="true" /> Tiến trình &amp; Sinh hiệu
                </Button>
                <Button
                  type="button"
                  variant={activeTab === 'clinical' ? 'primary' : 'outline'}
                  onClick={() => {
                    setVisitedClinical(true)
                    setActiveTab('clinical')
                  }}
                >
                  <Stethoscope size={15} aria-hidden="true" /> Hồ sơ thuốc &amp; Tương tác
                </Button>
              </div>

              {activeTab === 'journal' && (
                historyQuery.isPending ? <LoadingState />
                  : historyQuery.isError ? <ErrorState message="Chưa tải được nhật ký bệnh nhân." onRetry={() => void historyQuery.refetch()} />
                    : (historyQuery.data ?? []).length === 0 ? <EmptyState message="Bệnh nhân chưa ghi nhận nhật ký ăn uống nào trong khoảng thời gian này." />
                      : (
                        <div className="grid gap-3">
                          {(historyQuery.data ?? []).map(day => (
                            <article key={day.journalDate} className="rounded-2xl border border-line bg-paper p-4">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="font-bold text-ink">Ngày {formatDateDMY(day.journalDate)}</h3>
                                  <StatusBadge label={day.state === 'SUBMITTED' ? 'Đã gửi' : 'Bản nháp'} tone={day.state === 'SUBMITTED' ? 'success' : 'info'} />
                                  {day.calorieState === 'YELLOW' && <StatusBadge label="Lệch calo > 15%" tone="warning" />}
                                </div>
                                <div className="text-xs text-quiet tabular-nums">
                                  <strong className="text-pine">{day.totalKcal != null ? `${numFmt.format(Number(day.totalKcal))} kcal` : '—'}</strong>
                                  {day.targetKcal != null && <> / {numFmt.format(Number(day.targetKcal))} kcal</>}
                                  {' · '}Nước {numFmt.format(day.totalWaterMl)} ml
                                </div>
                              </div>
                              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                {day.meals.map(meal => (
                                  <div key={meal.slot} className="rounded-xl bg-cream-soft p-3 text-xs">
                                    <p className="font-bold text-ink">{slotLabelOf(meal.slot)}</p>
                                    {meal.outcome === 'SKIPPED' ? (
                                      <p className="text-quiet">Bỏ bữa</p>
                                    ) : (
                                      <ul className="mt-1 grid gap-0.5 text-ink">
                                        {meal.items.map(it => (
                                          <li key={it.id} className="flex justify-between gap-2">
                                            <span>{it.foodName}</span>
                                            <span className="shrink-0 text-quiet tabular-nums">
                                              {numFmt.format(Number(it.quantity))} {formatUnitLabel(it.unit)}
                                              {it.kcal != null ? ` · ${numFmt.format(Number(it.kcal))} kcal` : ''}
                                            </span>
                                          </li>
                                        ))}
                                      </ul>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </article>
                          ))}
                        </div>
                      )
              )}

              {activeTab === 'progress' && (
                progressQuery.isPending ? <LoadingState />
                  : progressQuery.isError ? <ErrorState message="Chưa tải được biểu đồ tiến trình." onRetry={() => void progressQuery.refetch()} />
                    : (
                      <div className="grid gap-4">
                        <div className="grid gap-4 lg:grid-cols-2">
                          <div className="rounded-2xl border border-line bg-paper p-4">
                            <h3 className="mb-2 text-sm font-bold text-ink">Cân nặng (kg) &amp; BMI</h3>
                            {weight.length === 0 ? <EmptyState message="Chưa có dữ liệu cân nặng." /> : (
                              <div className="h-56">
                                <ResponsiveContainer width="100%" height="100%">
                                  <LineChart data={weight}>
                                    <CartesianGrid vertical={false} strokeDasharray="3 4" />
                                    <XAxis dataKey="date" tick={axis} />
                                    <YAxis yAxisId="w" unit=" kg" tick={axis} width={52} />
                                    <YAxis yAxisId="b" orientation="right" tick={axis} width={32} />
                                    <Tooltip />
                                    <Legend />
                                    <Line yAxisId="w" dataKey="value" name="Cân nặng" stroke="#205e50" strokeWidth={2} isAnimationActive={false} />
                                    <Line yAxisId="b" dataKey="bmi" name="BMI" stroke="#31559a" strokeDasharray="4 3" strokeWidth={2} isAnimationActive={false} />
                                  </LineChart>
                                </ResponsiveContainer>
                              </div>
                            )}
                          </div>

                          <div className="rounded-2xl border border-line bg-paper p-4">
                            <h3 className="mb-2 text-sm font-bold text-ink">Huyết áp (mmHg)</h3>
                            {bp.length === 0 ? <EmptyState message="Chưa có dữ liệu huyết áp." /> : (
                              <div className="h-56">
                                <ResponsiveContainer width="100%" height="100%">
                                  <LineChart data={bp}>
                                    <CartesianGrid vertical={false} strokeDasharray="3 4" />
                                    <XAxis dataKey="date" tick={axis} />
                                    <YAxis tick={axis} width={38} />
                                    <Tooltip />
                                    <Legend />
                                    <Line dataKey="systolic" name="Tâm thu" stroke="#a1393f" strokeWidth={2} isAnimationActive={false} />
                                    <Line dataKey="diastolic" name="Tâm trương" stroke="#31559a" strokeDasharray="4 3" strokeWidth={2} isAnimationActive={false} />
                                  </LineChart>
                                </ResponsiveContainer>
                              </div>
                            )}
                          </div>

                          <div className="rounded-2xl border border-line bg-paper p-4">
                            <h3 className="mb-2 text-sm font-bold text-ink">Đường huyết (mmol/L)</h3>
                            {glucose.length === 0 ? <EmptyState message="Chưa có dữ liệu đường huyết." /> : (
                              <div className="h-56">
                                <ResponsiveContainer width="100%" height="100%">
                                  <LineChart data={glucose}>
                                    <CartesianGrid vertical={false} strokeDasharray="3 4" />
                                    <XAxis dataKey="date" tick={axis} />
                                    <YAxis tick={axis} width={38} />
                                    <Tooltip />
                                    <Legend />
                                    <Line dataKey="value" name="Đường huyết" stroke="#1e5f54" strokeWidth={2} isAnimationActive={false} />
                                  </LineChart>
                                </ResponsiveContainer>
                              </div>
                            )}
                          </div>

                          <div className="rounded-2xl border border-line bg-paper p-4">
                            <h3 className="mb-2 text-sm font-bold text-ink">Năng lượng (kcal) &amp; Mục tiêu</h3>
                            {nutrition.length === 0 ? <EmptyState message="Chưa có dữ liệu dinh dưỡng." /> : (
                              <div className="h-56">
                                <ResponsiveContainer width="100%" height="100%">
                                  <BarChart data={nutrition}>
                                    <CartesianGrid vertical={false} strokeDasharray="3 4" />
                                    <XAxis dataKey="date" tick={axis} />
                                    <YAxis tick={axis} width={44} />
                                    <Tooltip />
                                    <Legend />
                                    <Bar dataKey="actualKcal" name="Thực tế" fill="#1e5f54" isAnimationActive={false} />
                                    <Bar dataKey="targetKcal" name="Mục tiêu" fill="#cbd5e1" isAnimationActive={false} />
                                  </BarChart>
                                </ResponsiveContainer>
                              </div>
                            )}
                          </div>
                        </div>

                        {(metricsQuery.data ?? []).length > 0 && (
                          <div className="rounded-2xl border border-line bg-paper p-4">
                            <h3 className="mb-2 text-sm font-bold text-ink">Lịch sử đo gần nhất</h3>
                            <div className="overflow-x-auto">
                              <table className="w-full min-w-[520px] text-left text-xs">
                                <thead>
                                  <tr className="border-b border-line text-quiet">
                                    <th className="py-2 pr-3">Thời điểm</th>
                                    <th className="py-2 pr-3">Loại</th>
                                    <th className="py-2 pr-3">Giá trị</th>
                                    <th className="py-2">Đánh giá</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-line">
                                  {(metricsQuery.data ?? []).slice(0, 10).map(m => (
                                    <tr key={m.id}>
                                      <td className="py-2 pr-3">{formatDateTimeDMY(m.measuredAt)}</td>
                                      <td className="py-2 pr-3 font-semibold">{m.kind === 'BP' ? 'Huyết áp' : m.kind === 'GLUCOSE' ? 'Đường huyết' : 'Cân nặng'}</td>
                                      <td className="py-2 pr-3 tabular-nums">
                                        {m.kind === 'BP' ? `${m.value1}/${m.value2} mmHg` : `${m.value1} ${m.unit === 'MMOL_L' ? 'mmol/L' : m.unit === 'MG_DL' ? 'mg/dL' : 'kg'}`}
                                      </td>
                                      <td className="py-2">
                                        {m.assessment?.state === 'RED'
                                          ? <StatusBadge label="Vượt ngưỡng Đỏ" tone="danger" />
                                          : <StatusBadge label="Trong ngưỡng" tone="success" />}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </div>
                    )
              )}

              {visitedClinical && effectivePatientId && (
                <ReactActivity mode={activeTab === 'clinical' ? 'visible' : 'hidden'}>
                  <MedicationsSection patientId={effectivePatientId} readOnly />
                </ReactActivity>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  )
}
