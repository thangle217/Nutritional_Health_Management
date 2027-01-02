import { useState } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { notifyErrorToast } from './toastContext'
import { ToastProvider } from './ToastProvider'

function InlineErrorTrigger({ message }: { message: string }) {
  const [error, setError] = useState<string | null>(null)
  return (
    <div>
      <button type="button" onClick={() => setError(message)}>
        Gây lỗi
      </button>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

describe('ToastProvider error popups', () => {
  it('mirrors inline .form-error messages to a dismissible right-corner error popup while keeping inline alert', async () => {
    const text = 'Mỗi ngày trong kỳ chỉ định phải có ít nhất 1 món ăn trước khi ban hành.'
    render(
      <ToastProvider>
        <InlineErrorTrigger message={text} />
      </ToastProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Gây lỗi' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(text)
    const popup = await screen.findByRole('status')
    expect(popup).toHaveAttribute('data-toast-tone', 'error')
    expect(popup).toHaveTextContent(`Lỗi: ${text}`)

    fireEvent.click(screen.getByRole('button', { name: 'Đóng thông báo' }))
    await waitFor(() => {
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
    })
    expect(screen.getByRole('alert')).toHaveTextContent(text)
  })

  it('shows popup from notifyErrorToast and deduplicates concurrent identical inline error', async () => {
    const text = 'Không thể kết nối máy chủ.'
    render(
      <ToastProvider>
        <InlineErrorTrigger message={text} />
      </ToastProvider>,
    )

    notifyErrorToast(text)
    fireEvent.click(screen.getByRole('button', { name: 'Gây lỗi' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(text)
    await waitFor(() => {
      expect(screen.getAllByRole('status')).toHaveLength(1)
    })
    expect(screen.getByRole('status')).toHaveTextContent(`Lỗi: ${text}`)
  })
})
