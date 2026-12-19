import { Link } from 'react-router'

export function Brand({ to = '/' }: { to?: string }) {
  return (
    <Link className="brand" to={to}>
      <img src={`${import.meta.env.BASE_URL}nutricare-mark.svg`} alt="" width="32" height="32" className="brand-icon" />
      <span>NutriCare</span>
    </Link>
  )
}
