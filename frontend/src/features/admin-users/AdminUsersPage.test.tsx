import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { AuthContext } from '@/app/authContext'
import { ToastProvider } from '@/components/ToastProvider'
import type { CurrentUser } from '@/types/auth'
import { AdminUsersPage } from './AdminUsersPage'
import type { AdminUserItem, AdminUserPage, AdminUserSummary } from './api'

const currentAdmin: CurrentUser = {
  userId: '10000000-0000-4000-8000-000000000001',
  role: 'ADMIN',
  patientId: null,
  clinicianId: null,
  fullName: 'Quản trị hệ thống',
  email: 'admin@nhom12.local',
  phoneVerified: true,
  portalAccess: null,
}

const adminRow: AdminUserItem = {
  id: '10000000-0000-4000-8000-000000000001',
  role: 'ADMIN',
  fullName: 'Quản trị hệ thống',
  email: 'admin@nhom12.local',
  phone: '+84901000001',
  status: 'ACTIVE',
  emailVerified: true,
  phoneVerified: true,
  failedLoginCount: 0,
  lockedUntil: null,
  lastLoginAt: '2026-12-07T02:00:00Z',
  createdAt: '2026-11-24T00:00:00Z',
  patientCode: null,
  formattedPatientCode: null,
  clinician: null,
}

const doctorRow: AdminUserItem = {
  id: '10000000-0000-4000-8000-000000000003',
  role: 'DOCTOR',
  fullName: 'BS. Nguyễn Lan Anh',
  email: 'bacsi1@nhom12.local',
  phone: '+84901000003',
  status: 'ACTIVE',
  emailVerified: true,
  phoneVerified: true,
  failedLoginCount: 0,
  lockedUntil: null,
  lastLoginAt: '2026-12-07T01:00:00Z',
  createdAt: '2026-11-24T00:00:00Z',
  patientCode: null,
  formattedPatientCode: null,
  clinician: {
    specialty: 'Nội tiết - Chuyển hóa',
    qualifications: 'Thạc sĩ Y khoa',
    experience: '8 năm',
    academicTitle: 'Bác sĩ điều trị',
    workContact: '028-3800-1002',
    activeTrackingCases: 3,
  },
}

const summaryData: AdminUserSummary = {
  totalUsers: 7,
  activeUsers: 7,
  pendingApprovalUsers: 0,
  lockedOrSuspendedUsers: 0,
  closedUsers: 0,
  adminCount: 1,
  activeAdminCount: 1,
  headDoctorCount: 1,
  doctorCount: 2,
  patientCount: 3,
  activeTrackingAssignments: 3,
}

const pageData: AdminUserPage = {
  items: [adminRow, doctorRow],
  page: 0,
  size: 12,
  totalItems: 2,
  totalPages: 1,
}

function renderAdminUsers() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider
        value={{ user: currentAdmin, loading: false, error: null, retry: vi.fn() }}
      >
        <ToastProvider>
          <MemoryRouter initialEntries={['/admin/users']}>
            <Routes>
              <Route path="/admin/users" element={<AdminUsersPage />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

it('renders users, disables self-lock/role-change, creates staff, and requires reason for role change', async () => {
  const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (input, init) => {
    const url = String(input)
    if (url === '/api/v1/admin/users/summary') {
      return new Response(JSON.stringify(summaryData), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    if (url.startsWith('/api/v1/admin/users?') && (!init?.method || init.method === 'GET')) {
      return new Response(JSON.stringify(pageData), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    if (url === '/api/v1/admin/users' && init?.method === 'POST') {
      const parsed = JSON.parse(String(init.body)) as Record<string, unknown>
      expect(typeof parsed).toBe('object')
      expect(parsed.email).toBe('bsmoi@nhom12.local')
      return new Response(
        JSON.stringify({
          user: {
            ...doctorRow,
            id: '20000000-0000-4000-8000-000000000099',
            fullName: 'BS. Mới Tạo',
            email: 'bsmoi@nhom12.local',
          },
          temporaryPassword: 'Temp@9876Abc',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      )
    }
    if (url === `/api/v1/admin/users/${doctorRow.id}/role` && init?.method === 'PATCH') {
      const parsed = JSON.parse(String(init.body)) as Record<string, unknown>
      expect(typeof parsed).toBe('object')
      expect(parsed.role).toBe('HEAD_DOCTOR')
      return new Response(
        JSON.stringify({ ...doctorRow, role: 'HEAD_DOCTOR' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    return new Response(null, { status: 404 })
  })
  vi.stubGlobal('fetch', fetchMock)

  const user = userEvent.setup()
  renderAdminUsers()

  expect(await screen.findByText('BS. Nguyễn Lan Anh')).toBeVisible()
  expect(screen.getByText('Tài khoản hiện tại')).toBeVisible()

  const accounts = within(screen.getByRole('list', { name: 'Danh sách tài khoản' }))
  const selfCard = accounts.getAllByRole('listitem').find(item => (
    within(item).queryByText('Tài khoản hiện tại')
  ))
  expect(selfCard).toBeDefined()
  expect(within(selfCard!).getByRole('button', { name: 'Khóa' })).toBeDisabled()
  expect(within(selfCard!).getByRole('button', { name: 'Đổi vai trò' })).toBeDisabled()

  // Create staff flow
  await user.click(screen.getByRole('button', { name: 'Tạo tài khoản nhân sự' }))
  const createDialog = screen.getByRole('dialog')
  await user.type(within(createDialog).getByLabelText('Họ và tên'), 'BS. Mới Tạo')
  await user.type(within(createDialog).getByLabelText('Email công việc'), 'bsmoi@nhom12.local')
  const phoneInput = within(createDialog).getByLabelText('Số điện thoại (E.164)')
  await user.clear(phoneInput)
  await user.type(phoneInput, '+84909991122')
  await user.type(within(createDialog).getByLabelText('Chuyên khoa'), 'Dinh dưỡng lâm sàng')
  await user.click(within(createDialog).getByRole('button', { name: 'Xác nhận tạo tài khoản' }))

  expect(await screen.findByTestId('temp-password-value')).toHaveTextContent('Temp@9876Abc')

  // Role change modal requires mandatory reason
  const doctorCard = accounts.getAllByRole('listitem').find(item => (
    within(item).queryByRole('heading', { name: doctorRow.fullName })
  ))
  expect(doctorCard).toBeDefined()
  await user.click(within(doctorCard!).getByRole('button', { name: 'Đổi vai trò' }))
  const roleDialog = screen.getByRole('dialog')
  await user.click(within(roleDialog).getByRole('button', { name: 'Xác nhận thực hiện' }))
  expect(
    await within(roleDialog).findByText('Bắt buộc nhập lý do tối thiểu 3 ký tự để ghi nhật ký kiểm toán.'),
  ).toBeVisible()

  await user.type(
    within(roleDialog).getByLabelText('Lý do thực hiện (bắt buộc ghi Audit Log)'),
    'Bổ nhiệm Trưởng khoa dinh dưỡng',
  )
  await user.click(within(roleDialog).getByRole('button', { name: 'Xác nhận thực hiện' }))

  expect(
    await screen.findByText('Đã đổi vai trò BS. Nguyễn Lan Anh thành Trưởng khoa.'),
  ).toBeVisible()
}, 15_000)

it('shows forbidden state when API returns 403', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({ code: 'FORBIDDEN', message: 'Không có quyền quản trị' }),
        { status: 403, headers: { 'Content-Type': 'application/json' } },
      ),
    ),
  )

  renderAdminUsers()
  expect(await screen.findByText('Bạn không có quyền truy cập')).toBeVisible()
})
