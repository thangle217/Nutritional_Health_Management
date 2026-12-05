import type { FeatureRoutes } from '@/routes/featureRoutes'
import { TemplatesPage } from './TemplatesPage'
export const routes: FeatureRoutes = { DOCTOR: [{ path: 'templates', element: <TemplatesPage /> }], HEAD_DOCTOR: [{ path: 'templates', element: <TemplatesPage /> }] }
