import type { FeatureRoutes } from '@/routes/featureRoutes'
import { ChatPage } from './ChatPage'

const chat = [{ path: 'chat', element: <ChatPage /> }]
export const routes: FeatureRoutes = { PATIENT: chat, DOCTOR: chat, HEAD_DOCTOR: chat }
