import { StatusBadge } from './StatusBadge'
function buildMiniSparkline(values: number[] = [], width = 140, height = 36) {
  const nums = values.slice(0, 6).reverse().map(Number).filter((n) => !Number.isNaN(n))
  if (nums.length < 2) {
    return { path: 'M4 22 L136 22', last: { x: 136, y: 22 } }
  }
  const min = Math.min(...nums)
  const max = Math.max(...nums)
  const span = Math.max(0.1, max - min)
  const pts = nums.map((v, i) => ({
    x: 4 + (i / (nums.length - 1)) * (width - 8),
    y: height - 6 - ((v - min) / span) * (height - 12),
  }))
  const last = pts[pts.length - 1] ?? { x: 136, y: 22 }
  return {
    path: pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' '),
    last,
  }
}

function getBmiMeta(bmiVal: number) {
  const n = Number(bmiVal)
  if (n < 18.5) return { label: `BMI ${n} • Thiếu cân`, tone: 'warning' as const }
  if (n >= 25) return { label: `BMI ${n} • Thừa cân`, tone: 'danger' as const }
  if (n >= 23) return { label: `BMI ${n} • Hơi cao`, tone: 'warning' as const }
  return { label: `BMI ${n} • Bình thường`, tone: 'success' as const }
}

function getGlucoseMeta(val: number, context: string, threshold = 7.8) {
  const n = Number(val)
  if (context === 'Lúc đói') {
    if (n >= 7.0) return { label: 'Cao', tone: 'danger' as const }
    if (n >= 5.6) return { label: 'Hơi cao', tone: 'warning' as const }
    return { label: 'Bình thường', tone: 'success' as const }
  }
  if (n >= threshold) return { label: 'Cao', tone: 'danger' as const }
  if (n >= 7.0) return { label: 'Hơi cao', tone: 'warning' as const }
  return { label: 'Bình thường', tone: 'success' as const }
}

function getHrMeta(bpm: number) {
  const n = Number(bpm)
  if (n > 100 || n < 50) return { label: 'Bất thường', tone: 'danger' as const }
  if (n > 90) return { label: 'Hơi nhanh', tone: 'warning' as const }
  return { label: 'Bình thường', tone: 'success' as const }
}

export function BathroomScaleSVG({
  weightKg,
  bmi,
  deltaKg = 0,
  targetKg,
  history = [],
  actionHint,
}: {
  weightKg: number
  bmi: number
  deltaKg?: number
  targetKg?: number
  history?: number[]
  actionHint?: string
}) {
  const clampedBmi = Math.min(32, Math.max(15, Number(bmi) || 21.5))
  const angle = -72 + ((clampedBmi - 15) / 17) * 144
  const bmiMeta = getBmiMeta(bmi)
  const spark = buildMiniSparkline(history)

  return (
    <div className="vital-dark-card group" role="group" aria-label={`Cân nặng ${weightKg} kg, BMI ${bmi}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-sm font-bold text-paper">Cân nặng & BMI</span>
        <StatusBadge label={bmiMeta.label} tone={bmiMeta.tone} />
      </div>

      <div className="relative flex items-center justify-between gap-3">
        <div className="relative flex size-32 shrink-0 items-center justify-center sm:size-36">
          <div className="absolute inset-4 rounded-full bg-[#3A8F7E]/25 blur-xl" />
          <svg viewBox="0 0 200 200" className="relative size-full" fill="none" aria-hidden="true">
            <rect x="20" y="20" width="160" height="160" rx="38" fill="#173832" stroke="#3A8F7E" strokeWidth="4" />
            <rect x="34" y="34" width="132" height="132" rx="28" fill="#0D1F1B" stroke="#26544B" strokeWidth="2" />
            <path d="M52 126 A54 54 0 0 1 148 126" stroke="#244A42" strokeWidth="12" strokeLinecap="round" />
            <path d="M52 126 A54 54 0 0 1 82 78" stroke="#F59E0B" strokeWidth="10" strokeLinecap="round" opacity="0.85" />
            <path d="M84 77 A54 54 0 0 1 124 79" stroke="#10B981" strokeWidth="10" strokeLinecap="round" />
            <path d="M126 81 A54 54 0 0 1 148 126" stroke="#EF4444" strokeWidth="10" strokeLinecap="round" opacity="0.85" />
            <g
              className="device-motion"
              style={{
                transform: `rotate(${angle}deg)`,
                transformOrigin: '100px 124px',
              }}
            >
              <line x1="100" y1="124" x2="100" y2="72" stroke="#FAF6EE" strokeWidth="4.5" strokeLinecap="round" />
              <circle cx="100" cy="72" r="3.5" fill="#4ADE80" />
            </g>
            <circle cx="100" cy="124" r="9" fill="#FAF6EE" />
            <circle cx="100" cy="124" r="4" fill="#123832" />
            <text x="100" y="154" textAnchor="middle" fill="#A7DFCE" fontSize="13" fontWeight="700">
              BMI {bmi}
            </text>
          </svg>
        </div>

        <div className="vital-float-pill w-44">
          <div className="text-xs font-semibold text-quiet">Cân nặng (WT)</div>
          <svg viewBox="0 0 140 36" className="my-1 h-9 w-full" fill="none" aria-hidden="true">
            <path d={spark.path} stroke="#B7DFCE" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <path d={spark.path} stroke="#1E5F54" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={spark.last.x} cy={spark.last.y} r="4.5" fill="#1E5F54" />
          </svg>
          <div className="text-2xl font-extrabold tracking-tight text-ink tabular-nums">
            {Number(weightKg).toFixed(1)} <span className="text-sm font-bold text-quiet">kg</span>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="vital-sub-tile">
          <div className="text-xs text-[#D5EFE6]">Thay đổi gần đây</div>
          <div className="mt-0.5 text-base font-bold text-[#4ADE80] tabular-nums">
            {deltaKg > 0 ? `+${deltaKg}` : deltaKg} kg
          </div>
        </div>
        <div className="vital-sub-tile">
          <div className="text-xs text-[#D5EFE6]">Mục tiêu</div>
          <div className="mt-0.5 text-base font-bold text-white tabular-nums">
            {targetKg !== undefined ? `${targetKg.toFixed(1)} kg` : 'Theo lộ trình'}
          </div>
        </div>
      </div>

      {actionHint && (
        <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs font-bold text-[#A7DFCE] transition group-hover:text-white">
          <span>Xem lịch sử & xu hướng</span>
          <span className="rounded-full bg-white/10 px-2.5 py-1">{actionHint}</span>
        </div>
      )}
    </div>
  )
}

export function BloodPressureMonitorSVG({
  sys,
  dia,
  statusLabel,
  tone,
  actionHint,
}: {
  sys: number
  dia: number
  statusLabel: string
  tone: 'danger' | 'warning' | 'success'
  actionHint?: string
}) {
  const mapVal = Math.round((Number(sys) + 2 * Number(dia)) / 3)
  const pulsePressure = Number(sys) - Number(dia)
  const pointerPct = tone === 'danger' ? 84 : tone === 'warning' ? 50 : 18

  return (
    <div className="vital-dark-card group" role="group" aria-label={`Huyết áp ${sys}/${dia} mmHg, ${statusLabel}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-sm font-bold text-paper">Huyết áp</span>
        <StatusBadge label={statusLabel} tone={tone} />
      </div>

      <div className="relative flex items-center justify-between gap-3">
        <div className="relative flex size-32 shrink-0 items-center justify-center sm:size-36">
          <div className="absolute inset-4 rounded-full bg-[#38BDF8]/15 blur-xl" />
          <svg viewBox="0 0 200 200" className="relative size-full" fill="none" aria-hidden="true">
            <circle cx="100" cy="100" r="76" fill="#173832" stroke="#3A8F7E" strokeWidth="4" />
            <circle cx="100" cy="100" r="62" fill="#0D1F1B" stroke="#244A42" strokeWidth="2" />
            <path d="M56 132 A52 52 0 1 1 144 132" stroke="#1E4B42" strokeWidth="8" strokeLinecap="round" />
            <path d="M56 132 A52 52 0 0 1 106 48" stroke="#38BDF8" strokeWidth="8" strokeLinecap="round" />
            <text x="100" y="96" textAnchor="middle" fill="#FAF6EE" fontSize="24" fontWeight="800">
              {sys}
            </text>
            <line x1="76" y1="106" x2="124" y2="106" stroke="#3A8F7E" strokeWidth="2" />
            <text x="100" y="130" textAnchor="middle" fill="#A7DFCE" fontSize="22" fontWeight="700">
              {dia}
            </text>
            <text x="100" y="150" textAnchor="middle" fill="#7FB5A8" fontSize="11" fontWeight="700">
              mmHg
            </text>
          </svg>
        </div>

        <div className="vital-float-pill w-44">
          <div className="text-xs font-semibold text-quiet">Huyết áp (BP)</div>
          <div className="mt-1 text-2xl font-extrabold tracking-tight text-ink tabular-nums">
            {sys}/{dia}
          </div>
          <div className="relative mt-3">
            <div className="grid h-2 grid-cols-3 gap-1 overflow-hidden rounded-full">
              <div className="bg-[#10B981]" />
              <div className="bg-[#F59E0B]" />
              <div className="bg-[#EF4444]" />
            </div>
            <div
              className="absolute -top-0.5 size-2.5 rounded-full border-2 border-paper bg-ink transition-all duration-500"
              style={{ left: `calc(${pointerPct}% - 5px)` }}
            />
          </div>
          <div className="mt-2 text-xs font-semibold text-quiet">Đơn vị: mmHg</div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="vital-sub-tile">
          <div className="text-xs text-[#D5EFE6]">Hiệu áp (PP)</div>
          <div className="mt-0.5 text-base font-bold text-white tabular-nums">{pulsePressure} mmHg</div>
        </div>
        <div className="vital-sub-tile">
          <div className="text-xs text-[#D5EFE6]">Trung bình MAP</div>
          <div className="mt-0.5 text-base font-bold text-white tabular-nums">{mapVal} mmHg</div>
        </div>
      </div>

      {actionHint && (
        <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs font-bold text-[#A7DFCE] transition group-hover:text-white">
          <span>Xem lịch sử & xu hướng</span>
          <span className="rounded-full bg-white/10 px-2.5 py-1">{actionHint}</span>
        </div>
      )}
    </div>
  )
}

export function GlucometerSVG({
  value,
  context,
  threshold = 7.8,
  history = [],
  actionHint,
}: {
  value: number
  context: string
  threshold?: number
  history?: number[]
  actionHint?: string
}) {
  const glucoseMeta = getGlucoseMeta(value, context, threshold)
  const fillRatio = Math.min(1, Math.max(0.15, Number(value) / 11))
  const dropFillColor =
    glucoseMeta.tone === 'danger' ? '#EF4444' : glucoseMeta.tone === 'warning' ? '#F59E0B' : '#34D399'
  const safeThreshold = context === 'Lúc đói' ? 5.6 : threshold
  const spark = buildMiniSparkline(history)

  return (
    <div className="vital-dark-card group" role="group" aria-label={`Đường huyết ${value} mmol/L, ${context}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-sm font-bold text-paper">Đường huyết</span>
        <StatusBadge label={glucoseMeta.label} tone={glucoseMeta.tone} />
      </div>

      <div className="relative flex items-center justify-between gap-3">
        <div className="relative flex size-32 shrink-0 items-center justify-center sm:size-36">
          <div className="absolute inset-4 rounded-full bg-[#F59E0B]/15 blur-xl" />
          <svg viewBox="0 0 200 200" className="relative size-full" fill="none" aria-hidden="true">
            <circle cx="100" cy="100" r="72" stroke="#1E4B42" strokeWidth="10" />
            <circle
              cx="100"
              cy="100"
              r="72"
              stroke={dropFillColor}
              strokeWidth="10"
              strokeDasharray={`${Math.round(fillRatio * 452)} 452`}
              strokeLinecap="round"
              transform="rotate(-90 100 100)"
            />
            <path d="M100 44 C100 44 136 90 136 116 A36 36 0 0 1 64 116 C64 90 100 44 100 44 Z" fill="#DC2626" />
            <path
              d="M84 112 C84 124 91 133 102 136"
              stroke="#FCA5A5"
              strokeWidth="4.5"
              strokeLinecap="round"
              opacity="0.65"
            />
          </svg>
        </div>

        <div className="vital-float-pill w-44">
          <div className="text-xs font-semibold text-quiet">Đường huyết (BG)</div>
          <svg viewBox="0 0 140 36" className="my-1 h-9 w-full" fill="none" aria-hidden="true">
            <path d={spark.path} stroke="#FDE68A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <path d={spark.path} stroke="#D97706" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={spark.last.x} cy={spark.last.y} r="4.5" fill="#D97706" />
          </svg>
          <div className="text-2xl font-extrabold tracking-tight text-ink tabular-nums">
            {Number(value).toFixed(1)} <span className="text-xs font-bold text-quiet">mmol/L</span>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="vital-sub-tile">
          <div className="text-xs text-[#D5EFE6]">Thời điểm đo</div>
          <div className="mt-0.5 truncate text-base font-bold text-white">{context}</div>
        </div>
        <div className="vital-sub-tile">
          <div className="text-xs text-[#D5EFE6]">Ngưỡng an toàn</div>
          <div className="mt-0.5 text-base font-bold text-white tabular-nums">&lt; {safeThreshold} mmol/L</div>
        </div>
      </div>

      {actionHint && (
        <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs font-bold text-[#A7DFCE] transition group-hover:text-white">
          <span>Xem lịch sử & xu hướng</span>
          <span className="rounded-full bg-white/10 px-2.5 py-1">{actionHint}</span>
        </div>
      )}
    </div>
  )
}

export function HeartRateCard({
  bpm,
  compact = false,
  actionHint,
}: {
  bpm: number
  compact?: boolean
  actionHint?: string
}) {
  const rrInterval = Math.round(60000 / Math.max(40, Number(bpm) || 72))
  const hrMeta = getHrMeta(bpm)

  return (
    <div
      className={`vital-dark-card group ${compact ? 'p-5' : 'p-6'}`}
      role="group"
      aria-label={`Nhịp tim ${bpm} bpm, ${hrMeta.label}`}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-sm font-bold text-paper">Nhịp tim</span>
        <StatusBadge label={hrMeta.label} tone={hrMeta.tone} />
      </div>

      <div className="relative flex items-center justify-between gap-3">
        <div className="relative flex size-32 shrink-0 items-center justify-center sm:size-36">
          <div className="nc-heartbeat absolute inset-4 rounded-full bg-[#EF4444]/20 blur-xl" />
          <svg viewBox="0 0 200 200" className="nc-heartbeat relative size-full" fill="none" aria-hidden="true">
            <path d="M90 54 C90 22, 128 22, 134 52" stroke="#DC2626" strokeWidth="18" strokeLinecap="round" />
            <path d="M98 30 L94 12" stroke="#EF4444" strokeWidth="9" strokeLinecap="round" />
            <path d="M114 26 L118 10" stroke="#EF4444" strokeWidth="9" strokeLinecap="round" />
            <path d="M74 62 L58 34" stroke="#B91C1C" strokeWidth="14" strokeLinecap="round" />
            <path
              d="M102 178 C64 166, 44 126, 52 84 C58 58, 86 48, 108 58 C134 48, 158 68, 152 104 C146 138, 126 168, 102 178 Z"
              fill="#DC2626"
            />
            <path
              d="M72 82 C66 106, 74 134, 96 154"
              stroke="#FCA5A5"
              strokeWidth="5"
              strokeLinecap="round"
              opacity="0.45"
            />
            <path
              d="M108 66 C104 94, 96 120, 82 146 M102 98 C118 108, 126 122, 128 138"
              stroke="#7F1D1D"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <div className="vital-float-pill w-44">
          <div className="text-xs font-semibold text-quiet">Nhịp tim (HR)</div>
          <svg viewBox="0 0 140 42" className="my-1 h-10 w-full" fill="none" aria-hidden="true">
            <path
              d="M2 24 L26 24 L34 16 L42 32 L54 6 L66 36 L76 20 L86 24 L106 24 L114 14 L122 28 L138 24"
              stroke="#FECACA"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M2 24 L26 24 L34 16 L42 32 L54 6 L66 36 L76 20 L86 24 L106 24 L114 14 L122 28 L138 24"
              stroke="#DC2626"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="nc-ecg-line"
            />
          </svg>
          <div className="text-2xl font-extrabold tracking-tight text-ink tabular-nums">
            {bpm} <span className="text-sm font-bold text-quiet">bpm</span>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="vital-sub-tile">
          <div className="text-xs text-[#D5EFE6]">Khoảng R-R</div>
          <div className="mt-0.5 text-base font-bold text-white tabular-nums">{rrInterval} ms</div>
        </div>
        <div className="vital-sub-tile">
          <div className="text-xs text-[#D5EFE6]">Tín hiệu đo</div>
          <div className="mt-0.5 text-base font-bold text-white tabular-nums">97/100</div>
        </div>
      </div>

      {actionHint && (
        <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs font-bold text-[#A7DFCE] transition group-hover:text-white">
          <span>Xem lịch sử & xu hướng</span>
          <span className="rounded-full bg-white/10 px-2.5 py-1">{actionHint}</span>
        </div>
      )}
    </div>
  )
}
