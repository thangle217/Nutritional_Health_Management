import { useId, useState } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { BarShapeProps } from 'recharts'
import { HealthIllustration } from '@/components/shared/HealthIllustration'
import { EmptyState } from '@/components/ViewState'
import { APP_TIME_ZONE } from '@/utils/format'
import './progress-vitals.css'

export type TrendPoint = { at: string; value: number; other?: number | null; context?: string }
type Vital = 'weight' | 'pressure' | 'glucose'

const modes = {
  weight: { title: 'Cân nặng', unit: 'kg', color: '#6541a4' },
  pressure: { title: 'Huyết áp', unit: 'mmHg', color: '#6941a8' },
  glucose: { title: 'Đường huyết', unit: 'mmol/L', color: '#a43363' },
} as const

const contexts: Readonly<Record<string, string>> = {
  FASTING: 'Lúc đói', RANDOM: 'Bất kỳ', POST_MEAL: 'Sau ăn', POST_MEAL_2H: 'Sau ăn 2 giờ',
  PRE_MEAL: 'Trước ăn', RESTING: 'Khi nghỉ', MORNING: 'Buổi sáng', EVENING: 'Buổi tối',
}
const amount = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })
const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: APP_TIME_ZONE })
const shortDate = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', timeZone: APP_TIME_ZONE })
const tick = { fontSize: 11, fill: '#465952' }

function pressureBar({ x, y, width, height }: BarShapeProps) {
  if (x == null || y == null || width == null || height == null) return null
  const center = x + width / 2
  return <g>
    <line x1={center} x2={center} y1={y} y2={y + height} stroke="#bcacd9" strokeWidth="4" strokeLinecap="round" />
    <circle cx={center} cy={y} r="4" fill="#6941a8" stroke="#fff" strokeWidth="1" />
    <circle cx={center} cy={y + height} r="4" fill="#385868" stroke="#fff" strokeWidth="1" />
  </g>
}

function metricValue(kind: Vital, point: TrendPoint) {
  if (kind === 'pressure' && point.other != null) return `${amount.format(point.value)}/${amount.format(point.other)}`
  return amount.format(point.value)
}

export function ProgressVitalCard({ kind, points }: { kind: Vital; points: TrendPoint[] }) {
  const id = useId()
  const [position, setPosition] = useState<number>()
  const [showBmi, setShowBmi] = useState(false)
  const { title, unit, color } = modes[kind]
  const last = points.length - 1
  const index = Math.min(position ?? last, last)
  const selected = points[index]
  const first = points[0]
  const chart = points.map((point, order) => ({
    order,
    plotted: kind === 'weight' && showBmi ? point.other : point.value,
    range: kind === 'pressure' && point.other != null ? [point.other, point.value] : undefined,
  }))
  const hasBmi = kind === 'weight' && points.some(point => point.other != null)
  const change = first && selected && index > 0 ? Number((selected.value - first.value).toFixed(2)) : null

  function choosePoint(event: { activeTooltipIndex?: number | string | null }) {
    if (event?.activeTooltipIndex == null) return
    const choice = Number(event.activeTooltipIndex)
    if (Number.isInteger(choice) && points[choice]) setPosition(choice)
  }

  function labelDate(order: number) {
    const point = points[order]
    return point ? shortDate.format(new Date(point.at)) : ''
  }

  return (
    <article className="trend-card" data-kind={kind} aria-labelledby={id}>
      <header className="trend-card__header">
        <div>
          <h2 id={id}>{title}</h2>
          <p>{points.length ? `${points.length} lần đo` : 'Chưa có lần đo'}</p>
        </div>
        <HealthIllustration kind={kind} />
      </header>
      {!selected ? (
        <EmptyState message="Chưa có dữ liệu trong khoảng thời gian này." />
      ) : (
        <>
          <div className="trend-card__reading" aria-live="polite" aria-atomic="true">
            <div className={kind === 'glucose' ? 'trend-card__ring' : undefined}>
              <div className="trend-card__value">{metricValue(kind, selected)} <small>{unit}</small></div>
            </div>
            <div className="trend-card__reading-info">
              <div>{index === last ? 'Lần đo gần nhất' : 'Lần đo đã chọn'}</div>
              <time dateTime={selected.at}>{dateTime.format(new Date(selected.at))}</time>
              {selected.context && contexts[selected.context] && <div>{contexts[selected.context]}</div>}
              {kind === 'weight' && selected.other != null && <div>BMI {amount.format(selected.other)}</div>}
              {kind === 'weight' && change != null && <div className="trend-card__delta">{change > 0 ? '+' : ''}{amount.format(change)} kg so với đầu kỳ</div>}
            </div>
          </div>
          <div className="trend-card__chart-header">
            {kind === 'pressure' && <div className="trend-card__legend"><span>Tâm thu</span><span>Tâm trương</span></div>}
            {kind === 'glucose' && <span>Đường huyết (mmol/L)</span>}
            {hasBmi && (
              <div className="trend-card__toggle" role="group" aria-label="Số liệu cân nặng">
                <button type="button" aria-pressed={!showBmi} onClick={() => setShowBmi(false)}>Cân nặng</button>
                <button type="button" aria-pressed={showBmi} onClick={() => setShowBmi(true)}>BMI</button>
              </div>
            )}
          </div>
          <div className="trend-card__plot">
            <ResponsiveContainer width="100%" height="100%">
              {kind === 'pressure' ? (
                <BarChart data={chart} onClick={choosePoint} margin={{ top: 10, right: 12, left: 0, bottom: 3 }}>
                  <CartesianGrid vertical={false} stroke="#e3e0ea" strokeDasharray="3 4" />
                  <XAxis dataKey="order" tickFormatter={labelDate} tick={tick} tickLine={false} axisLine={false} minTickGap={20} />
                  <YAxis domain={['auto', 'auto']} tickFormatter={amount.format} tick={tick} width={34} tickLine={false} axisLine={false} />
                  <Tooltip trigger="click" content={() => null} cursor={false} />
                  <ReferenceLine x={index} stroke="#6941a8" strokeDasharray="4 4" />
                  <Bar dataKey="range" shape={pressureBar} maxBarSize={18} isAnimationActive={false} />
                </BarChart>
              ) : (
                <AreaChart data={chart} onClick={choosePoint} margin={{ top: 12, right: 15, left: 0, bottom: 3 }}>
                  <defs><linearGradient id={`${id}-area`} x1="0" x2="0" y1="0" y2="1">
                    <stop stopColor={color} stopOpacity=".29" /><stop offset="1" stopColor={color} stopOpacity=".025" />
                  </linearGradient></defs>
                  <CartesianGrid vertical={false} stroke="#e6dfea" strokeDasharray="3 4" />
                  <XAxis dataKey="order" tickFormatter={labelDate} tick={tick} tickLine={false} axisLine={false} minTickGap={20} />
                  <YAxis domain={['auto', 'auto']} tickFormatter={amount.format} tick={tick} width={34} tickLine={false} axisLine={false} />
                  <Tooltip trigger="click" content={() => null} cursor={false} />
                  <ReferenceLine x={index} stroke={color} strokeDasharray="4 4" />
                  <Area type="linear" dataKey="plotted" stroke={color} strokeWidth={2.4} fill={`url(#${id}-area)`}
                    dot={points.length < 20 ? { r: 3, fill: '#fff', strokeWidth: 2 } : false} isAnimationActive={false} />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
          <div className="trend-card__navigation">
            <button type="button" aria-label={`Lần đo ${title.toLowerCase()} trước`} disabled={index === 0} onClick={() => setPosition(index - 1)}><ChevronLeft size={18} aria-hidden="true" /></button>
            <select aria-label={`Chọn lần đo ${title.toLowerCase()}`} value={index} onChange={event => setPosition(Number(event.currentTarget.value))}>
              {points.map((point, i) => <option key={i} value={i}>{dateTime.format(new Date(point.at))} · {metricValue(kind, point)}</option>)}
            </select>
            <button type="button" aria-label={`Lần đo ${title.toLowerCase()} sau`} disabled={index === last} onClick={() => setPosition(index + 1)}><ChevronRight size={18} aria-hidden="true" /></button>
          </div>
        </>
      )}
      <Link className="text-link trend-card__link" to="/patient/metrics">Mở nhật ký chỉ số <ArrowUpRight aria-hidden="true" size={14} /></Link>
    </article>
  )
}
