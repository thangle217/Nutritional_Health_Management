import { HealthIllustration } from '@/components/shared/HealthIllustration'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/app/authContext'
import { StatusBadge } from '@/components/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import { journalApi } from './api'

const CORRECTION_STATUS_LABELS: Record<string, string> = {
  OPEN: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
}

function formatDateVi(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso
}

export function CorrectionRequestsPage() {
  const { user } = useAuth()
  const isPatient = user?.role === 'PATIENT'
  const toast = useToast()
  const qc = useQueryClient()

  const [journalDate, setJournalDate] = useState('')
  const [patientReason, setPatientReason] = useState('')
  const [proposedNote, setProposedNote] = useState('')
  const [reviewResponses, setReviewResponses] = useState<Record<string, string>>({})
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const query = useQuery({
    queryKey: ['journal-corrections'],
    queryFn: journalApi.listCorrections,
  })

  const createMutation = useMutation({
    mutationFn: () => journalApi.createCorrection(journalDate, {
      patientReason,
      proposedChange: { summary: proposedNote },
    }),
    onSuccess: () => {
      setErrorMsg(null)
      setPatientReason('')
      setProposedNote('')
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
                  <p className="font-bold">{item.patientName} — Ngày {formatDateVi(item.journalDate)}</p>
                  <p className="text-sm text-quiet">Lý do: {item.patientReason}</p>
                  {typeof item.proposedChange?.summary === 'string' && item.proposedChange.summary.trim() && (
                    <p className="text-sm text-ink">Nội dung đề xuất: {item.proposedChange.summary}</p>
                  )}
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
                  <Button
                    variant="danger"
                    disabled={reviewMutation.isPending}
                    onClick={() => {
                      const reply = (reviewResponses[item.id] ?? '').trim()
                      if (!reply) {
                        setErrorMsg('Vui lòng nhập phản hồi/lý do vào ô Phản hồi trước khi từ chối yêu cầu hiệu chỉnh.')
                        return
                      }
                      reviewMutation.mutate({
                        id: item.id,
                        decision: 'REJECTED',
                        response: reply,
                      })
                    }}
                  >
                    Từ chối
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
