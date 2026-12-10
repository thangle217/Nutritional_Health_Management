import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { AdminUsersWidget } from './AdminUsersWidget'

afterEach(() => vi.unstubAllGlobals())

it('displays real user counts and navigation links on SCR-ADM-00 widget', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          totalUsers: 12,
          activeUsers: 10,
          pendingApprovalUsers: 1,
          lockedOrSuspendedUsers: 1,
          closedUsers: 0,
          adminCount: 2,
          activeAdminCount: 2,
          headDoctorCount: 1,
          doctorCount: 3,
          patientCount: 6,
          activeTrackingAssignments: 4,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    ),
  )

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AdminUsersWidget />
      </MemoryRouter>
    </QueryClientProvider>,
  )

  expect(await screen.findByText('10 / 12')).toBeVisible()
  expect(screen.getByText('1 chờ duyệt')).toBeVisible()
  expect(screen.getByRole('link', { name: 'Quản lý tài khoản' })).toHaveAttribute('href', '/admin/users')
})
