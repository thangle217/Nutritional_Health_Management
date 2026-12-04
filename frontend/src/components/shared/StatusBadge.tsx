import { CheckCircle2, CircleAlert, Info, MinusCircle, TriangleAlert } from 'lucide-react'

const icons = {
  success: CheckCircle2,
  warning: TriangleAlert,
  danger: CircleAlert,
  info: Info,
  muted: MinusCircle,
}

export type StatusTone = keyof typeof icons

export function StatusBadge({ label, tone }: { label: string; tone: StatusTone }) {
  const Icon = icons[tone]
  return (
    <span className={`status-badge status-${tone}`}>
      <Icon size={15} aria-hidden="true" className="shrink-0" />
      <span>{label}</span>
    </span>
  )
}
