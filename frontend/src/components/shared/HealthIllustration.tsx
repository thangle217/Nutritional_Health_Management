import type { ComponentProps } from 'react'
import { Flame } from 'lucide-react'
import './health-illustrations.css'

export type HealthArt = 'pressure' | 'glucose' | 'weight' | 'report' | 'water' | 'energy' | 'meal' | 'chat' | 'bell' | 'profile'

export function HealthIllustration({ kind, ...props }: { kind: HealthArt } & Omit<ComponentProps<'svg'>, 'viewBox'>) {
  return (
    <svg {...props} viewBox="0 0 160 132" fill="none" aria-hidden="true" focusable="false">
      {kind === 'pressure' && (
        <>
          <circle cx="80" cy="66" r="58" fill="#442e48" />
          <circle cx="80" cy="66" r="48" stroke="#9b5869" strokeWidth="1.5" strokeDasharray="3 6" />
          <g className="health-heart-motion">
            <path d="M78 54C78 30 62 19 69 11C74 5 88 10 93 22L98 45M95 49C99 32 113 23 125 27" stroke="#ffabb0" strokeWidth="9" strokeLinecap="round" />
            <path d="M80 44C67 31 44 36 37 54C29 75 47 97 81 114C91 119 115 105 122 85C132 58 111 39 93 42Z" fill="#ad303f" />
            <path d="M78 39C66 26 44 31 37 49C28 70 47 94 80 110C90 115 116 98 123 79C132 53 111 34 92 38Z" fill="#f96065" />
            <path d="M81 44C78 59 98 61 101 78C103 89 96 101 90 107" stroke="#c54050" strokeWidth="4" strokeLinecap="round" />
            <path d="M49 55C43 65 49 80 59 88" stroke="#ffc2aa" strokeWidth="4" strokeLinecap="round" />
          </g>
          <path d="M14 74H38L47 64L55 86L67 57L76 74H145" stroke="#fff0b2" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {kind === 'glucose' && (
        <>
          <circle cx="77" cy="65" r="57" fill="#382e60" />
          <path d="M18 90C36 108 58 91 75 71S113 37 140 46" stroke="#312443" strokeWidth="32" strokeLinecap="round" />
          <path d="M18 83C36 101 58 84 75 64S113 30 140 39" stroke="#d35372" strokeWidth="31" strokeLinecap="round" />
          <path d="M18 83C36 101 58 84 75 64S113 30 140 39" stroke="#742b4d" strokeWidth="19" strokeLinecap="round" />
          <g className="health-cells-motion">
            <ellipse cx="38" cy="88" rx="8" ry="4" transform="rotate(-10 38 88)" fill="#ff8b87" />
            <ellipse cx="70" cy="69" rx="8" ry="4" transform="rotate(-38 70 69)" fill="#ffb1a2" />
            <ellipse cx="100" cy="45" rx="7" ry="4" transform="rotate(-19 100 45)" fill="#ff8b87" />
            <ellipse cx="128" cy="39" rx="7" ry="3" transform="rotate(15 128 39)" fill="#fba7ae" />
          </g>
          <path d="M123 64C120 75 105 88 105 100A18 18 0 0 0 141 100C141 88 126 75 123 64Z" fill="#eb7e8a" stroke="#fff1ba" strokeWidth="2" />
          <path d="M114 100a9 9 0 0 0 6 8" stroke="#ffe1d3" strokeWidth="2.5" strokeLinecap="round" />
          <path d="m45 26 4 7 8 1-6 6 1 8-7-4-7 4 1-8-6-6 8-1Z" fill="#ffd56b" />
        </>
      )}
      {kind === 'weight' && (
        <>
          <circle cx="80" cy="68" r="57" fill="#2f5751" />
          <path d="M42 112H118" stroke="#8eae72" strokeWidth="7" strokeLinecap="round" opacity=".55" />
          <rect x="29" y="24" width="102" height="88" rx="23" fill="#75813d" />
          <rect x="29" y="17" width="102" height="88" rx="23" fill="#d4df84" stroke="#f9f3be" strokeWidth="2" />
          <rect x="37" y="25" width="86" height="72" rx="17" fill="#b7c965" stroke="#84954c" strokeWidth="1.5" />
          <path d="M56 62A24 24 0 0 1 104 62Z" fill="#0f3935" />
          <path d="M62 57A19 19 0 0 1 98 57" stroke="#f5e99c" strokeWidth="2.5" strokeDasharray="1.5 5" strokeLinecap="round" />
          <path d="m80 61 10-14" stroke="#ff835d" strokeWidth="3" strokeLinecap="round" />
          <circle cx="80" cy="61" r="3.8" fill="#fbf1bc" />
          <path d="M61 81h38m-29 7h20" stroke="#84954c" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {kind === 'report' && (
        <>
          <path d="M42 18h76a11 11 0 0 1 11 11v85a11 11 0 0 1-11 11H42a11 11 0 0 1-11-11V29a11 11 0 0 1 11-11Z" fill="#284353" />
          <path d="M36 14h82l-7 23 10 8v69H36Z" fill="#fdf0ca" stroke="#a8a36a" strokeWidth="1.5" />
          <path d="M53 28h48M48 49h58m-58 11h58m-58 11h58m-58 11h58m-58 11h43" stroke="#979771" strokeWidth="1.5" strokeLinecap="round" />
          <rect x="62" y="8" width="32" height="16" rx="5" fill="#ffd66c" stroke="#546553" strokeWidth="1.5" />
          <path d="M57 74h9l6-11 6 18 7-11h15" stroke="#b03c49" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="m116 94 18-26 5 4-18 25-6 4Z" fill="#f47759" stroke="#552d30" strokeWidth="1.5" strokeLinejoin="round" />
        </>
      )}
      {kind === 'water' && (
        <>
          <circle cx="80" cy="65" r="56" fill="#164d66" />
          <path d="M49 36h62l-8 67H57Z" fill="#a6e4e3" fillOpacity=".38" stroke="#d6f5ec" strokeWidth="3" strokeLinejoin="round" />
          <path d="M54 64q13-8 26 0t26 0l-4 36H58Z" fill="#50cee9" />
          <path d="M59 47l3 40m33-3h7m-6-9h8" stroke="#e6ffff" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="80" cy="36" rx="31" ry="4" fill="#9fe7e9" stroke="#e0f8f1" strokeWidth="2" />
        </>
      )}
      {kind === 'energy' && (
        <>
          <circle cx="80" cy="65" r="56" fill="#715431" />
          <rect x="29" y="24" width="102" height="86" rx="16" fill="#a45730" />
          <rect x="29" y="19" width="102" height="86" rx="16" fill="#ffd56b" stroke="#ffeaaa" strokeWidth="2" />
          <rect x="40" y="34" width="80" height="38" rx="6" fill="#222e28" />
          <path d="M63 46h10v13H63Zm24 0h10v13H87Z" stroke="#e4f697" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="105" cy="88" r="6" fill="#ce6940" />
          <path d="M50 88h30" stroke="#9b6038" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 5" />
        </>
      )}
      {kind === 'meal' && (
        <>
          <circle cx="80" cy="65" r="56" fill="#2d5e51" />
          <circle cx="80" cy="65" r="43" fill="#fbefc8" stroke="#c3d469" strokeWidth="4" />
          <circle cx="80" cy="65" r="32" fill="#e5d7af" />
          <path d="M58 79C54 60 68 45 90 45C93 64 78 81 58 79Z" fill="#4b8245" />
          <path d="M75 81C70 64 81 52 96 54C109 65 95 86 75 81Z" fill="#7ca04c" />
          <path d="M60 78l24-24" stroke="#bbd688" strokeWidth="2" strokeLinecap="round" />
          <circle cx="93" cy="69" r="9" fill="#d8523d" />
          <circle cx="102" cy="78" r="7" fill="#ff9164" />
          <path d="M16 52v24m-4-24v9a4 4 0 0 0 8 0v-9m126 0v24m-5-13 5-11" stroke="#e4f0a3" strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}
      {kind === 'chat' && (
        <>
          <circle cx="80" cy="66" r="56" fill="#244c54" />
          <path d="M69 52h49a15 15 0 0 1 15 15v17a15 15 0 0 1-15 15h-5l-7 13-13-13H69a15 15 0 0 1-15-15V67a15 15 0 0 1 15-15Z" fill="#a3dbdc" stroke="#1b3e44" strokeWidth="2" />
          <path d="M39 30h62a14 14 0 0 1 14 14v20a14 14 0 0 1-14 14H65L49 92V78H39a14 14 0 0 1-14-14V44a14 14 0 0 1 14-14Z" fill="#f7df8c" stroke="#675333" strokeWidth="2" />
          <path d="M48 54h46" stroke="#526846" strokeWidth="8" strokeDasharray="1 14" strokeLinecap="round" />
          <path d="M86 87h30" stroke="#3e777a" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {kind === 'bell' && (
        <>
          <circle cx="80" cy="65" r="56" fill="#514139" />
          <path d="M46 96h68q-16-16-16-42q0-19-18-19T62 54q0 26-16 42Z" fill="#c07d33" stroke="#7e4828" strokeWidth="2" />
          <path d="M46 90h68q-16-15-16-41q0-18-18-18T62 49q0 26-16 41Z" fill="#fbd36d" stroke="#ffedb8" strokeWidth="2" />
          <path d="M68 49c0-6 4-11 10-13m-6 64a9 9 0 0 0 16 0" stroke="#f2ba55" strokeWidth="4" strokeLinecap="round" />
          <path d="m39 55-8-7m7 21-10 1m92-15 9-7m-8 21 11 1" stroke="#ffe4a4" strokeWidth="3" strokeLinecap="round" />
          <circle cx="80" cy="28" r="4" fill="#fbba60" />
        </>
      )}
      {kind === 'profile' && (
        <>
          <circle cx="80" cy="65" r="56" fill="#2b5650" />
          <rect x="28" y="31" width="104" height="76" rx="17" fill="#6c8063" />
          <rect x="28" y="26" width="104" height="76" rx="17" fill="#f8e8af" stroke="#a5a875" strokeWidth="2" />
          <circle cx="55" cy="53" r="10" fill="#43745f" />
          <path d="M39 83a16 16 0 0 1 32 0Z" fill="#70a887" />
          <path d="M81 51h34m-34 13h29m-29 13h22" stroke="#847a52" strokeWidth="3" strokeLinecap="round" />
          <path d="M49 30h14" stroke="#fff8d9" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
    </svg>
  )
}

const amount = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })

export function EnergyCounter({ value, target, compact = false }: { value: number | null; target?: number | null; compact?: boolean }) {
  const display = value == null ? '—' : amount.format(value)
  return (
    <div className="health-energy" data-compact={compact || undefined}>
      <div className="health-energy__title"><Flame size={16} aria-hidden="true" /> Năng lượng đã lưu</div>
      <output className="health-energy__screen" aria-label="Năng lượng đã lưu">
        <span key={display} className="health-energy__number">{display}</span>
        <span className="health-energy__unit">kcal</span>
      </output>
      {target != null && target > 0 && (
        <div className="health-energy__target">
          <div aria-hidden="true" className="health-energy__track">
            <span style={{ inlineSize: `${Math.min(100, Math.max(0, (value ?? 0) / target * 100))}%` }} />
          </div>
          <span>Mục tiêu <strong>{amount.format(target)} kcal</strong></span>
        </div>
      )}
    </div>
  )
}
