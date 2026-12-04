export function MiniTrendSparkline({ values = [], unit = '' }: { values?: number[]; unit?: string }) {
  if (!values.length) return null
  const chronological = [...values].reverse()
  const min = Math.min(...chronological)
  const max = Math.max(...chronological)
  const span = Math.max(0.1, max - min)
  const pts = chronological.map((v, i) => {
    const x = chronological.length === 1 ? 120 : 16 + (i / (chronological.length - 1)) * 208
    const y = 52 - ((v - min) / span) * 34
    return { x, y, v }
  })
  const pathD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')

  return (
    <div className="rounded-2xl border border-line bg-cream p-3.5">
      <div className="mb-1 flex items-center justify-between text-xs font-semibold text-quiet">
        <span>Xu hướng gần đây</span>
        <span>
          Thấp nhất {min}
          {unit} • Cao nhất {max}
          {unit}
        </span>
      </div>
      <svg role="img" aria-label="Biểu đồ xu hướng chỉ số gần đây" viewBox="0 0 240 66" className="h-16 w-full" fill="none">
        <path d={pathD} stroke="#1E5F54" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        {pts.map((p, idx) => (
          <circle key={idx} cx={p.x} cy={p.y} r="4" fill="#FAF6EE" stroke="#1E5F54" strokeWidth="2.5" />
        ))}
      </svg>
    </div>
  )
}
