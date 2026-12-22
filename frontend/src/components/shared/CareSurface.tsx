import type { ReactNode } from 'react'
import { Activity, CalendarDays, ClipboardList, MessageCircle, Settings2, Utensils } from 'lucide-react'
import { Link } from 'react-router'
import './care-surface.css'

const areas = {
  nutrition: { icon: Utensils, label: 'Dinh dưỡng', routes: ['journal', 'prescription', 'prescriptions', 'foods', 'catalog-reviews', 'templates'] },
  readings: { icon: Activity, label: 'Theo dõi sức khỏe', routes: ['metrics', 'progress', 'reports', 'thresholds', 'alerts'] },
  visits: { icon: CalendarDays, label: 'Lịch khám và theo dõi', routes: ['appointments', 'assignments', 'tracking-pauses'] },
  records: { icon: ClipboardList, label: 'Hồ sơ chăm sóc', routes: ['onboarding', 'verify-phone', 'intake', 'intake-queue', 'profile', 'declarations', 'corrections'] },
  messages: { icon: MessageCircle, label: 'Trao đổi', routes: ['chat', 'notifications'] },
  operations: { icon: Settings2, label: 'Quản trị', routes: ['users', 'audit-logs', 'settings'] },
}

type Area = keyof typeof areas
type RouteLink = { to: string; label: string }

function routeKey(path: string) {
  return path.split('/').at(-1) ?? ''
}

export function CareSurface({ path, links, children }: { path: string; links: RouteLink[]; children: ReactNode }) {
  const screen = routeKey(path)
  const match = (Object.keys(areas) as Area[]).find(key => areas[key].routes.includes(screen))
  const area = match ? areas[match] : undefined
  const related = area ? links.filter(link => area.routes.includes(routeKey(link.to))) : []
  const Icon = area?.icon

  return (
    <div className="nc-care-surface" data-care-area={match ?? 'records'} data-care-screen={screen}>
      {area && Icon && (
        <div className="nc-care-context">
          <span className="nc-care-context__label"><Icon size={18} aria-hidden="true" />{area.label}</span>
          {related.length > 1 && (
            <nav aria-label={`Trang liên quan trong ${area.label.toLowerCase()}`}>
              {related.map(link => <Link key={link.to} to={link.to} aria-current={link.to === path ? 'page' : undefined}>{link.label}</Link>)}
            </nav>
          )}
        </div>
      )}
      <div className="nc-care-content">{children}</div>
    </div>
  )
}
