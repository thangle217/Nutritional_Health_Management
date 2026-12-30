import { useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CalendarPlus, Paperclip, Send, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ALLOWED_ATTACHMENT_MIME_TYPES, MAX_ATTACHMENT_BYTES } from '@/features/intake/fileApi'
import { ApiError } from '@/services/apiClient'
import { sendMessage } from './api'

const schema = z.object({
  body: z.string().trim().max(4000, 'Tin nhắn tối đa 4000 ký tự.'),
  file: z.instanceof(File).nullable()
    .refine(f => !f || (f.size > 0 && f.size <= MAX_ATTACHMENT_BYTES), 'Chọn tệp có dữ liệu, tối đa 1 MB.')
    .refine(f => !f || ALLOWED_ATTACHMENT_MIME_TYPES.has(f.type), 'Chọn tệp PDF, JPG hoặc PNG.'),
  followUp: z.boolean(),
}).refine(v => v.body || v.file || v.followUp, { path: ['body'], message: 'Nhập nội dung hoặc chọn tệp.' })
  .refine(v => !v.followUp || !v.file, { path: ['file'], message: 'Hãy gửi tệp trong một tin nhắn riêng.' })
type Draft = z.infer<typeof schema>
const defaults: Draft = { body: '', file: null, followUp: false }

export function Composer({ threadId, clinician, onSent }: { threadId: string; clinician: boolean; onSent: () => void }) {
  const form = useForm<Draft>({ resolver: zodResolver(schema), defaultValues: defaults })
  const input = useRef<HTMLInputElement>(null)
  const requestId = useRef<string | null>(null)
  const cache = useQueryClient()
  const selectedFile = useWatch({ control: form.control, name: 'file' })
  const send = useMutation({
    mutationFn: (draft: Draft) => {
      requestId.current ??= crypto.randomUUID()
      return sendMessage(threadId, requestId.current, draft.body, draft.file, draft.followUp)
    },
    onSuccess: async () => {
      requestId.current = null
      form.reset(defaults)
      if (input.current) input.current.value = ''
      onSent()
      await cache.invalidateQueries({ queryKey: ['messages', threadId] })
    },
  })
  const errors = form.formState.errors
  return <form noValidate className="space-y-3 border-t border-line pt-4" onChange={() => { requestId.current = null; send.reset() }}
    onSubmit={form.handleSubmit(draft => send.mutate(draft))}>
    <fieldset disabled={send.isPending} className="min-w-0 space-y-3">
      <label className="block text-sm font-semibold">Nội dung tin nhắn
        <textarea
          {...form.register('body')}
          rows={3}
          maxLength={4000}
          className="mt-1 block w-full rounded-xl border border-line bg-cream-soft p-3"
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              if (!send.isPending) {
                void form.handleSubmit(draft => send.mutate(draft))()
              }
            }
          }}
        />
      </label>
      <p className="text-xs text-quiet">Nhấn Enter để gửi · Shift + Enter để xuống dòng</p>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="button button-outline min-h-9 cursor-pointer px-3.5 py-1.5 text-xs">
          <Paperclip size={14} aria-hidden="true" />
          <span>Chọn tệp đính kèm (PDF, JPG, PNG ≤ 1 MB)</span>
          <input type="file" ref={input} accept="application/pdf,image/jpeg,image/png" className="sr-only"
            onChange={e => form.setValue('file', e.target.files?.[0] ?? null, { shouldValidate: true })} />
        </label>
        {selectedFile ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-cream-soft px-3 py-1 text-xs font-semibold text-ink">
            <span>{selectedFile.name}</span>
            <button
              type="button"
              aria-label="Bỏ chọn tệp"
              onClick={() => {
                form.setValue('file', null, { shouldValidate: true })
                if (input.current) input.current.value = ''
              }}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </span>
        ) : (
          <span className="text-xs text-quiet">Chưa chọn tệp</span>
        )}
      </div>
      {clinician && <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" {...form.register('followUp')} /> <CalendarPlus size={16} aria-hidden="true" /> Đề nghị tái khám
      </label>}
      {(errors.body || errors.file) && <p role="alert" className="form-error">{errors.body?.message ?? errors.file?.message}</p>}
      {send.error && <p role="alert" className="form-error">{send.error instanceof ApiError ? send.error.message : 'Gửi chưa thành công. Vui lòng thử lại.'}</p>}
      <Button type="submit"><Send size={16} aria-hidden="true" />{send.isPending ? 'Đang gửi…' : 'Gửi tin nhắn'}</Button>
    </fieldset>
  </form>
}
