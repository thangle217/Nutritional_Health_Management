import { useEffect, useState } from 'react'
import { Download, FileText, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ErrorState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import { fetchAttachmentBlob } from './fileApi'
import type { AttachmentResponse } from './types'

export function AttachmentPreviewModal({
  attachment,
  onClose,
}: {
  attachment: AttachmentResponse | null
  onClose: () => void
}) {
  if (!attachment) return null
  return <AttachmentPreviewDialog key={attachment.id} attachment={attachment} onClose={onClose} />
}

function AttachmentPreviewDialog({
  attachment,
  onClose,
}: {
  attachment: AttachmentResponse
  onClose: () => void
}) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null)
  const [mimeType, setMimeType] = useState<string>(attachment.mimeType)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    let createdUrl: string | null = null

    fetchAttachmentBlob(attachment.id)
      .then(({ blob, mimeType: detectedMime }) => {
        if (!active) return
        createdUrl = URL.createObjectURL(blob)
        setObjectUrl(createdUrl)
        setMimeType(detectedMime || attachment.mimeType)
        setError(null)
      })
      .catch(err => {
        if (!active) return
        setError(err instanceof ApiError ? err.message : 'Không thể tải tệp minh chứng.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      if (createdUrl) URL.revokeObjectURL(createdUrl)
    }
  }, [attachment.id, attachment.mimeType])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const isImage = mimeType.startsWith('image/')
  const isPdf = mimeType === 'application/pdf'

  return (
    <div className="dialog-overlay flex items-center justify-center p-4" role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="attachment-preview-title"
        className="relative z-50 flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-line bg-paper shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line bg-cream-soft px-6 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <FileText size={18} className="shrink-0 text-pine" aria-hidden="true" />
            <h2 id="attachment-preview-title" className="truncate text-base font-bold text-ink">
              {attachment.fileName}
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {objectUrl && (
              <Button asChild variant="outline" className="min-h-9 px-3.5 py-1.5 text-xs">
                <a href={objectUrl} download={attachment.fileName}>
                  <Download size={14} aria-hidden="true" />
                  <span>Tải xuống</span>
                </a>
              </Button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng xem trước"
              className="inline-flex size-9 items-center justify-center rounded-full border border-line bg-paper text-ink transition hover:bg-cream"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="min-h-64 flex-1 overflow-auto bg-cream p-4">
          {loading && <LoadingState />}
          {error && <ErrorState message={error} />}
          {!loading && !error && objectUrl && isImage && (
            <img
              src={objectUrl}
              alt={attachment.fileName}
              className="mx-auto max-h-[70dvh] rounded-2xl border border-line object-contain shadow-xs"
            />
          )}
          {!loading && !error && objectUrl && isPdf && (
            <iframe
              title={attachment.fileName}
              src={objectUrl}
              className="h-[70dvh] w-full rounded-2xl border border-line bg-white"
            />
          )}
          {!loading && !error && objectUrl && !isImage && !isPdf && (
            <div className="view-state">
              <p>Định dạng tệp không hỗ trợ xem trực tiếp. Vui lòng tải xuống để xem.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
