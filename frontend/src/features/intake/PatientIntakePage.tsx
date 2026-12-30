import { HealthIllustration } from '@/components/shared/HealthIllustration'
import { useEffect, useRef, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Eye, FilePlus2, Paperclip, PhoneCall, Send, Trash2, Undo2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import { useAuth } from '@/app/authContext'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import { AttachmentPreviewModal } from './AttachmentPreviewModal'
import {
  createIntake,
  deleteDraftIntake,
  listAvailableDoctors,
  listMyIntakes,
  submitIntake,
  updateIntake,
  withdrawIntake,
} from './api'
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  MAX_ATTACHMENT_BYTES,
  uploadIntakeAttachment,
} from './fileApi'
import {
  formatFileSize,
  formatVietnamDateTime,
  intakeStatusMeta,
  OPEN_INTAKE_STATUSES,
} from './status'
import type { AttachmentResponse, IntakeResponse } from './types'

const intakeFormSchema = z.object({
  previouslyExaminedHere: z.boolean(),
  requestedDoctorId: z.string().optional(),
  facilityVisitRef: z.string().max(120, 'Mã/lượt khám tối đa 120 ký tự.').optional(),
  declarationNotes: z.string().max(2000, 'Ghi chú tối đa 2000 ký tự.').optional(),
})

type IntakeFormValues = z.infer<typeof intakeFormSchema>

function toNullable(value?: string): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

export function PatientIntakePage() {
  const { user } = useAuth()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [actionError, setActionError] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [previewAttachment, setPreviewAttachment] = useState<AttachmentResponse | null>(null)

  const intakesQuery = useQuery({
    queryKey: ['my-intakes'],
    queryFn: listMyIntakes,
    refetchInterval: query => user?.portalAccess === 'LIMITED' &&
      query.state.data?.some(item => item.status === 'SUBMITTED' || item.status === 'VERIFIED')
      ? 15000 : false,
  })

  const doctorsQuery = useQuery({
    queryKey: ['intake-doctors'],
    queryFn: listAvailableDoctors,
  })

  const intakes = intakesQuery.data ?? []
  const openIntake = intakes.find(item => OPEN_INTAKE_STATUSES.has(item.status)) ?? null
  const closedIntakes = intakes.filter(item => !OPEN_INTAKE_STATUSES.has(item.status))

  const createForm = useForm<IntakeFormValues>({
    resolver: zodResolver(intakeFormSchema),
    defaultValues: {
      previouslyExaminedHere: false,
      requestedDoctorId: '',
      facilityVisitRef: '',
      declarationNotes: '',
    },
  })

  const editForm = useForm<IntakeFormValues>({
    resolver: zodResolver(intakeFormSchema),
    defaultValues: {
      previouslyExaminedHere: false,
      requestedDoctorId: '',
      facilityVisitRef: '',
      declarationNotes: '',
    },
  })

  const lastLoadedIntakeIdRef = useRef<string | null>(null)
  useEffect(() => {
    if (!openIntake) return
    if (openIntake.id === lastLoadedIntakeIdRef.current && editForm.formState.isDirty) return
    lastLoadedIntakeIdRef.current = openIntake.id
    editForm.reset({
      previouslyExaminedHere: openIntake.previouslyExaminedHere,
      requestedDoctorId: openIntake.requestedDoctorId ?? '',
      facilityVisitRef: openIntake.facilityVisitRef ?? '',
      declarationNotes: openIntake.declarationNotes ?? '',
    })
  }, [
    openIntake?.id,
    openIntake?.previouslyExaminedHere,
    openIntake?.requestedDoctorId,
    openIntake?.facilityVisitRef,
    openIntake?.declarationNotes,
    editForm,
    openIntake,
  ])

  async function refreshIntakes() {
    await queryClient.invalidateQueries({ queryKey: ['my-intakes'] })
  }

  const createMutation = useMutation({
    mutationFn: (payload: { values: IntakeFormValues; submitNow: boolean }) =>
      createIntake({
        previouslyExaminedHere: payload.values.previouslyExaminedHere,
        requestedDoctorId: toNullable(payload.values.requestedDoctorId),
        facilityVisitRef: toNullable(payload.values.facilityVisitRef),
        declarationNotes: toNullable(payload.values.declarationNotes),
        submitNow: payload.submitNow,
      }),
    onSuccess: async (_created, variables) => {
      setActionError(null)
      toast(
        variables.submitNow
          ? 'Đã gửi yêu cầu tiếp nhận tới Trưởng khoa.'
          : 'Đã lưu nháp hồ sơ tiếp nhận.',
      )
      await refreshIntakes()
    },
    onError: error => {
      setActionError(error instanceof ApiError ? error.message : 'Không thể lưu yêu cầu tiếp nhận.')
    },
  })

  const updateMutation = useMutation({
    mutationFn: (payload: { id: string; values: IntakeFormValues }) =>
      updateIntake(payload.id, {
        previouslyExaminedHere: payload.values.previouslyExaminedHere,
        requestedDoctorId: toNullable(payload.values.requestedDoctorId),
        facilityVisitRef: toNullable(payload.values.facilityVisitRef),
        declarationNotes: toNullable(payload.values.declarationNotes),
      }),
    onSuccess: async (_updated, variables) => {
      setActionError(null)
      editForm.reset(variables.values)
      toast('Đã cập nhật thông tin hồ sơ tiếp nhận.')
      await refreshIntakes()
    },
    onError: error => {
      setActionError(error instanceof ApiError ? error.message : 'Không thể cập nhật hồ sơ.')
    },
  })

  const submitMutation = useMutation({
    mutationFn: (id: string) => submitIntake(id),
    onSuccess: async () => {
      setActionError(null)
      toast('Đã nộp hồ sơ tiếp nhận để Trưởng khoa xem xét.')
      await refreshIntakes()
    },
    onError: error => {
      setActionError(error instanceof ApiError ? error.message : 'Không thể nộp hồ sơ tiếp nhận.')
    },
  })

  const withdrawMutation = useMutation({
    mutationFn: (id: string) => withdrawIntake(id),
    onSuccess: async () => {
      setActionError(null)
      toast('Đã rút yêu cầu tiếp nhận.')
      await refreshIntakes()
    },
    onError: error => {
      setActionError(error instanceof ApiError ? error.message : 'Không thể rút hồ sơ.')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteDraftIntake(id),
    onSuccess: async () => {
      setActionError(null)
      toast('Đã xóa bản nháp tiếp nhận.')
      await refreshIntakes()
    },
    onError: error => {
      setActionError(error instanceof ApiError ? error.message : 'Không thể xóa bản nháp.')
    },
  })

  const uploadMutation = useMutation({
    mutationFn: ({ intakeId, file }: { intakeId: string; file: File }) =>
      uploadIntakeAttachment(intakeId, file),
    onSuccess: async () => {
      setUploadError(null)
      toast('Đã tải lên tệp minh chứng.')
      await refreshIntakes()
    },
    onError: error => {
      setUploadError(error instanceof ApiError ? error.message : 'Không thể tải tệp đính kèm.')
    },
  })

  function handleFileChange(intakeId: string, event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(file.type)) {
      setUploadError('Chỉ chấp nhận tệp định dạng PDF, JPG hoặc PNG.')
      return
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setUploadError('Kích thước tệp vượt quá giới hạn 1 MB hiện tại.')
      return
    }
    setUploadError(null)
    uploadMutation.mutate({ intakeId, file })
  }

  if (intakesQuery.isLoading) return <LoadingState />

  if (intakesQuery.isError) {
    if (intakesQuery.error instanceof ApiError && intakesQuery.error.response.status === 403) {
      return <ForbiddenState home="/patient" />
    }
    const msg =
      intakesQuery.error instanceof ApiError
        ? intakesQuery.error.message
        : 'Không tải được danh sách hồ sơ tiếp nhận.'
    return <ErrorState message={msg} onRetry={() => void intakesQuery.refetch()} />
  }

  const phoneVerified = Boolean(user?.phoneVerified)
  const doctors = doctorsQuery.data ?? []

  return (
    <div className="space-y-6">
      <header className="border-b border-line pb-4">
        <h1 className="health-page-title text-2xl font-extrabold text-ink"><HealthIllustration kind="report" /> Hồ sơ tiếp nhận điều trị</h1>
        <p className="mt-1 text-sm text-quiet">Gửi hồ sơ để khoa xác minh và phân công bác sĩ theo dõi.</p>
      </header>

      {!phoneVerified && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#fcd34d] bg-[#fef3c7] px-5 py-4 text-sm text-[#92400e]"
        >
          <div className="flex items-start gap-3">
            <PhoneCall size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-bold">Số điện thoại chưa được xác minh</p>
              <p className="mt-0.5">
                Bạn có thể lưu bản nháp và xác minh số điện thoại trước khi nộp.
              </p>
            </div>
          </div>
          <Button asChild variant="outline" className="min-h-9 px-4 py-1.5 text-xs">
              <Link to="/verify-phone">Xác minh số điện thoại</Link>
          </Button>
        </div>
      )}

      {actionError && (
        <div role="alert" className="form-error">
          {actionError}
        </div>
      )}

      {openIntake ? (
        <OpenIntakeCard
          intake={openIntake}
          doctors={doctors}
          phoneVerified={phoneVerified}
          editForm={editForm}
          uploadError={uploadError}
          isMutating={
            updateMutation.isPending ||
            submitMutation.isPending ||
            withdrawMutation.isPending ||
            deleteMutation.isPending
          }
          isUploading={uploadMutation.isPending}
          onSaveChanges={values => updateMutation.mutate({ id: openIntake.id, values })}
          onSubmit={() => submitMutation.mutate(openIntake.id)}
          onWithdraw={() => withdrawMutation.mutate(openIntake.id)}
          onDeleteDraft={() => deleteMutation.mutate(openIntake.id)}
          onFileChange={event => handleFileChange(openIntake.id, event)}
          onPreview={setPreviewAttachment}
        />
      ) : (
        <section className="rounded-3xl border border-line bg-paper p-6 shadow-xs sm:p-8">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-ink">Yêu cầu tiếp nhận mới</h2>
            <p className="mt-1 text-sm text-quiet">
              Lưu bản nháp trước nếu bạn cần đính kèm minh chứng.
            </p>
          </div>

          <form
            noValidate
            className="grid gap-5"
            onSubmit={createForm.handleSubmit(values =>
              createMutation.mutate({ values, submitNow: true }),
            )}
          >
            <IntakeFields
              idPrefix="create"
              form={createForm}
              doctors={doctors}
            />

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={createMutation.isPending}
                onClick={createForm.handleSubmit(values =>
                  createMutation.mutate({ values, submitNow: false }),
                )}
              >
                <FilePlus2 size={16} aria-hidden="true" />
                <span>Lưu nháp</span>
              </Button>
              <Button type="submit" disabled={!phoneVerified || createMutation.isPending}>
                <Send size={16} aria-hidden="true" />
                <span>{createMutation.isPending ? 'Đang gửi…' : 'Lưu & Nộp ngay'}</span>
              </Button>
            </div>
          </form>
        </section>
      )}

      <section className="rounded-3xl border border-line bg-paper p-6 shadow-xs sm:p-8">
        <h2 className="mb-4 text-lg font-bold text-ink">Lịch sử yêu cầu tiếp nhận</h2>
        {closedIntakes.length === 0 ? (
          <EmptyState message="Chưa có hồ sơ tiếp nhận đã đóng nào." />
        ) : (
          <div className="grid gap-4">
            {closedIntakes.map(item => {
              const meta = intakeStatusMeta[item.status]
              return (
                <article
                  key={item.id}
                  className="rounded-2xl border border-line bg-cream-soft p-5 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge label={meta.label} tone={meta.tone} />
                    <span className="text-xs text-quiet">
                      Gửi lúc: {formatVietnamDateTime(item.submittedAt)}
                    </span>
                  </div>
                  <div className="mt-3 grid gap-1 text-ink sm:grid-cols-2">
                    <p>
                      <span className="font-semibold">Tình trạng khám:</span>{' '}
                      {item.previouslyExaminedHere ? 'Đã từng khám tại cơ sở' : 'Chưa từng khám'}
                    </p>
                    <p>
                      <span className="font-semibold">Mã lượt khám:</span>{' '}
                      {item.facilityVisitRef || '—'}
                    </p>
                  </div>
                  {item.response && (
                    <p className="mt-3 rounded-xl border border-line bg-paper px-3.5 py-2.5 text-xs text-ink">
                      <span className="font-bold">Phản hồi Trưởng khoa:</span> {item.response}
                    </p>
                  )}
                  {item.attachments.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {item.attachments.map(att => (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() => setPreviewAttachment(att)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1 text-xs font-semibold text-pine hover:border-pine"
                        >
                          <Eye size={13} aria-hidden="true" />
                          <span>{att.fileName}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>

      <AttachmentPreviewModal
        attachment={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
      />
    </div>
  )
}

function IntakeFields({
  idPrefix,
  form,
  doctors,
}: {
  idPrefix: string
  form: ReturnType<typeof useForm<IntakeFormValues>>
  doctors: { doctorId: string; fullName: string; specialty: string | null }[]
}) {
  const {
    register,
    formState: { errors },
  } = form

  return (
    <>
      <div className="rounded-2xl border border-line bg-cream-soft p-4">
        <label className="flex cursor-pointer items-start gap-3 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            className="mt-1 size-4 accent-pine"
            {...register('previouslyExaminedHere')}
          />
          <span>
            Tôi đã từng khám trực tiếp tại cơ sở dinh dưỡng này
            <span className="mt-0.5 block text-xs font-normal text-quiet">
              Đánh dấu nếu bạn có hồ sơ/mã lượt khám trước đó để Trưởng khoa đối chiếu.
            </span>
          </span>
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="form-field">
          <label htmlFor={`${idPrefix}-doctor`}>Nguyện vọng bác sĩ (chỉ để tham khảo)</label>
          <select
            id={`${idPrefix}-doctor`}
            className="min-h-12 w-full rounded-xl border border-input bg-cream px-4 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
            {...register('requestedDoctorId')}
          >
            <option value="">-- Không chọn cụ thể --</option>
            {doctors.map(doc => (
              <option key={doc.doctorId} value={doc.doctorId}>
                {doc.fullName}
                {doc.specialty ? ` (${doc.specialty})` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label htmlFor={`${idPrefix}-visit-ref`}>Mã hồ sơ / Số phiếu khám cơ sở</label>
          <input
            id={`${idPrefix}-visit-ref`}
            type="text"
            placeholder="Ví dụ: HS-2026-001"
            aria-invalid={Boolean(errors.facilityVisitRef)}
            {...register('facilityVisitRef')}
          />
          {errors.facilityVisitRef && (
            <p className="field-error">{errors.facilityVisitRef.message}</p>
          )}
        </div>
      </div>

      <div className="form-field">
        <label htmlFor={`${idPrefix}-notes`}>Mô tả nhu cầu &amp; thông tin bổ sung</label>
        <textarea
          id={`${idPrefix}-notes`}
          rows={3}
          placeholder="Ghi rõ mục tiêu dinh dưỡng, tình trạng khám gần nhất hoặc giấy tờ đính kèm…"
          aria-invalid={Boolean(errors.declarationNotes)}
          className="w-full rounded-xl border border-input bg-cream px-4 py-3 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
          {...register('declarationNotes')}
        />
        {errors.declarationNotes && (
          <p className="field-error">{errors.declarationNotes.message}</p>
        )}
      </div>
    </>
  )
}

function OpenIntakeCard({
  intake,
  doctors,
  phoneVerified,
  editForm,
  uploadError,
  isMutating,
  isUploading,
  onSaveChanges,
  onSubmit,
  onWithdraw,
  onDeleteDraft,
  onFileChange,
  onPreview,
}: {
  intake: IntakeResponse
  doctors: { doctorId: string; fullName: string; specialty: string | null }[]
  phoneVerified: boolean
  editForm: ReturnType<typeof useForm<IntakeFormValues>>
  uploadError: string | null
  isMutating: boolean
  isUploading: boolean
  onSaveChanges: (values: IntakeFormValues) => void
  onSubmit: () => void
  onWithdraw: () => void
  onDeleteDraft: () => void
  onFileChange: (event: React.ChangeEvent<HTMLInputElement>) => void
  onPreview: (attachment: AttachmentResponse) => void
}) {
  const meta = intakeStatusMeta[intake.status]
  const editable = intake.status === 'DRAFT' || intake.status === 'NEEDS_INFORMATION'

  return (
    <section className="space-y-5 rounded-3xl border border-line bg-paper p-6 shadow-xs sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="mt-0.5 text-lg font-bold text-ink">
            {intake.status === 'SUBMITTED'
              ? 'Đang chờ Trưởng khoa xét duyệt'
              : intake.status === 'NEEDS_INFORMATION'
                ? 'Trưởng khoa yêu cầu bổ sung thông tin'
                : 'Bản nháp yêu cầu tiếp nhận'}
          </h2>
        </div>
        <StatusBadge label={meta.label} tone={meta.tone} />
      </div>

      {intake.response && (
        <div
          role="status"
          className="rounded-2xl border border-[#fcd34d] bg-[#fef3c7] px-4 py-3 text-sm text-[#92400e]"
        >
          <span className="font-bold">Ghi chú từ Trưởng khoa:</span> {intake.response}
        </div>
      )}

      {editable ? (
        <form
          noValidate
          className="grid gap-4"
          onSubmit={editForm.handleSubmit(onSaveChanges)}
        >
          <IntakeFields idPrefix="edit" form={editForm} doctors={doctors} />

          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button type="submit" variant="outline" disabled={isMutating}>
              Lưu thay đổi
            </Button>
            <Button
              type="button"
              disabled={!phoneVerified || isMutating}
              onClick={onSubmit}
            >
              <Send size={16} aria-hidden="true" />
              <span>Nộp hồ sơ</span>
            </Button>
          </div>
        </form>
      ) : (
        <div className="grid gap-2 rounded-2xl border border-line bg-cream-soft p-4 text-sm sm:grid-cols-2">
          <p>
            <span className="font-semibold">Tình trạng khám:</span>{' '}
            {intake.previouslyExaminedHere ? 'Đã từng khám tại cơ sở' : 'Chưa từng khám'}
          </p>
          <p>
            <span className="font-semibold">Nguyện vọng BS (tham khảo):</span>{' '}
            {intake.requestedDoctorName || 'Không chọn'}
          </p>
          <p>
            <span className="font-semibold">Mã lượt khám:</span> {intake.facilityVisitRef || '—'}
          </p>
          <p>
            <span className="font-semibold">Nộp lúc:</span>{' '}
            {formatVietnamDateTime(intake.submittedAt)}
          </p>
          {intake.declarationNotes && (
            <p className="sm:col-span-2">
              <span className="font-semibold">Ghi chú:</span> {intake.declarationNotes}
            </p>
          )}
        </div>
      )}

      <div className="space-y-3 border-t border-line pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-ink">Tệp minh chứng đính kèm</h3>
            <p className="text-xs text-quiet">Hỗ trợ PDF, JPG, PNG (tối đa 1 MB mỗi tệp).</p>
          </div>
          {editable && (
            <label className="button button-outline cursor-pointer px-4 py-2 text-xs">
              <Paperclip size={15} aria-hidden="true" />
              <span>{isUploading ? 'Đang tải lên…' : 'Tải lên minh chứng'}</span>
              <input
                type="file"
                className="sr-only"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                disabled={isUploading}
                onChange={onFileChange}
              />
            </label>
          )}
        </div>

        {uploadError && (
          <p role="alert" className="field-error">
            {uploadError}
          </p>
        )}

        {intake.attachments.length === 0 ? (
          <p className="text-xs text-quiet">Chưa có tệp minh chứng nào được đính kèm.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {intake.attachments.map(att => (
              <li
                key={att.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-cream-soft px-4 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{att.fileName}</p>
                  <p className="text-quiet">{formatFileSize(att.sizeBytes)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onPreview(att)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-paper px-3 py-1.5 font-semibold text-pine hover:border-pine"
                >
                  <Eye size={13} aria-hidden="true" />
                  <span>Xem</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
        <ConfirmDialog
          trigger={
            <Button type="button" variant="outline" disabled={isMutating}>
              <Undo2 size={15} aria-hidden="true" />
              <span>Rút hồ sơ</span>
            </Button>
          }
          title="Rút yêu cầu tiếp nhận?"
          description="Hồ sơ sẽ chuyển sang trạng thái Đã rút và bạn có thể tạo lại hồ sơ mới sau đó."
          confirmLabel="Xác nhận rút"
          onConfirm={onWithdraw}
        />

        {intake.status === 'DRAFT' && (
          <ConfirmDialog
            trigger={
              <Button type="button" variant="danger" disabled={isMutating}>
                <Trash2 size={15} aria-hidden="true" />
                <span>Xóa bản nháp</span>
              </Button>
            }
            title="Xóa bản nháp tiếp nhận?"
            description="Bản nháp và các tệp đính kèm trong bản nháp này sẽ bị xóa vĩnh viễn."
            confirmLabel="Xóa bản nháp"
            onConfirm={onDeleteDraft}
          />
        )}
      </div>
    </section>
  )
}
