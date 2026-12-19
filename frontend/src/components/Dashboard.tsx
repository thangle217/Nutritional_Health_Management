import { useAuth } from '@/app/authContext'
import { widgets } from './dashboardSlots'
import type { DashboardSlot } from './dashboardSlots'
import { WorkspaceOverview } from './shared/WorkspaceOverview'

export function Dashboard({ slot, title }: { slot?: DashboardSlot; title: string }) {
  const { user } = useAuth()
  if (!user) return <h1>{title}</h1>
  const entries = widgets.filter(({ id, slot: widgetSlot }) =>
    widgetSlot === slot && id !== 'pv-thien-patient-today' && id !== 'doctor-tracking-load' && !id.endsWith('-notifications'))

  return (
    <section className="nc-dashboard">
      <WorkspaceOverview user={user} title={title} />
      {entries.length > 0 && (
        <section className="nc-dashboard-details" aria-label={user.role === 'PATIENT' ? 'Hồ sơ tiếp nhận' : 'Theo dõi chi tiết'}>
          {user.role !== 'PATIENT' && <h2>Theo dõi chi tiết</h2>}
          <div className="nc-dashboard-widgets" data-slot={slot}>
            {entries.map(({ id, Component }) => (
              <div key={id} data-widget={id}><Component /></div>
            ))}
          </div>
        </section>
      )}
    </section>
  )
}
