// Recorrido ilustrado: un camino punteado que serpentea por todas las paradas del viaje, en orden.
// No necesita conexión ni ubicaciones: usa el orden del itinerario.
const W = 360
const STEP = 104
const LEFT = 64
const RIGHT = W - 64
const clip = (t, n = 22) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t)

const pinPath = 'M0 0 C-4 -9 -15 -16 -15 -29 A15 15 0 1 1 15 -29 C15 -16 4 -9 0 0Z'

export default function RouteIllustration({ stops, types, onOpen, placeOf = () => '' }) {
  if (!stops.length) {
    return <p className="map-empty">Cuando cargues paradas, acá vas a ver el recorrido dibujado.</p>
  }
  const top = 100
  const GAP = 40 // espacio extra cuando empieza un día nuevo, para su cartelito
  let extra = 0
  const pts = stops.map((s, i) => {
    if (i > 0 && stops[i - 1].day !== s.day) extra += GAP
    return { s, x: i % 2 === 0 ? LEFT : RIGHT, y: top + i * STEP + extra }
  })
  const H = pts.at(-1).y + 120
  // camino: arranca arriba a la izquierda y une los pines con curvas suaves
  let d = `M ${LEFT - 40} 22 C ${LEFT - 40} 46, ${LEFT} 30, ${pts[0].x} ${pts[0].y - 8}`
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    const my = (a.y + b.y) / 2
    d += ` C ${a.x} ${my + 10}, ${b.x} ${my - 30}, ${b.x} ${b.y - 8}`
  }
  const last = pts.at(-1)
  const endX = last.x === LEFT ? last.x + 120 : last.x - 120
  d += ` C ${last.x} ${last.y + 40}, ${endX - 50 * (last.x === LEFT ? 1 : -1)} ${last.y + 66}, ${endX - 22 * (last.x === LEFT ? 1 : -1)} ${last.y + 66}`
  const endPlane = last.x === LEFT ? 1 : -1

  return (
    <div className="route-card">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Recorrido ilustrado con ${stops.length} paradas`}>
        <circle cx={LEFT - 40} cy="18" r="5" fill="#FFFBF5" stroke="#4A4F57" strokeWidth="1.6" />
        <path d={d} fill="none" stroke="#4A4F57" strokeWidth="2" strokeDasharray="7 7" strokeLinecap="round" />
        {/* avioncito al final del camino */}
        <g transform={`translate(${endX + 8 * endPlane} ${last.y + 66}) rotate(${endPlane > 0 ? 90 : -90}) scale(.26)`}>
          <path d="M0 -112 C13 -112 18 -94 18 -72 L18 -22 L104 26 L104 50 L18 24 L18 62 L44 82 L44 98 L0 88 L-44 98 L-44 82 L-18 62 L-18 24 L-104 50 L-104 26 L-18 -22 L-18 -72 C-18 -94 -13 -112 0 -112Z" fill="#fff" stroke="#4A4F57" strokeWidth="6" strokeLinejoin="round" />
        </g>
        {pts.map(({ s, y }, i) => {
          if (i > 0 && stops[i - 1].day === s.day) return null
          const cy = i === 0 ? 34 : y - 72
          const cx = W / 2
          const place = clip((placeOf(s.day) || '').split(',')[0].trim(), 20)
          const label = place ? `Día ${s.day} · ${place}` : `Día ${s.day}`
          const w = Math.min(W - 24, 24 + label.length * 7)
          return (
            <g key={'d' + s.day}>
              <rect x={cx - w / 2} y={cy - 12} width={w} height="24" rx="12" fill="#FBE7A1" stroke="#B0741E" strokeWidth="1.2" />
              <text x={cx} y={cy + 4} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#5C4500">{label}</text>
            </g>
          )
        })}
        {pts.map(({ s, x, y }, i) => {
          const T = types[s.type]
          const right = x === LEFT
          return (
            <g key={s.id} className="route-stop" onClick={() => onOpen(s)} role="button" tabIndex="0" aria-label={`${i + 1}. ${s.name || T.label}, día ${s.day}`} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpen(s)}>
              <ellipse cx={x} cy={y + 2} rx="10" ry="3" fill="#4A4F57" opacity=".12" />
              <g transform={`translate(${x} ${y})`}>
                <path d={pinPath} fill={T.tint} stroke={T.ink} strokeWidth="1.6" />
                <circle cx="0" cy="-29" r="9.5" fill="#fff" stroke={T.ink} strokeWidth="1.2" />
                <text x="0" y="-25" textAnchor="middle" fontSize="11" fontWeight="700" fill={T.ink}>{i + 1}</text>
              </g>
              <text x={right ? x + 26 : x - 26} y={y - 28} textAnchor={right ? 'start' : 'end'} fontSize="14" fontWeight="600" fill="#22262B">{clip(s.name || T.label)}</text>
              <text x={right ? x + 26 : x - 26} y={y - 12} textAnchor={right ? 'start' : 'end'} fontSize="12" fill="#5E6167">
                {T.label}
                {s.rating > 0 && <tspan fill="#B06A00" letterSpacing="1">{'  ' + '★'.repeat(s.rating)}</tspan>}
              </text>
              <rect x={right ? x - 18 : x - 190} y={y - 60} width="208" height="66" fill="transparent" />
            </g>
          )
        })}
      </svg>
    </div>
  )
}
