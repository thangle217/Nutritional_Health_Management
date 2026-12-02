import { useId } from 'react'

export function InteractiveWaterGlass({ currentMl, goalMl = 2000 }: { currentMl: number; goalMl?: number }) {
  const clipId = useId();
  const goal = goalMl > 0 ? goalMl : 2000;
  const pct = Math.min(1, Math.max(0, currentMl / goal));
  const waterTopY = 290 - pct * 252;
  const isFull = currentMl >= goal;

  return (
    <div className="relative flex flex-col items-center">
      <svg role="img" viewBox="0 0 230 300" className="w-48 h-64" fill="none" aria-label={`Ly nước đã uống ${currentMl} trên ${goal} ml`}>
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
        {[1, 0.75, 0.5, 0.25].map(ratio => ({ y: 290 - ratio * 240, label: Math.round(goal * ratio) })).map((mark) => (
          <g key={mark.label}>
            <line x1="162" y1={mark.y} x2="176" y2={mark.y} stroke="var(--glass-mark, #4A5D58)" strokeWidth="2" />
            <text x="181" y={mark.y + 4} fill="var(--glass-mark, #364A45)" fontSize="12" fontWeight="700">
              {mark.label}
            </text>
          </g>
        ))}
      </svg>

      {isFull && (
        <div className="mt-2 px-4 py-1.5 rounded-full bg-[#1E5F54] text-white text-xs font-bold">
          Đã đạt mục tiêu nước hôm nay
        </div>
      )}
    </div>
  );
}

export function BathroomScaleSVG({ weightKg, bmi }: { weightKg: number; bmi: number }) {
  const clampedBmi = Math.min(32, Math.max(15, Number(bmi) || 21.5));
  const angle = -70 + ((clampedBmi - 15) / 17) * 140;

  return (
    <svg role="img" aria-label={`Cân nặng ${weightKg} kg, BMI ${bmi}`} viewBox="0 0 260 200" className="w-full max-w-[230px] h-auto" fill="none">
      <rect x="24" y="12" width="212" height="176" rx="28" fill="#FAF6EE" stroke="#DDD3BD" strokeWidth="5" />
      <rect x="58" y="32" width="144" height="58" rx="14" fill="#123832" />
      <text x="122" y="70" textAnchor="middle" fill="#FAF6EE" fontSize="30" fontWeight="800">
        {Number(weightKg).toFixed(1)}
      </text>
      <text x="174" y="70" fill="#A7DFCE" fontSize="12" fontWeight="700">
        kg
      </text>
      <path d="M62 154 A68 68 0 0 1 198 154" stroke="#E2DAC7" strokeWidth="11" strokeLinecap="round" />
      <path d="M90 114 A68 68 0 0 1 170 114" stroke="#1E5F54" strokeWidth="11" strokeLinecap="round" />
      <g
        className="device-motion"
        style={{
          transform: `rotate(${angle}deg)`,
          transformOrigin: '130px 154px',
        }}
      >
        <line x1="130" y1="154" x2="130" y2="106" stroke="#123832" strokeWidth="4" strokeLinecap="round" />
      </g>
      <circle cx="130" cy="154" r="7" fill="#123832" />
      <text x="130" y="177" textAnchor="middle" fill="#364A45" fontSize="12" fontWeight="700">
        BMI {bmi}
      </text>
    </svg>
  );
}

export function BloodPressureMonitorSVG({ sys, dia, statusLabel, tone }: {
  sys: number; dia: number; statusLabel: string; tone: 'danger' | 'warning' | 'success'
}) {
  const pointerX = tone === 'danger' ? 245 : tone === 'warning' ? 170 : 95;
  const badgeFill = tone === 'danger' ? '#B91C1C' : tone === 'warning' ? '#92400E' : '#1E5F54';

  return (
    <svg role="img" aria-label={`Huyết áp ${sys}/${dia} mmHg, ${statusLabel}`} viewBox="0 0 340 220" className="w-full max-w-[270px] h-auto" fill="none">
      <rect x="20" y="12" width="300" height="196" rx="26" fill="#FAF6EE" stroke="#DDD3BD" strokeWidth="5" />
      <rect x="38" y="28" width="264" height="114" rx="16" fill="#123832" />
      <text x="58" y="54" fill="#A7DFCE" fontSize="12" fontWeight="700">
        TÂM THU (SYS)
      </text>
      <text x="58" y="96" fill="#FAF6EE" fontSize="34" fontWeight="800">
        {sys}
      </text>
      <text x="182" y="54" fill="#A7DFCE" fontSize="12" fontWeight="700">
        TÂM TRƯƠNG
      </text>
      <text x="182" y="96" fill="#D5EFE6" fontSize="34" fontWeight="800">
        {dia}
      </text>
      <line x1="58" y1="112" x2="282" y2="112" stroke="#24574E" strokeWidth="1.5" />
      <text x="58" y="132" fill="#B5D4CA" fontSize="12" fontWeight="600">
        mmHg
      </text>
      <rect x="172" y="116" width="110" height="22" rx="11" fill={badgeFill} />
      <text x="227" y="131" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="700">
        {statusLabel}
      </text>
      <rect x="58" y="166" width="74" height="9" rx="4.5" fill="#10B981" />
      <rect x="138" y="166" width="74" height="9" rx="4.5" fill="#F59E0B" />
      <rect x="218" y="166" width="74" height="9" rx="4.5" fill="#EF4444" />
      <g style={{ transform: `translateX(${pointerX}px)` }}>
        <polygon points="0,154 -6,163 6,163" fill="#123832" />
      </g>
      <text x="95" y="193" textAnchor="middle" fill="#364A45" fontSize="12" fontWeight="700">
        Bình thường
      </text>
      <text x="175" y="193" textAnchor="middle" fill="#364A45" fontSize="12" fontWeight="700">
        Hơi cao
      </text>
      <text x="255" y="193" textAnchor="middle" fill="#364A45" fontSize="12" fontWeight="700">
        Cao
      </text>
    </svg>
  );
}

export function GlucometerSVG({ value, context }: { value: number; context: string }) {
  return (
    <svg role="img" aria-label={`Đường huyết ${value} mmol/L, ${context}`} viewBox="0 0 220 215" className="w-full max-w-[185px] h-auto" fill="none">
      <rect x="44" y="10" width="132" height="154" rx="24" fill="#FAF6EE" stroke="#DDD3BD" strokeWidth="5" />
      <rect x="62" y="28" width="96" height="86" rx="14" fill="#123832" />
      <text x="110" y="74" textAnchor="middle" fill="#FAF6EE" fontSize="32" fontWeight="800">
        {Number(value).toFixed(1)}
      </text>
      <text x="110" y="96" textAnchor="middle" fill="#A7DFCE" fontSize="12" fontWeight="700">
        mmol/L
      </text>
      <circle cx="110" cy="138" r="11" fill="#1E5F54" />
      <rect x="96" y="164" width="28" height="34" rx="4" fill="#FAF6EE" stroke="#B7CFC6" strokeWidth="3" />
      <path d="M110 174 C110 174 117 183 117 187 A7 7 0 0 1 103 187 C103 183 110 174 110 174 Z" fill="#DC2626" />
      <text x="110" y="212" textAnchor="middle" fill="#364A45" fontSize="12" fontWeight="700">
        {context}
      </text>
    </svg>
  );
}
