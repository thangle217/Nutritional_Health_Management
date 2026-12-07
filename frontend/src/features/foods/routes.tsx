import type { FeatureRoutes } from '@/routes/featureRoutes'
import { FoodsPage } from './FoodsPage'
export const routes: FeatureRoutes = { PATIENT: [{ path: 'foods', element: <FoodsPage /> }], DOCTOR: [{ path: 'foods', element: <FoodsPage /> }], HEAD_DOCTOR: [{ path: 'catalog-reviews', element: <FoodsPage /> }], ADMIN: [{ path: 'foods', element: <FoodsPage /> }] }
