import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PauseCircle, Undo2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import { formatDateDMY } from '@/utils/format'
import { createTrackingPause, listMyPauses, withdrawTrackingPause } from './api'
import { pauseStatusMeta, todayInVietnamIso } from './status'

const pauseSchema = z
  .object({
    startDate: z.string().min(1, 'Chọn ngày bắt đầu.'),
    endDate: z.string().min(1, 'Chọn ngày kết thúc.'),
    reason: z.string().trim().min(3, 'Nhập lý do tạm dừng (tối thiểu 3 ký tự).').max(500),
  })
  .refine(data => data.endDate >= data.startDate, {
    path: ['endDate'],
    message: 'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.',
  })
  .refine(data => data.startDate >= todayInVietnamIso(), {
    path: ['startDate'],
    message: 'Ngày bắt đầu phải từ hôm nay trở đi.',
  })

type PauseFormValues = z.infer<typeof pauseSchema>

export function PatientTrackingPauseSection() {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const today = todayInVietnamIso()

  const pausesQuery = useQuery({
    queryKey: ['my-tracking-pauses'],
    queryFn: listMyPauses,
  })

  const form = useForm<PauseFormValues>({
    resolver: zodResolver(pauseSchema),
    defaultValues: {
      startDate: today,
      endDate: today,
      reason: '',
    },
  })

  const createMutation = useMutation({
    mutationFn: (values: PauseFormValues) =>
      createTrackingPause({
        startDate: values.startDate,
        endDate: values.endDate,
        reason: values.reason.trim(),
      }),
    onSuccess: async () => {
      setSubmitError(null)
      form.reset({ startDate: today, endDate: today, reason: '' })
      toast('Đã gửi đơn xin tạm dừng theo dõi.')
      await queryClient.invalidateQueries({ queryKey: ['my-tracking-pauses'] })
    },
    onError: error => {
      setSubmitError(error instanceof ApiError ? error.message : 'Không thể gửi đơn tạm dừng.')
    },
  })

  const withdrawMutation = useMutation({
    mutationFn: withdrawTrackingPause,
    onSuccess: async () => {
      setSubmitError(null)
      toast('Đã rút đơn xin tạm dừng.')
      await queryClient.invalidateQueries({ queryKey: ['my-tracking-pauses'] })
    },
    onError: error => {
      setSubmitError(error instanceof ApiError ? error.message : 'Không thể rút đơn tạm dừng.')
    },
  })

  if (pausesQuery.isLoading) return <LoadingState />
  if (pausesQuery.isError) {
    const msg =
      pausesQuery.error instanceof ApiError
        ? pausesQuery.error.message
        : 'Không tải được danh sách đơn tạm dừng.'
    return <ErrorState message={msg} onRetry={() => void pausesQuery.refetch()} />
  }

  const pauses = pausesQuery.data ?? []
  const hasPending = pauses.some(p => p.status === 'PENDING')

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-line bg-paper p-6 shadow-xs sm:p-8">
        <div className="mb-4 flex items-start gap-3">
          <PauseCircle size={20} className="mt-1 shrink-0 text-pine" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-bold text-ink">Gửi đơn xin tạm dừng theo dõi</h2>
            <p className="mt-1 text-sm text-quiet">
              Trong thời gian tạm dừng đã được duyệt, ca theo dõi không chiếm suất của
              bác sĩ và không bị tính thiếu nhật ký.
            </p>
          </div>
        </div>

        {submitError && (
          <div role="alert" className="form-error mb-4">
            {submitError}
          </div>
        )}

        {hasPending ? (
          <p className="rounded-2xl border border-[#bfdbfe] bg-[#e3eef9] px-4 py-3 text-sm font-medium text-[#1e40af]">
            Bạn đang có một đơn xin tạm dừng chờ duyệt. Vui lòng chờ bác sĩ xử lý hoặc rút đơn trước
            khi tạo đơn mới.
          </p>
        ) : (
          <form
            noValidate
            className="grid gap-4"
            onSubmit={form.handleSubmit(values => createMutation.mutate(values))}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="form-field">
                <label htmlFor="pause-start-date">Từ ngày</label>
                <input
                  id="pause-start-date"
                  type="date"
                  min={today}
                  aria-invalid={Boolean(form.formState.errors.startDate)}
                  {...form.register('startDate')}
                />
                {form.formState.errors.startDate && (
                  <p className="field-error">{form.formState.errors.startDate.message}</p>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="pause-end-date">Đến ngày</label>
                <input
                  id="pause-end-date"
                  type="date"
                  min={today}
                  aria-invalid={Boolean(form.formState.errors.endDate)}
                  {...form.register('endDate')}
                />
                {form.formState.errors.endDate && (
                  <p className="field-error">{form.formState.errors.endDate.message}</p>
                )}
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="pause-reason">Lý do xin tạm dừng</label>
              <textarea
                id="pause-reason"
                rows={2}
                placeholder="Ví dụ: Đi công tác 5 ngày, điều trị nội trú…"
                aria-invalid={Boolean(form.formState.errors.reason)}
                className="w-full rounded-xl border border-input bg-cream px-4 py-2.5 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
                {...form.register('reason')}
              />
              {form.formState.errors.reason && (
                <p className="field-error">{form.formState.errors.reason.message}</p>
              )}
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Đang gửi…' : 'Gửi đơn Tạm dừng'}
              </Button>
            </div>
          </form>
        )}
      </section>

      <section className="space-y-4 rounded-3xl border border-line bg-paper p-6 shadow-xs sm:p-8">
        <h2 className="text-lg font-bold text-ink">Lịch sử đơn tạm dừng</h2>
        {pauses.length === 0 ? (
          <EmptyState message="Bạn chưa có đơn xin tạm dừng theo dõi nào." />
        ) : (
          <div className="grid gap-3">
            {pauses.map(pause => {
              const meta = pauseStatusMeta[pause.status]
              return (
                <article
                  key={pause.id}
                  className="space-y-2 rounded-2xl border border-line bg-cream-soft p-4 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-ink">
                      {formatDateDMY(pause.startDate)} → {formatDateDMY(pause.endDate)}
                    </p>
                    <StatusBadge label={meta.label} tone={meta.tone} />
                  </div>
                  <p className="text-ink">
                    <span className="font-semibold">Lý do:</span> {pause.reason}
                  </p>
                  {pause.status === 'APPROVED' && pause.startDate > today && (
                    <p className="rounded-xl border border-[#bfdbfe] bg-[#e3eef9] px-3 py-2 text-xs font-medium text-[#1e40af]">
                      Đã duyệt theo lịch — ca sẽ tự động chuyển sang Tạm dừng từ ngày {formatDateDMY(pause.startDate)}.
                    </p>
                  )}
                  {pause.reviewNote && (
                    <p className="rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink">
                      <span className="font-bold">Ghi chú duyệt:</span> {pause.reviewNote}
                    </p>
                  )}
                  {pause.status === 'PENDING' && (
                    <div className="flex justify-end pt-1">
                      <ConfirmDialog
                        trigger={
                          <Button
                            type="button"
                            variant="outline"
                            className="min-h-9 px-3 py-1.5 text-xs"
                            disabled={withdrawMutation.isPending}
                          >
                            <Undo2 size={14} aria-hidden="true" />
                            <span>Rút đơn</span>
                          </Button>
                        }
                        title="Rút đơn xin tạm dừng?"
                        description="Đơn sẽ chuyển sang trạng thái Đã rút và phân công vẫn tiếp tục theo dõi bình thường."
                        confirmLabel="Xác nhận rút"
                        onConfirm={() => withdrawMutation.mutate(pause.id)}
                      />
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
