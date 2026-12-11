import { ApiError, authSession, refreshSession } from '@/services/apiClient'
import type { ApiErrorResponse } from '@/types/auth'
import type { AttachmentResponse } from './types'

export const MAX_ATTACHMENT_BYTES = 1_048_576
export const ALLOWED_ATTACHMENT_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
])

async function parseErrorResponse(response: Response): Promise<ApiError> {
  const fallback: ApiErrorResponse = {
    status: response.status,
    code: 'HTTP_ERROR',
    message: 'Máy chủ chưa thể xử lý yêu cầu tệp đính kèm. Vui lòng thử lại.',
  }
  try {
    const payload = (await response.json()) as Partial<ApiErrorResponse> | null
    if (payload && typeof payload.code === 'string' && typeof payload.message === 'string') {
      return new ApiError({
        ...payload,
        status: response.status,
        code: payload.code,
        message: payload.message,
      })
    }
  } catch {
    // Ignore non-JSON error body
  }
  return new ApiError(fallback)
}

export async function fetchWithAuth(url: string, init: RequestInit): Promise<Response> {
  const initial = authSession.get()
  const run = async (token?: string) => {
    const headers = new Headers(init.headers)
    if (token) headers.set('Authorization', `Bearer ${token}`)
    try {
      return await fetch(url, { ...init, headers, credentials: 'same-origin' })
    } catch (error) {
      if (init.signal?.aborted) throw error
      throw new ApiError({
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Không kết nối được máy chủ. Vui lòng thử lại.',
      })
    }
  }

  const first = await run(initial?.accessToken)
  if (first.status !== 401 || !initial || !authSession.get()) {
    if (!first.ok) throw await parseErrorResponse(first)
    return first
  }

  const current = authSession.get()
  const updated = current === initial ? await refreshSession() : current
  if (!updated || updated.user.userId !== initial.user.userId) {
    throw await parseErrorResponse(first)
  }

  const retry = await run(updated.accessToken)
  if (!retry.ok) throw await parseErrorResponse(retry)
  return retry
}

export async function uploadIntakeAttachment(
  intakeId: string,
  file: File,
): Promise<AttachmentResponse> {
  const formData = new FormData()
  formData.append('file', file)
  const response = await fetchWithAuth(`/api/v1/intake-requests/${intakeId}/attachments`, {
    method: 'POST',
    body: formData,
    headers: { Accept: 'application/json' },
  })
  return (await response.json()) as AttachmentResponse
}

export async function fetchAttachmentBlob(
  attachmentId: string,
): Promise<{ blob: Blob; mimeType: string }> {
  const response = await fetchWithAuth(`/api/v1/attachments/${attachmentId}/download`, {
    method: 'GET',
  })
  const blob = await response.blob()
  const mimeType = response.headers.get('Content-Type') || blob.type || 'application/octet-stream'
  return { blob, mimeType }
}
