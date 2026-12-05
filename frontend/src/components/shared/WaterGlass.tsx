import { useId } from 'react'

export function InteractiveWaterGlass({
  currentMl,
  goalMl = 2000,
}: {
  currentMl: number
  goalMl?: number
}) {
  const clipId = useId()
  const goal = goalMl > 0 ? goalMl : 2000
  const pct = Math.min(1, Math.max(0, currentMl / goal))
  const waterTopY = 278 - pct * 238
  const isFull = currentMl >= goal

  return (
    <div className="relative flex flex-col items-center">
      <svg
        role="img"
        viewBox="0 0 230 300"
        className="h-64 w-48"
        fill="none"
        aria-label={`Ly nước đã uống ${currentMl} trên ${goal} ml`}
      >
        <defs>
          <clipPath id={clipId}>
            <path d="M40 30 L180 30 L162 274 C161 284 152 290 142 290 L78 290 C68 290 59 284 58 274 Z" />
          </clipPath>
        </defs>
        <path
          d="M40 30 L180 30 L162 274 C161 284 152 290 142 290 L78 290 C68 290 59 284 58 274 Z"
          fill="#F3EDE0"
          stroke={isFull ? '#1E5F54' : '#C6D8D2'}
          strokeWidth="5"
        />
        <g clipPath={`url(#${clipId})`}>
          <g className="device-motion" style={{ transform: `translateY(${waterTopY}px)` }}>
            <path
              d="M-120 8 Q-55 -6 10 8 T140 8 T270 8 T400 8 L400 300 L-120 300 Z"
              fill="#1E5F54"
              opacity="0.9"
              className="nc-wave-slow"
            />
            <path
              d="M-120 14 Q-50 26 15 14 T145 14 T275 14 T405 14 L405 300 L-120 300 Z"
              fill="#3A8F7E"
              opacity="0.55"
              className="nc-wave-fast"
            />
            {pct > 0.15 && (
              <>
                <circle cx="88" cy="78" r="5" fill="#FAF6EE" opacity="0.4" className="nc-bubble" />
                <circle cx="132" cy="116" r="4" fill="#FAF6EE" opacity="0.45" className="nc-bubble-delay" />
              </>
            )}
          </g>
        </g>
        {[1, 0.75, 0.5, 0.25]
          .map((ratio) => ({ y: 292 - ratio * 240, label: Math.round(goal * ratio) }))
          .map((mark) => (
            <g key={mark.label}>
              <line x1="162" y1={mark.y} x2="176" y2={mark.y} stroke="var(--glass-mark, #4A5D58)" strokeWidth="2" />
              <text x="181" y={mark.y + 4} fill="var(--glass-mark, #364A45)" fontSize="12" fontWeight="700">
                {mark.label}
              </text>
            </g>
          ))}
      </svg>

      {isFull && (
        <div className="mt-2 rounded-full bg-pine px-4 py-1.5 text-xs font-bold text-paper">
          Đầy ly — Đã uống đủ nước hôm nay
        </div>
      )}
    </div>
  )
}
