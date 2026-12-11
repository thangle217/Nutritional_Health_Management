import type { FeatureRoutes } from '@/routes/featureRoutes'
import { Inbox } from './Inbox'

const inbox = [{ path: 'notifications', element: <Inbox /> }]
export const routes: FeatureRoutes = { PATIENT: inbox, DOCTOR: inbox, HEAD_DOCTOR: inbox, ADMIN: inbox }
