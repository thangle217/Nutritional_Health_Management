import { Leaf } from 'lucide-react'
import { Link } from 'react-router'

export function Brand({ to = '/' }: { to?: string }) {
  return <Link className="brand" to={to}><span className="brand-icon"><Leaf size={20} aria-hidden="true" /></span><span>NutriCare</span></Link>
}
