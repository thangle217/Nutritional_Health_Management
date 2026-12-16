import type { ComponentType } from 'react'

export type DashboardSlot = 'SCR-PAT-01' | 'SCR-DOC-01' | 'SCR-HD-00' | 'SCR-ADM-00'

export interface DashboardWidget {
  id: string
  slot: DashboardSlot
  Component: ComponentType
}

const modules = import.meta.glob<DashboardWidget[]>('../features/*/dashboard.ts', { eager: true, import: 'widgets' })
export const widgets = Object.values(modules).flat()
