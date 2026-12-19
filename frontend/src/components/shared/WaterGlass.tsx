import { useId } from 'react'

export function InteractiveWaterGlass({
  currentMl,
  goalMl = 2000,
  useAsScale = false,
}: {
  currentMl: number
  goalMl?: number
  useAsScale?: boolean
}) {
  const id = useId()
  const clipId = `${id}-glass`
  const waterId = `${id}-water`
  const glassId = `${id}-glass-tint`
  const goal = goalMl > 0 ? goalMl : 2000
  const pct = Math.min(1, Math.max(0, currentMl / goal))
  const waterTopY = 278 - pct * 238
  const isFull = currentMl >= goal

  return (
    <div className="relative flex flex-col items-center">
      <svg
        role="img"
        viewBox="17 10 226 290"
        className="h-64 w-48"
        fill="none"
        aria-label={useAsScale ? `Ly nước đã ghi ${currentMl} ml` : `Ly nước đã uống ${currentMl} trên ${goal} ml`}
      >
        <defs>
          <clipPath id={clipId}>
            <path d="M40 30 L180 30 L162 274 C161 284 152 290 142 290 L78 290 C68 290 59 284 58 274 Z" />
          </clipPath>
          <linearGradient id={waterId} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#38c7e8" />
            <stop offset="1" stopColor="#1063bc" />
          </linearGradient>
          <linearGradient id={glassId}>
            <stop stopColor="#cbf4f8" stopOpacity=".55" />
            <stop offset=".52" stopColor="#f2fcff" stopOpacity=".08" />
            <stop offset="1" stopColor="#b8eaef" stopOpacity=".4" />
          </linearGradient>
        </defs>
        <path
          d="M40 30 L180 30 L162 274 C161 284 152 290 142 290 L78 290 C68 290 59 284 58 274 Z"
          fill={`url(#${glassId})`}
          stroke="#9fd9e5"
          strokeWidth="4"
        />
        <g clipPath={`url(#${clipId})`}>
          {pct > 0 && <g className="device-motion" style={{ transform: `translateY(${waterTopY}px)` }}>
            <path
              d="M-120 8 Q-55 -6 10 8 T140 8 T270 8 T400 8 L400 300 L-120 300 Z"
              fill={`url(#${waterId})`}
              className="nc-wave-slow"
            />
            <path
              d="M-120 14 Q-50 26 15 14 T145 14 T275 14 T405 14 L405 300 L-120 300 Z"
              fill="#4cdded"
              opacity="0.55"
              className="nc-wave-fast"
            />
            {pct > 0.15 && (
              <>
                <circle cx="88" cy="78" r="5" fill="#FAF6EE" opacity="0.4" className="nc-bubble" />
                <circle cx="132" cy="116" r="4" fill="#FAF6EE" opacity="0.45" className="nc-bubble-delay" />
              </>
            )}
          </g>}
        </g>
        <path d="M55 53 73 257c1 9 5 15 12 17M166 64l-8 114" stroke="#e2f7fb" strokeOpacity=".74" strokeWidth="4" strokeLinecap="round" />
        <ellipse cx="110" cy="31" rx="70" ry="10" stroke="#c3eaf1" strokeWidth="4" />
        {[1, 0.75, 0.5, 0.25]
          .map((ratio) => ({ y: 292 - ratio * 240, label: Math.round(goal * ratio) }))
          .map((mark) => (
            <g key={mark.label}>
              <line x1="164" y1={mark.y} x2="178" y2={mark.y} stroke="var(--glass-mark, #4A5D58)" strokeWidth="2" />
              <text x="184" y={mark.y + 4} fill="var(--glass-mark, #364A45)" fontSize="13" fontWeight="700">
                {mark.label}
              </text>
            </g>
          ))}
      </svg>

      {isFull && !useAsScale && (
        <div className="mt-2 rounded-full bg-pine px-4 py-1.5 text-xs font-bold text-paper">
          Đầy ly — Đã uống đủ nước hôm nay
        </div>
      )}
    </div>
  )
}
