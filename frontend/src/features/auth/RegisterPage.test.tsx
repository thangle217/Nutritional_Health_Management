import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { RegisterPage } from './RegisterPage'

afterEach(() => vi.unstubAllGlobals())

function renderRegister() {
  return render(
    <MemoryRouter initialEntries={['/register']}>
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email" element={<h1>Xác minh email</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

it('validates password confirmation mismatch and then posts normalized +84 E.164 phone without confirmPassword', async () => {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 201 }))
  vi.stubGlobal('fetch', fetchMock)
  const user = userEvent.setup()

  renderRegister()

  expect(screen.getByText('+84')).toBeVisible()
  await user.type(screen.getByLabelText('Họ và tên'), 'Nguyễn Văn Test')
  await user.type(screen.getByLabelText('Email'), 'newpatient@example.com')
  await user.type(screen.getByLabelText('Số điện thoại'), '0901 234 567')
  await user.type(screen.getByLabelText('Mật khẩu'), 'Secret123')
  await user.type(screen.getByLabelText('Xác nhận mật khẩu'), 'Wrong123')
  await user.click(screen.getByRole('button', { name: 'Đăng ký' }))

  expect(await screen.findByText('Mật khẩu xác nhận không khớp.')).toBeVisible()
  expect(fetchMock).not.toHaveBeenCalled()

  const confirmInput = screen.getByLabelText('Xác nhận mật khẩu')
  await user.clear(confirmInput)
  await user.type(confirmInput, 'Secret123')
  await user.click(screen.getByRole('button', { name: 'Đăng ký' }))

  expect(await screen.findByRole('heading', { name: 'Xác minh email' })).toBeInTheDocument()
  expect(fetchMock).toHaveBeenCalledWith('/api/v1/auth/register', expect.objectContaining({
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Nguyễn Văn Test',
      email: 'newpatient@example.com',
      phone: '+84901234567',
      password: 'Secret123',
    }),
  }))
})

it('updates dial code prefix when switching country and normalizes local phone number', async () => {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 201 }))
  vi.stubGlobal('fetch', fetchMock)
  const user = userEvent.setup()

  renderRegister()

  await user.selectOptions(screen.getByLabelText('Quốc gia'), '+65')
  expect(screen.getByText('+65')).toBeVisible()

  await user.type(screen.getByLabelText('Họ và tên'), 'Tran Singapore')
  await user.type(screen.getByLabelText('Email'), 'sgpatient@example.com')
  await user.type(screen.getByLabelText('Số điện thoại'), '8123 4567')
  await user.type(screen.getByLabelText('Mật khẩu'), 'Secret123')
  await user.type(screen.getByLabelText('Xác nhận mật khẩu'), 'Secret123')
  await user.click(screen.getByRole('button', { name: 'Đăng ký' }))

  expect(await screen.findByRole('heading', { name: 'Xác minh email' })).toBeInTheDocument()
  expect(fetchMock).toHaveBeenCalledWith('/api/v1/auth/register', expect.objectContaining({
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Tran Singapore',
      email: 'sgpatient@example.com',
      phone: '+6581234567',
      password: 'Secret123',
    }),
  }))
})
