import { useEffect, useRef } from 'react'
import { Check, ChevronDown, Menu } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { matchPath, NavLink, useLocation } from 'react-router'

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

type NavigationGroup = { label: string; links: readonly NavigationItem[] }

function activeLink(links: readonly NavigationItem[], pathname: string) {
  return links.find(({ to, end }) => matchPath({ path: to, end: end ?? true }, pathname))
}

function NavigationLinks({ links, close }: { links: readonly NavigationItem[]; close?: () => void }) {
  return links.map(({ to, label, Icon, end, badge }) => (
    <li key={to}>
      <NavLink to={to} end={end} onClick={close}>
        <Icon size={16} aria-hidden="true" />
        <span className="flex-1">{label}</span>
        <BadgePill count={badge} />
      </NavLink>
    </li>
  ))
}

export function WorkspaceMenu({ label, links, className, icon: Icon = ChevronDown, showCurrent, groups }: {
  label: string
  links: readonly NavigationItem[]
  className?: string
  icon?: LucideIcon
  showCurrent?: boolean
  groups?: readonly NavigationGroup[]
}) {
  const menu = useRef<HTMLDetailsElement>(null)
  const { pathname } = useLocation()
  const active = activeLink(links, pathname)

  useEffect(() => {
    if (!showCurrent) return
    function closeOnOutsidePress(event: PointerEvent) {
      const details = menu.current
      if (details?.open && event.target instanceof Node && !details.contains(event.target)) details.open = false
    }
    document.addEventListener('pointerdown', closeOnOutsidePress)
    return () => document.removeEventListener('pointerdown', closeOnOutsidePress)
  }, [showCurrent])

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
        <span>{label}</span>
        {active && label !== active.label && (
          <span className={showCurrent ? 'nc-staff-nav__current' : 'sr-only'}>
            {showCurrent && <Check size={13} aria-hidden="true" />}
            <span className={showCurrent ? 'sr-only' : undefined}>, trang hiện tại: </span>{active.label}
          </span>
        )}
        {showCurrent && <ChevronDown className="nc-staff-nav__chevron" size={16} aria-hidden="true" />}
      </summary>
      <ul>
        {groups ? groups.map((group) => (
          <li className="nc-staff-nav__menu-group" key={group.label}>
            <p>{group.label}</p>
            <ul aria-label={group.label}><NavigationLinks links={group.links} close={close} /></ul>
          </li>
        )) : <NavigationLinks links={links} close={close} />}
      </ul>
    </details>
  )
}

export function StaffNavigation({ label, links, groups, vertical = false }: {
  label: string
  links: readonly NavigationItem[]
  groups?: readonly NavigationGroup[]
  vertical?: boolean
}) {
  const isVertical = Boolean(groups) || vertical
  const primary = !isVertical && links.length > 8 ? links.slice(0, 6) : links
  const secondary = isVertical ? [] : links.slice(primary.length)

  return (
    <nav aria-label={label} className={`nc-staff-nav${isVertical ? ' nc-staff-nav--vertical' : ''}`}>
      {groups ? (
        <div className="nc-staff-nav__groups">
          {groups.map((group) => (
            <div key={group.label}>
              <p className="nc-staff-nav__group-name">{group.label}</p>
              <ul className="nc-staff-nav__links" aria-label={group.label}>
                <NavigationLinks links={group.links} />
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <ul className="nc-staff-nav__links">
          <NavigationLinks links={primary} />
          {secondary.length > 0 && <li><WorkspaceMenu label="Chức năng khác" links={secondary} /></li>}
        </ul>
      )}
      <WorkspaceMenu label="Menu" icon={Menu} links={links} groups={groups} showCurrent className="nc-staff-nav__menu" />
    </nav>
  )
}
