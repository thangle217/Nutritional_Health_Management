import { CheckCircle2, CircleAlert, Info, MinusCircle, TriangleAlert } from 'lucide-react'

const icons = { success: CheckCircle2, warning: TriangleAlert, danger: CircleAlert, info: Info, muted: MinusCircle }

export function StatusBadge({ label, tone }: { label: string; tone: keyof typeof icons }) {
  const Icon = icons[tone]
  return <span className={`status-badge status-${tone}`}><Icon size={16} aria-hidden="true" />{label}</span>
}
