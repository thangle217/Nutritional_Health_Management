import type { RouteObject } from 'react-router'
import type { Role } from '@/types/auth'

export type FeatureRoutes = Partial<Record<Role, RouteObject[]>>

const modules = import.meta.glob<FeatureRoutes>('../features/*/routes.tsx', { eager: true, import: 'routes' })

export function featureRoutes(role: Role) {
  return Object.values(modules).flatMap(routes => routes[role] ?? [])
}
