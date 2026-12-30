import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router'
import { AuthProvider } from './AuthProvider'
import { notifyErrorToast } from '@/components/toastContext'
import { ToastProvider } from '@/components/ToastProvider'
import { router } from '@/routes/router'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
  mutationCache: new MutationCache({
    onError: (error) => {
      const msg = error instanceof Error ? error.message.trim() : ''
      if (msg) notifyErrorToast(msg)
    },
  }),
})

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}
