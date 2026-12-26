import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/app/authContext'
import { apiClient } from '@/services/apiClient'

export function useUnreadNotificationsCount(): number {
  const { user } = useAuth()
  const query = useQuery({
    queryKey: ['notifications-unread-count', user?.userId],
    enabled: Boolean(user),
    refetchInterval: 30_000,
    queryFn: () => apiClient<{ unreadCount: number }>('/notifications/unread-count'),
  })
  return query.data?.unreadCount ?? 0
}
