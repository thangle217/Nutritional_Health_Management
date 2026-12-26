import { useRef } from 'react'
import { ChevronDown } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { NavLink, useLocation } from 'react-router'

export interface NavigationItem {
  to: string
  label: string
  Icon: LucideIcon
  end?: boolean
  badge?: number
}

function BadgePill({ count }: { count?: number }) {
  if (!count || count <= 0) return null
  return (
    <span className="nc-nav-badge" aria-label={`${count} thông báo chưa đọc`}>
      {count > 99 ? '99+' : count}
    </span>
  )
}

export function WorkspaceMenu({ label, links, className, icon: Icon = ChevronDown }: {
  label: string
  links: readonly NavigationItem[]
  className?: string
  icon?: LucideIcon
}) {
  const menu = useRef<HTMLDetailsElement>(null)
  const { pathname } = useLocation()
  const active = links.find(({ to }) => to === pathname)

  function close() {
    if (menu.current) menu.current.open = false
  }

  return (
    <details
      ref={menu}
      className={`workspace-menu ${className ?? ''}`}
      data-active={active ? '' : undefined}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close()
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !menu.current?.open) return
        event.preventDefault()
        close()
        menu.current.querySelector('summary')?.focus()
      }}
    >
      <summary>
        <Icon size={17} aria-hidden="true" />
        {label}
        {active && label !== active.label && <span className="sr-only">, trang hiện tại: {active.label}</span>}
      </summary>
      <ul>
        {links.map(({ to, label: itemLabel, Icon: ItemIcon, end, badge }) => (
          <li key={to}>
            <NavLink to={to} end={end} onClick={close}>
              <ItemIcon size={17} aria-hidden="true" />
              <span className="flex-1">{itemLabel}</span>
              <BadgePill count={badge} />
            </NavLink>
          </li>
        ))}
      </ul>
    </details>
  )
}

export function StaffNavigation({ label, links, vertical = false }: {
  label: string
  links: readonly NavigationItem[]
  vertical?: boolean
}) {
  const { pathname } = useLocation()
  const active = links.find(({ to }) => to === pathname)
  const primary = vertical ? links : links.slice(0, 6)
  const secondary = links.slice(primary.length)
  return (
    <nav aria-label={label} className={`nc-staff-nav ${vertical ? 'nc-staff-nav--vertical' : ''}`}>
      <ul className="nc-staff-nav__links">
        {primary.map(({ to, label: itemLabel, Icon, end, badge }) => (
          <li key={to}>
            <NavLink to={to} end={end}>
              <Icon size={16} aria-hidden="true" />
              <span>{itemLabel}</span>
              <BadgePill count={badge} />
            </NavLink>
          </li>
        ))}
        {secondary.length > 0 && <li><WorkspaceMenu label="Thêm" links={secondary} /></li>}
      </ul>
      <WorkspaceMenu label={active?.label ?? 'Điều hướng'} links={links} className="nc-staff-nav__menu" />
    </nav>
  )
}
