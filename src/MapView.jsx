import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Mapa del recorrido: paradas con ubicación, numeradas en orden y unidas con una línea punteada.
export default function MapView({ stops, types, onOpen }) {
  const el = useRef(null)
  const located = stops.filter((s) => s.lat != null && s.lng != null)
  useEffect(() => {
    if (!el.current || !located.length) return
    const map = L.map(el.current, { zoomControl: true, attributionControl: true })
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
      subdomains: 'abcd',
      attribution: '&copy; OpenStreetMap &copy; CARTO',
    }).addTo(map)
    const pts = located.map((s) => [s.lat, s.lng])
    L.polyline(pts, { color: '#E5A142', weight: 3, dashArray: '2 8', lineCap: 'round' }).addTo(map)
    located.forEach((s, i) => {
      const T = types[s.type]
      const icon = L.divIcon({
        className: 'pin',
        html: `<span style="background:${T.tint};color:${T.ink};border-color:${T.ink}">${i + 1}</span>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      })
      L.marker([s.lat, s.lng], { icon, title: s.name || T.label, keyboard: true })
        .addTo(map)
        .on('click', () => onOpen(s))
    })
    if (pts.length === 1) map.setView(pts[0], 13)
    else map.fitBounds(pts, { padding: [36, 36] })
    return () => map.remove()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(located.map((s) => [s.id, s.lat, s.lng, s.type]))])

  return (
    <div className="stack-s">
      {located.length > 0 ? (
        <div ref={el} className="map" role="region" aria-label="Mapa del recorrido" />
      ) : (
        <p className="map-empty">Todavía ninguna parada tiene ubicación. Editá una parada y tocá "Buscar ubicación" o "Estoy acá".</p>
      )}
      {located.length > 0 && (
        <ol className="map-list">
          {located.map((s, i) => (
            <li key={s.id}>
              <button onClick={() => onOpen(s)}>
                <span className="map-num" style={{ background: types[s.type].tint, color: types[s.type].ink }}>{i + 1}</span>
                <span>{s.name || types[s.type].label}</span>
                <span className="muted small">Día {s.day}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
      {stops.length > located.length && located.length > 0 && (
        <p className="note">{stops.length - located.length} {stops.length - located.length === 1 ? 'parada no tiene' : 'paradas no tienen'} ubicación todavía.</p>
      )}
    </div>
  )
}
