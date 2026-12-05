import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ClipboardList } from 'lucide-react'
import { Link } from 'react-router'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { listMyIntakes } from './api'
import { formatVietnamDateTime, intakeStatusMeta, OPEN_INTAKE_STATUSES } from './status'

export function PatientIntakeWidget() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['my-intakes'],
    queryFn: listMyIntakes,
  })

  const latest = data?.find(item => OPEN_INTAKE_STATUSES.has(item.status)) ?? data?.[0]
  const meta = latest ? intakeStatusMeta[latest.status] : null

  return (
    <article className="flex flex-col justify-between gap-4 rounded-3xl border border-line bg-paper p-6 shadow-xs">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wide text-pine uppercase">
            <ClipboardList size={16} aria-hidden="true" />
            <span>Hồ sơ tiếp nhận</span>
          </div>
          {meta && <StatusBadge label={meta.label} tone={meta.tone} />}
        </div>

        {isLoading && <p className="text-sm text-quiet">Đang kiểm tra trạng thái tiếp nhận…</p>}
        {isError && <p className="text-sm text-destructive">Không tải được trạng thái tiếp nhận.</p>}
        {!isLoading && !isError && !latest && (
          <p className="text-sm text-quiet">
            Bạn chưa gửi yêu cầu tiếp nhận. Hoàn tất xác minh SĐT và nộp hồ sơ để được phân công bác sĩ.
          </p>
        )}
        {!isLoading && !isError && latest && (
          <div className="space-y-1 text-sm text-quiet">
            <p className="font-semibold text-ink">
              {latest.previouslyExaminedHere ? 'Đã từng khám tại cơ sở' : 'Chưa từng khám tại cơ sở'}
            </p>
            {latest.submittedAt && (
              <p className="text-xs">Gửi lúc: {formatVietnamDateTime(latest.submittedAt)}</p>
            )}
            {latest.response && (
              <p className="rounded-xl border border-line bg-cream-soft px-3 py-2 text-xs text-ink">
                Phản hồi: {latest.response}
              </p>
            )}
          </div>
        )}
      </div>

      <div>
        <Button asChild variant="outline" className="w-full justify-between">
          <Link to="/patient/intake">
            <span>{latest ? 'Quản lý hồ sơ tiếp nhận' : 'Tạo yêu cầu tiếp nhận'}</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </article>
  )
}
