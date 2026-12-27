import { useLayoutEffect, useRef } from 'react'
import { ChevronRight } from 'lucide-react'
import { Link, Outlet, useLocation, useNavigationType } from 'react-router'
import { useAuth } from '@/app/authContext'
import { roleHome } from '@/routes/rolePaths'
import { CareSurface } from './CareSurface'
import './workspace.css'

interface WorkspaceLink {
  to: string
  label: string
}

const patientIntake = [
  { to: '/onboarding', label: 'Hồ sơ ban đầu' },
  { to: '/verify-phone', label: 'Xác minh số điện thoại' },
  { to: '/patient/intake', label: 'Tiếp nhận' },
]

export function WorkspaceOutlet({ links }: { links: WorkspaceLink[] }) {
  const { user } = useAuth()
  const { pathname, hash } = useLocation()
  const pagePath = pathname.replace(/\/$/, '')
  const navigationType = useNavigationType()
  const page = useRef<HTMLDivElement>(null)
  const previous = useRef(pathname)
  const home = user ? roleHome[user.role] : undefined
  const intakeStep = user?.role === 'PATIENT' ? patientIntake.find(({ to }) => to === pagePath) : undefined
  const showIntake = intakeStep && user?.portalAccess !== 'FULL'
  const current = intakeStep ?? links.find(({ to }) => to === pagePath)

  useLayoutEffect(() => {
    const node = page.current
    const changed = previous.current !== pathname
    previous.current = pathname
    if (!node) return

    if (changed && !hash && navigationType !== 'POP') {
      node.focus({ preventScroll: true })
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }, [hash, navigationType, pathname])

  return (
    <div className="nc-workspace">
      {home && current && pagePath !== home && (
        <nav aria-label="Vị trí trang" className="nc-workspace-crumb">
          <Link to={home}>Tổng quan</Link>
          <ChevronRight size={13} aria-hidden="true" />
          <span aria-current="page">{current.label}</span>
        </nav>
      )}
      {showIntake && (
        <nav className="nc-workspace-flow" aria-label="Các bước tiếp nhận">
          <ol>
            {patientIntake.map(({ to, label }, index) => (
              <li key={to}>
                <Link to={to} aria-current={to === pagePath ? 'step' : undefined}>
                  <span aria-hidden="true">{index + 1}</span>{label}
                </Link>
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div className="nc-workspace-page" ref={page} tabIndex={-1} role="group" aria-label={current?.label ?? 'Nội dung trang'}>
        {home && pagePath !== home
          ? <CareSurface path={pagePath} links={links}><Outlet /></CareSurface>
          : <Outlet />}
      </div>
    </div>
  )
}
