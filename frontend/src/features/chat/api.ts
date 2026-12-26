import { apiClient } from '@/services/apiClient'
import { fetchWithAuth } from '@/features/intake/fileApi'
import type { AttachmentResponse } from '@/features/intake/types'

export interface Page<T> { content: T[]; hasNext: boolean }
export interface ChatThread {
  id: string
  patientId: string
  peerName: string
  callPhone: string | null
  active: boolean
  assignmentStatus?: string
}
export interface Message {
  id: string
  senderId: string | null
  body: string | null
  kind: string
  appointmentId: string | null
  createdAt: string
  attachments: AttachmentResponse[]
}

export function listThreads(page: number, patientId: string | null) {
  const query = new URLSearchParams({ page: String(page), size: '30' })
  if (patientId) query.set('patientId', patientId)
  return apiClient<Page<ChatThread>>('/conversations?' + query)
}

export function listMessages(threadId: string, page: number) {
  return apiClient<Page<Message>>('/conversations/' + threadId + '/messages?page=' + page + '&size=30')
}

export async function sendMessage(threadId: string, requestId: string, body: string, file: File | null, followUp: boolean) {
  const path = '/conversations/' + threadId + '/messages'
  if (file) {
    const data = new FormData()
    data.append('requestId', requestId)
    data.append('body', body)
    data.append('file', file)
    await fetchWithAuth('/api/v1' + path, { method: 'POST', body: data })
  } else {
    await apiClient(path, { method: 'POST', body: { requestId, body, followUp } })
  }
}
