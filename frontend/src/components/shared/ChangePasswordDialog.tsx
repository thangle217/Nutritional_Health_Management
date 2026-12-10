import { useEffect, useId, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Eye, EyeOff, KeyRound, X } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { z } from 'zod'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { password } from '@/features/auth/forms'
import { ApiError, apiClient, authSession } from '@/services/apiClient'

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Nhập mật khẩu hiện tại.').max(72, 'Mật khẩu tối đa 72 ký tự.'),
    newPassword: password,
    confirmPassword: z.string().min(1, 'Xác nhận mật khẩu mới.'),
  })
  .refine(values => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Mật khẩu xác nhận không khớp.',
  })

type ChangePasswordValues = z.infer<typeof changePasswordSchema>

export function ChangePasswordDialog({
  triggerClassName,
  label = 'Đổi mật khẩu',
}: {
  triggerClassName?: string
  label?: string
}) {
  const [open, setOpen] = useState(false)
  const [showPasswords, setShowPasswords] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const titleId = useId()
  const toast = useToast()
  const navigate = useNavigate()

  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  })

  useEffect(() => {
    if (!open) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open])

  const mutation = useMutation({
    mutationFn: (values: ChangePasswordValues) =>
      apiClient<void>('/auth/change-password', {
        method: 'POST',
        body: {
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
        },
      }),
    onSuccess: () => {
      setSubmitError(null)
      form.reset()
      setOpen(false)
      authSession.set(null)
      toast('Đã đổi mật khẩu. Vui lòng đăng nhập lại bằng mật khẩu mới.')
      navigate('/login', { replace: true })
    },
    onError: error => {
      setSubmitError(
        error instanceof ApiError
          ? error.message
          : 'Không thể đổi mật khẩu. Vui lòng kiểm tra lại mật khẩu hiện tại.',
      )
    },
  })

  function openModal() {
    setSubmitError(null)
    setShowPasswords(false)
    setOpen(true)
  }

  function closeModal() {
    setOpen(false)
    setSubmitError(null)
  }

  const inputType = showPasswords ? 'text' : 'password'

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        className={
          triggerClassName ??
          'inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-paper transition hover:bg-white/20'
        }
      >
        <KeyRound size={15} aria-hidden="true" />
        <span>{label}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 text-left text-ink">
          <div className="dialog-overlay" aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="relative z-50 w-full max-w-md rounded-3xl border border-line bg-paper p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id={titleId} className="flex items-center gap-2 text-lg font-extrabold text-ink">
                  <KeyRound size={18} className="text-pine" aria-hidden="true" />
                  Đổi mật khẩu (UC-AUTH-02)
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-quiet">
                  Sau khi cập nhật, toàn bộ phiên đăng nhập hiện tại sẽ được thu hồi để bảo mật tài khoản.
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp thoại đổi mật khẩu"
                onClick={closeModal}
                className="grid size-9 shrink-0 place-items-center rounded-xl text-quiet transition-colors hover:bg-cream hover:text-ink"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            {submitError && (
              <div role="alert" className="form-error mt-4">
                {submitError}
              </div>
            )}

            <form
              noValidate
              className="mt-4 grid gap-3.5"
              onSubmit={form.handleSubmit(values => mutation.mutate(values))}
            >
              <div className="form-field">
                <label htmlFor="staff-pw-current">Mật khẩu hiện tại</label>
                <input
                  id="staff-pw-current"
                  type={inputType}
                  autoComplete="current-password"
                  aria-invalid={Boolean(form.formState.errors.currentPassword)}
                  {...form.register('currentPassword')}
                />
                {form.formState.errors.currentPassword && (
                  <p className="field-error">{form.formState.errors.currentPassword.message}</p>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="staff-pw-new">Mật khẩu mới</label>
                <input
                  id="staff-pw-new"
                  type={inputType}
                  autoComplete="new-password"
                  aria-invalid={Boolean(form.formState.errors.newPassword)}
                  {...form.register('newPassword')}
                />
                {form.formState.errors.newPassword && (
                  <p className="field-error">{form.formState.errors.newPassword.message}</p>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="staff-pw-confirm">Xác nhận mật khẩu mới</label>
                <input
                  id="staff-pw-confirm"
                  type={inputType}
                  autoComplete="new-password"
                  aria-invalid={Boolean(form.formState.errors.confirmPassword)}
                  {...form.register('confirmPassword')}
                />
                {form.formState.errors.confirmPassword && (
                  <p className="field-error">{form.formState.errors.confirmPassword.message}</p>
                )}
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setShowPasswords(prev => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-pine transition-colors hover:bg-cream"
                >
                  {showPasswords ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                  <span>{showPasswords ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}</span>
                </button>
              </div>

              <div className="mt-2 flex flex-wrap justify-end gap-2.5">
                <Button type="button" variant="outline" onClick={closeModal}>
                  Hủy bỏ
                </Button>
                <Button type="submit" disabled={mutation.isPending}>
                  {mutation.isPending ? 'Đang cập nhật…' : 'Cập nhật mật khẩu'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
