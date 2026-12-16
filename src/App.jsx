import { useCallback, useEffect, useMemo, useState } from 'react'
import * as db from './db.js'
import MapView from './MapView.jsx'
import RouteIllustration from './RouteIllustration.jsx'

// ---------- Datos fijos ----------
export const TYPES = {
  lugar: { label: 'Lugar', tint: '#D3EDD8', ink: '#22553A' },
  traslado: { label: 'Traslado', tint: '#D6E6F5', ink: '#1F3B57' },
  aloja: { label: 'Alojamiento', tint: '#FADDE1', ink: '#7A2E3E' },
  comida: { label: 'Comida', tint: '#FCE3C3', ink: '#7A4A0C' },
}
const TAGS = ['Imperdible', 'Tip', 'Volvería', 'Evitar']
const MEDIOS = ['Avión', 'Micro', 'Tren', 'Auto', 'Barco', 'Bici', 'A pie', 'Otro']
const ALOJAS = ['Hotel', 'Hostel', 'Departamento', 'Cabaña', 'Camping', 'Casa de alguien', 'Otro']
const COLORS = ['#F8C98A', '#FBE7A1', '#F6C1C7', '#A9CBEA', '#A8D8B0']
// Viajes creados con los colores anteriores se muestran con su equivalente pastel.
const OLD = { '#2F5D50': '#A8D8B0', '#3F6E8C': '#A9CBEA', '#7A2E3A': '#F6C1C7', '#A1461F': '#F8C98A', '#5B4B8A': '#A9CBEA', '#4A5A3A': '#A8D8B0' }
const coverColor = (c) => OLD[c] || c || COLORS[3]

// ---------- Rutas (con # para que funcione en cualquier hosting) ----------
function useRoute() {
  const read = () => (location.hash.replace(/^#/, '') || '/').split('?')
  const [r, setR] = useState(read)
  useEffect(() => {
    const on = () => {
      setR(read())
      window.scrollTo(0, 0)
    }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  return { path: r[0], query: new URLSearchParams(r[1] || '') }
}
const go = (path) => (location.hash = path)
const back = () => history.back()

// ---------- Utilidades ----------
const parseDay = (s) => (s ? new Date(s + 'T12:00:00') : null)
const fmt = (d, o = { day: 'numeric', month: 'short' }) => d.toLocaleDateString('es-AR', o)
function tripDates(t) {
  const a = parseDay(t.start), b = parseDay(t.end)
  if (!a) return ''
  if (!b || +a === +b) return fmt(a, { day: 'numeric', month: 'long', year: 'numeric' })
  return `${fmt(a)} al ${fmt(b, { day: 'numeric', month: 'short', year: 'numeric' })}`
}
function dayDate(t, n) {
  const a = parseDay(t.start)
  if (!a) return ''
  a.setDate(a.getDate() + n - 1)
  return fmt(a, { weekday: 'short', day: 'numeric', month: 'short' })
}
function datesDayCount(t) {
  const a = parseDay(t.start), b = parseDay(t.end)
  return a && b && b >= a ? Math.round((b - a) / 864e5) + 1 : 1
}
// Ubicación del día: la que cargaste ese día o, si no, la del día anterior.
export function dayPlace(trip, n) {
  for (let k = n; k >= 1; k--) if (trip?.dayPlaces?.[k]) return trip.dayPlaces[k]
  return ''
}
const isStay = (s) => s.type === 'aloja'
const stayLast = (s) => s.day + Math.max(1, +s.noches || 1) - 1
const stayRange = (s) => (stayLast(s) > s.day ? `Día ${s.day} al ${stayLast(s)}` : `Día ${s.day}`)
const stars = (r) => '★★★★★'.slice(0, r || 0) + '☆☆☆☆☆'.slice(0, 5 - (r || 0))
function stopSubtitle(s) {
  const bits = []
  if (s.type === 'traslado') {
    if (s.medio) bits.push(s.medio)
    if (s.desde || s.hasta) bits.push([s.desde, s.hasta].filter(Boolean).join(' a '))
    if (s.duracion) bits.push(s.duracion)
  }
  if (s.type === 'aloja') {
    if (s.alojaTipo) bits.push(s.alojaTipo)
    if (s.noches) bits.push(`${s.noches} ${+s.noches === 1 ? 'noche' : 'noches'}`)
  }
  if (s.type === 'comida' && s.pedido) bits.push(s.pedido)
  if (s.hora) bits.push(s.hora)
  return bits.join(' · ')
}

function useBlobUrl(blob) {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob])
  useEffect(() => () => url && URL.revokeObjectURL(url), [url])
  return url
}

// ---------- Íconos ----------
const P = {
  lugar: <><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></>,
  traslado: <path d="M3 12l18-8-6 18-3-7z" />,
  aloja: <><path d="M3 19V6M3 14h18v5M21 14v-2a3 3 0 0 0-3-3h-7v5" /><circle cx="7" cy="11" r="1.6" /></>,
  comida: <path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-2 0-3 2-3 6s1 4 3 4" />,
  back: <path d="M15 5l-7 7 7 7" />,
  plus: <path d="M12 5v14M5 12h14" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" />,
  up: <path d="M6 15l6-6 6 6" />,
  down: <path d="M6 9l6 6 6-6" />,
  camera: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  share: <path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6" />,
}
const Icon = ({ name, size = 22 }) => (
  <svg className="ic" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">{P[name]}</svg>
)

// ---------- App ----------
export default function App() {
  const { path, query } = useRoute()
  useEffect(() => {
    db.askPersistentStorage()
  }, [])
  let m
  if ((m = path.match(/^\/viaje\/nuevo$/))) return <TripForm />
  if ((m = path.match(/^\/viaje\/([^/]+)\/editar$/))) return <TripForm id={m[1]} />
  if ((m = path.match(/^\/viaje\/([^/]+)\/parada\/nueva$/))) return <StopForm tripId={m[1]} day={+query.get('dia') || 1} tipo={query.get('tipo')} />
  if ((m = path.match(/^\/viaje\/([^/]+)$/))) return <TripView id={m[1]} />
  if ((m = path.match(/^\/parada\/([^/]+)\/editar$/))) return <StopForm id={m[1]} />
  if ((m = path.match(/^\/parada\/([^/]+)$/))) return <StopView id={m[1]} />
  return <Home />
}

// ---------- Inicio ----------
function Home() {
  const [trips, setTrips] = useState(null)
  useEffect(() => {
    db.listTrips().then(setTrips)
  }, [])
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
  return (
    <main className="page">
      <header className="row between">
        <h1 className="brand">
          Bitácora
          <span className="brand-dots" aria-hidden="true">
            {COLORS.map((c) => <i key={c} style={{ background: c }} />)}
          </span>
        </h1>
        {trips?.length > 0 && (
          <button className="btn primary small" onClick={() => go('/viaje/nuevo')}>
            <Icon name="plus" size={18} /> Nuevo viaje
          </button>
        )}
      </header>
      {trips && trips.length === 0 && (
        <section className="welcome">
          <div className="welcome-art">
            <img src="./ilustracion.svg" alt="" width="220" height="220" />
          </div>
          <h2 className="welcome-title">¿A dónde te llevó el último viaje?</h2>
          <p className="welcome-text">Guardalo día por día, con fotos y recomendaciones, para recordarlo y compartirlo con tus amigos.</p>
          <ul className="welcome-grid" aria-label="Qué podés guardar">
            {Object.entries(TYPES).map(([k, v]) => (
              <li key={k} style={{ background: v.tint, color: v.ink }}>
                <Icon name={k} />
                <span>{{ lugar: 'Lugares', traslado: 'Traslados', aloja: 'Alojamientos', comida: 'Comidas' }[k]}</span>
              </li>
            ))}
          </ul>
          <button className="btn primary big welcome-btn" onClick={() => go('/viaje/nuevo')}>
            <Icon name="plus" size={20} /> Crear mi primer viaje
          </button>
        </section>
      )}
      <div className="stack">
        {trips?.map((t) => <TripCard key={t.id} trip={t} />)}
      </div>
      {ios && !standalone && (
        <p className="hint">
          Para usarla como app: tocá <strong>Compartir</strong> <Icon name="share" size={16} /> y después{' '}
          <strong>Agregar a pantalla de inicio</strong>.
        </p>
      )}
    </main>
  )
}

function TripCard({ trip }) {
  const [info, setInfo] = useState({ count: 0, photo: null })
  useEffect(() => {
    db.listStops(trip.id).then(async (stops) => {
      setInfo({ count: stops.length, photo: await db.firstPhoto(stops.map((s) => s.id)) })
    })
  }, [trip.id])
  const url = useBlobUrl(trip.coverBlob || info.photo?.blob)
  return (
    <button className="card trip-card" onClick={() => go(`/viaje/${trip.id}`)}>
      <div className={'cover' + (url ? '' : ' no-photo')} style={{ backgroundColor: coverColor(trip.color), backgroundImage: url ? `url(${url})` : undefined }}>
        <span className="cover-title">{trip.title}</span>
        {trip.dest && <span className="cover-sub">{trip.dest}</span>}
      </div>
      <div className="card-body">
        <span className="muted">
          {[tripDates(trip), `${info.count} ${info.count === 1 ? 'parada' : 'paradas'}`].filter(Boolean).join(' · ')}
        </span>
        {trip.companions?.length > 0 && <span className="muted">Con {joinNames(trip.companions)}</span>}
      </div>
    </button>
  )
}
const joinNames = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a.at(-1))

// ---------- Crear / editar viaje ----------
function TripForm({ id }) {
  const [t, setT] = useState(id ? null : { title: '', dest: '', start: '', end: '', companions: [], visibility: 'privado', color: COLORS[Math.floor(Math.random() * COLORS.length)] })
  const [name, setName] = useState('')
  useEffect(() => {
    if (id) db.getTrip(id).then(setT)
  }, [id])
  if (!t) return null
  const set = (k) => (e) => setT({ ...t, [k]: e.target.value })
  const addName = () => {
    const n = name.trim()
    if (n && !t.companions.includes(n)) setT({ ...t, companions: [...t.companions, n] })
    setName('')
  }
  const save = async (e) => {
    e.preventDefault()
    const saved = await db.saveTrip({ ...t, id: t.id || db.newId(), title: t.title.trim() || 'Viaje sin nombre' })
    if (id) back()
    else location.replace(`#/viaje/${saved.id}`)
  }
  const remove = async () => {
    if (!confirm('¿Borrar este viaje con todas sus paradas y fotos? No se puede deshacer.')) return
    await db.deleteTrip(t.id)
    location.replace('#/')
  }
  return (
    <main className="page">
      <TopBar title={id ? 'Editar viaje' : 'Nuevo viaje'} />
      <form className="stack" onSubmit={save}>
        <Field label="Título" id="title">
          <input id="title" className="in" value={t.title} onChange={set('title')} placeholder="Ej: Escapada a Mendoza" required />
        </Field>
        <Field label="Destino" id="dest">
          <input id="dest" className="in" value={t.dest} onChange={set('dest')} placeholder="Ciudad, provincia o país" />
        </Field>
        <div className="grid2">
          <Field label="Desde" id="start">
            <input id="start" type="date" className="in" value={t.start} onChange={set('start')} />
          </Field>
          <Field label="Hasta" id="end">
            <input id="end" type="date" className="in" value={t.end} min={t.start} onChange={set('end')} />
          </Field>
        </div>
        <div>
          <label className="lbl" htmlFor="comp">Estuve con…</label>
          <div className="chips">
            {t.companions.map((c) => (
              <button type="button" key={c} className="chip on" onClick={() => setT({ ...t, companions: t.companions.filter((x) => x !== c) })} aria-label={`Quitar a ${c}`}>
                {c} <Icon name="x" size={14} />
              </button>
            ))}
          </div>
          <div className="row gap">
            <input id="comp" className="in" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addName())} placeholder="Nombre" />
            <button type="button" className="btn dark" onClick={addName}>Agregar</button>
          </div>
          <p className="note">Cuando sumemos cuentas, cada persona va a poder aceptar la etiqueta y cargar cosas en el viaje.</p>
        </div>
        <div>
          <span className="lbl">Quién lo ve</span>
          <Segmented value={t.visibility} onChange={(v) => setT({ ...t, visibility: v })} options={[['publico', 'Público'], ['privado', 'Privado']]} />
          <p className="note">Por ahora todo queda solo en tu celular; esto se aplica cuando se pueda compartir.</p>
        </div>
        <div>
          <span className="lbl">Foto de portada</span>
          <CoverPicker blob={t.coverBlob} onChange={(b) => setT({ ...t, coverBlob: b })} />
        </div>
        <div>
          <span className="lbl">{t.coverBlob ? 'Color (se usa si sacás la foto)' : 'O elegí un color'}</span>
          <div className="row gap">
            {COLORS.map((c) => (
              <button type="button" key={c} className={'swatch' + (coverColor(t.color) === c ? ' on' : '')} style={{ background: c }} onClick={() => setT({ ...t, color: c })} aria-label={`Color ${c}`} aria-pressed={coverColor(t.color) === c} />
            ))}
          </div>
        </div>
        <button className="btn primary big" type="submit">{id ? 'Guardar cambios' : 'Crear viaje'}</button>
        {id && <button type="button" className="btn danger" onClick={remove}>Borrar viaje</button>}
      </form>
    </main>
  )
}

// ---------- Ver viaje ----------
function TripView({ id }) {
  const [trip, setTrip] = useState(null)
  const [stops, setStops] = useState([])
  const load = useCallback(async () => {
    setTrip((await db.getTrip(id)) || false)
    setStops(await db.listStops(id))
  }, [id])
  useEffect(() => {
    load()
  }, [load])
  if (trip === false) return <NotFound />
  if (!trip) return null
  return <TripBody trip={trip} stops={stops} load={load} id={id} />
}

// "¿Dónde estuviste?" de cada día. Si está vacío, hereda el del día anterior.
function DayPlace({ trip, n, onSave }) {
  const own = trip.dayPlaces?.[n] || ''
  const shown = dayPlace(trip, n)
  const inherited = !own && shown
  const [editing, setEditing] = useState(false)
  const [v, setV] = useState('')
  const start = () => {
    setV(own || shown)
    setEditing(true)
  }
  const save = () => {
    onSave(v.trim())
    setEditing(false)
  }
  if (editing) {
    return (
      <div className="row gap">
        <label htmlFor={'dp' + n} className="sr">Dónde estuviste el día {n}</label>
        <input id={'dp' + n} className="in" autoFocus value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} placeholder="Ej: Cafayate, Salta" />
        <button className="btn dark" onClick={save}>Listo</button>
      </div>
    )
  }
  return (
    <button className={'day-place' + (shown ? '' : ' unset')} onClick={start}>
      <Icon name="lugar" size={16} />
      {shown ? <span>{shown}{inherited && <span className="muted"> (igual que el día anterior)</span>}</span> : <span>¿Dónde estuviste?</span>}
    </button>
  )
}

function RealMap({ stops }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="real-map">
      <button className="btn ghost" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Ocultar mapa real' : 'Ver en el mapa real'}</button>
      {open && <MapView stops={stops} types={TYPES} onOpen={(s) => go(`/parada/${s.id}`)} />}
    </div>
  )
}

// Arma el itinerario como texto y abre el menú de compartir del celular (WhatsApp, etc.).
function tripText(trip, stops, nDays) {
  const lines = [`*${trip.title}*`]
  const head = [trip.dest, tripDates(trip)].filter(Boolean).join(' · ')
  if (head) lines.push(head)
  if (trip.companions?.length) lines.push(`Con ${joinNames(trip.companions)}`)
  const stays = stops.filter(isStay)
  if (stays.length) {
    lines.push('', '*Alojamientos*')
    for (const x of stays) {
      lines.push(`• ${x.name || 'Alojamiento'} (${[x.alojaTipo, stayRange(x)].filter(Boolean).join(' · ')})${x.rating ? ' ' + stars(x.rating) : ''}`)
      if (x.note) lines.push(`  "${x.note.trim()}"`)
    }
  }
  for (let n = 1; n <= nDays; n++) {
    const dayStops = stops.filter((s) => s.day === n && !isStay(s))
    if (!dayStops.length) continue
    const place = dayPlace(trip, n)
    lines.push('', `*Día ${n}${place ? ` · ${place}` : ''}*${trip.start ? ` (${dayDate(trip, n)})` : ''}`)
    for (const s of dayStops) {
      const T = TYPES[s.type]
      const sub = stopSubtitle(s)
      let line = `• ${T.label}: ${s.name || T.label}${sub ? ` (${sub})` : ''}`
      if (s.rating) line += ` ${stars(s.rating)}`
      lines.push(line)
      if (s.tags?.length) lines.push(`  ${s.tags.join(', ')}`)
      if (s.note) lines.push(`  "${s.note.trim()}"`)
    }
  }
  lines.push('', 'Armado con Bitácora')
  return lines.join('\n')
}
async function shareTrip(trip, stops, nDays) {
  const text = tripText(trip, stops, nDays)
  if (navigator.share) {
    try {
      await navigator.share({ title: trip.title, text })
      return
    } catch (e) {
      if (e.name === 'AbortError') return
    }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
}

function TripBody({ trip, stops, load, id }) {
  const heroUrl = useBlobUrl(trip.coverBlob)
  const [view, setView] = useState(() => sessionStorage.getItem('vista-' + id) || 'itin')
  const changeView = (v) => {
    sessionStorage.setItem('vista-' + id, v)
    setView(v)
  }
  const stays = stops.filter(isStay)
  const dayItems = stops.filter((s) => !isStay(s))
  const nDays = Math.max(datesDayCount(trip), trip.extraDays || 0, ...dayItems.map((s) => s.day), ...stays.map(stayLast))
  const days = Array.from({ length: nDays }, (_, i) => i + 1)
  const addDay = async () => {
    await db.saveTrip({ ...trip, extraDays: nDays + 1 })
    load()
  }
  const move = async (s, dir, dayStops) => {
    await db.moveStop(s, dir, dayStops)
    load()
  }
  return (
    <main>
      <div className={'hero' + (heroUrl ? ' with-photo' : '')} style={{ backgroundColor: coverColor(trip.color), backgroundImage: heroUrl ? `url(${heroUrl})` : undefined }}>
        <div className="row between">
          <button className="round" onClick={() => go('/')} aria-label="Volver al inicio"><Icon name="back" /></button>
          <span className="row gap">
            <button className="round" onClick={() => shareTrip(trip, stops, nDays)} aria-label="Compartir viaje"><Icon name="share" /></button>
            <button className="round" onClick={() => go(`/viaje/${id}/editar`)} aria-label="Editar viaje"><Icon name="edit" /></button>
          </span>
        </div>
        <div>
          <h1 className="hero-title">{trip.title}</h1>
          <p className="hero-sub">{[trip.dest, tripDates(trip)].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      <div className="page stack">
        <div className="chips">
          {trip.companions?.length > 0 && <span className="chip">Con {joinNames(trip.companions)}</span>}
          <span className="chip">{trip.visibility === 'publico' ? 'Público' : 'Privado'}</span>
        </div>
        <Segmented value={view} onChange={changeView} options={[['itin', 'Itinerario'], ['map', 'Recorrido']]} />
        {view === 'map' && <RouteIllustration stops={dayItems} types={TYPES} placeOf={(n) => dayPlace(trip, n)} onOpen={(s) => go(`/parada/${s.id}`)} />}
        {view === 'map' && stops.some((s) => s.lat != null) && (
          <RealMap stops={stops} />
        )}
        {view === 'itin' && (
          <section className="stays">
            <h2 className="day-title">Alojamientos</h2>
            {stays.map((x) => <StopRow key={x.id} stop={x} first last noReorder />)}
            <button className="btn dashed" onClick={() => go(`/viaje/${id}/parada/nueva?dia=1&tipo=aloja`)}>+ Agregar alojamiento</button>
          </section>
        )}
        {view === 'itin' && days.map((n) => {
          const dayStops = dayItems.filter((s) => s.day === n)
          const sleeps = stays.filter((x) => x.day <= n && n <= stayLast(x))
          return (
            <section key={n} className="day">
              <h2 className="day-title">
                Día {n}
                {trip.start && <span className="muted"> · {dayDate(trip, n)}</span>}
              </h2>
              <DayPlace trip={trip} n={n} onSave={async (v) => {
                await db.saveTrip({ ...trip, dayPlaces: { ...(trip.dayPlaces || {}), [n]: v } })
                load()
              }} />
              {sleeps.map((x) => (
                <button key={x.id} className="sleep-line" onClick={() => go(`/parada/${x.id}`)}>
                  <Icon name="aloja" size={16} /> Dormí en <strong>{x.name || 'el alojamiento'}</strong>
                </button>
              ))}
              {dayStops.map((s, i) => (
                <StopRow key={s.id} stop={s} first={i === 0} last={i === dayStops.length - 1} onMove={(dir) => move(s, dir, dayStops)} />
              ))}
              <button className="btn dashed" onClick={() => go(`/viaje/${id}/parada/nueva?dia=${n}`)}>+ Agregar parada</button>
            </section>
          )
        })}
        {view === 'itin' && <button className="btn ghost" onClick={addDay}>+ Agregar otro día</button>}
      </div>
    </main>
  )
}

function StopRow({ stop, first, last, onMove, noReorder }) {
  const [photo, setPhoto] = useState(null)
  useEffect(() => {
    db.listPhotos(stop.id).then((p) => setPhoto(p[0] || null))
  }, [stop.id])
  const url = useBlobUrl(photo?.blob)
  const T = TYPES[stop.type]
  const sub = stopSubtitle(stop)
  return (
    <div className="stop-row">
      <button className="stop-main" onClick={() => go(`/parada/${stop.id}`)}>
        <span className="type-ic" style={{ background: T.tint, color: T.ink }}><Icon name={stop.type} /></span>
        <span className="stop-text">
          <span className="stop-name">{stop.name || T.label}</span>
          <span className="muted small">{[isStay(stop) ? stayRange(stop) : T.label, sub].filter(Boolean).join(' · ')}</span>
          {stop.rating > 0 && <span className="stars small">{stars(stop.rating)}</span>}
        </span>
        {url && <img className="thumb" src={url} alt="" />}
      </button>
      {!noReorder && <span className="reorder">
        <button className="mini" disabled={first} onClick={() => onMove(-1)} aria-label="Subir"><Icon name="up" size={18} /></button>
        <button className="mini" disabled={last} onClick={() => onMove(1)} aria-label="Bajar"><Icon name="down" size={18} /></button>
      </span>}
    </div>
  )
}

// ---------- Crear / editar parada ----------
function StopForm({ id, tripId, day, tipo }) {
  const [s, setS] = useState(id ? null : { type: tipo === 'aloja' ? 'aloja' : 'lugar', noches: tipo === 'aloja' ? '1' : undefined, name: '', hora: '', note: '', rating: 0, tags: [], tripId, day })
  const [photos, setPhotos] = useState([]) // guardadas
  const [pending, setPending] = useState([]) // nuevas, sin guardar
  const [removed, setRemoved] = useState([])
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    if (id) {
      db.getStop(id).then(setS)
      db.listPhotos(id).then(setPhotos)
    }
  }, [id])
  if (!s) return null
  const set = (k) => (e) => setS({ ...s, [k]: e.target.value })
  const toggleTag = (g) => setS({ ...s, tags: s.tags.includes(g) ? s.tags.filter((x) => x !== g) : [...s.tags, g] })
  const pick = (e) => {
    setPending([...pending, ...[...e.target.files].map((f) => ({ key: db.newId(), file: f }))])
    e.target.value = ''
  }
  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    let order = s.order
    if (order == null) {
      const same = (await db.listStops(s.tripId)).filter((x) => x.day === s.day)
      order = same.length ? Math.max(...same.map((x) => x.order)) + 1 : 0
    }
    const saved = await db.saveStop({ ...s, id: s.id || db.newId(), order, name: s.name.trim() })
    for (const p of removed) await db.deletePhoto(p)
    for (const p of pending) await db.addPhoto(saved.id, p.file)
    if (id) back()
    else location.replace(`#/viaje/${s.tripId}`)
  }
  const remove = async () => {
    if (!confirm('¿Borrar esta parada y sus fotos?')) return
    await db.deleteStop(s.id)
    location.replace(`#/viaje/${s.tripId}`)
  }
  const T = s.type
  return (
    <main className="page">
      <TopBar title={isStay(s) ? (id ? 'Editar alojamiento' : 'Nuevo alojamiento') : id ? 'Editar parada' : `Nueva parada · Día ${s.day}`} />
      <form className="stack" onSubmit={save}>
        {!isStay(s) && <div>
          <span className="lbl">Tipo</span>
          <div className="grid3">
            {Object.entries(TYPES).filter(([k]) => k !== 'aloja').map(([k, v]) => (
              <button type="button" key={k} className={'type-btn' + (T === k ? ' on' : '')} style={T === k ? { background: v.tint, color: v.ink, borderColor: v.ink } : undefined} onClick={() => setS({ ...s, type: k })} aria-pressed={T === k}>
                <Icon name={k} />
                <span>{v.label}</span>
              </button>
            ))}
          </div>
        </div>}
        <Field label={{ lugar: '¿Qué lugar?', traslado: 'Nombre del trayecto (opcional)', aloja: '¿Dónde te quedaste?', comida: '¿Dónde comiste?' }[T]} id="name">
          <input id="name" className="in" value={s.name} onChange={set('name')} placeholder={{ lugar: 'Ej: Cerro Campanario', traslado: 'Ej: Vuelo a Bariloche', aloja: 'Ej: Cabaña en el lago', comida: 'Ej: Cervecería del centro' }[T]} />
        </Field>
        {T === 'traslado' && (
          <>
            <Field label="Medio" id="medio">
              <select id="medio" className="in" value={s.medio || ''} onChange={set('medio')}>
                <option value="">Elegí uno</option>
                {MEDIOS.map((x) => <option key={x}>{x}</option>)}
              </select>
            </Field>
            <div className="grid2">
              <Field label="Desde" id="desde"><input id="desde" className="in" value={s.desde || ''} onChange={set('desde')} /></Field>
              <Field label="Hasta" id="hasta"><input id="hasta" className="in" value={s.hasta || ''} onChange={set('hasta')} /></Field>
            </div>
            <Field label="Duración" id="dur"><input id="dur" className="in" value={s.duracion || ''} onChange={set('duracion')} placeholder="Ej: 2 h" /></Field>
          </>
        )}
        {T === 'aloja' && (
          <div className="grid3">
            <Field label="Desde el día" id="desdedia"><input id="desdedia" type="number" min="1" inputMode="numeric" className="in" value={s.day} onChange={(e) => setS({ ...s, day: Math.max(1, +e.target.value || 1) })} /></Field>
            <Field label="Tipo" id="atipo">
              <select id="atipo" className="in" value={s.alojaTipo || ''} onChange={set('alojaTipo')}>
                <option value="">Elegí uno</option>
                {ALOJAS.map((x) => <option key={x}>{x}</option>)}
              </select>
            </Field>
            <Field label="Noches" id="noches"><input id="noches" type="number" min="1" inputMode="numeric" className="in" value={s.noches || ''} onChange={set('noches')} /></Field>
          </div>
        )}
        {T === 'comida' && (
          <Field label="¿Qué pediste?" id="pedido"><input id="pedido" className="in" value={s.pedido || ''} onChange={set('pedido')} /></Field>
        )}
        <LocationField stop={s} onChange={(loc) => setS({ ...s, ...loc })} />
        {!isStay(s) && <Field label="Hora (opcional)" id="hora"><input id="hora" type="time" className="in" value={s.hora || ''} onChange={set('hora')} /></Field>}
        <div>
          <span className="lbl">Fotos</span>
          <div className="photo-grid">
            {photos.filter((p) => !removed.includes(p.id)).map((p) => <PhotoThumb key={p.id} blob={p.blob} onRemove={() => setRemoved([...removed, p.id])} />)}
            {pending.map((p) => <PhotoThumb key={p.key} blob={p.file} onRemove={() => setPending(pending.filter((x) => x.key !== p.key))} />)}
            <label className="add-photo">
              <Icon name="camera" />
              <span>Agregar</span>
              <input type="file" accept="image/*" multiple onChange={pick} className="sr" />
            </label>
          </div>
        </div>
        <div>
          <span className="lbl" id="rating-lbl">Tu recomendación</span>
          <div className="row" role="radiogroup" aria-labelledby="rating-lbl">
            {[1, 2, 3, 4, 5].map((n) => (
              <button type="button" key={n} role="radio" aria-checked={s.rating === n} aria-label={`${n} de 5`} className="star-btn" onClick={() => setS({ ...s, rating: s.rating === n ? 0 : n })}>
                {n <= s.rating ? '★' : '☆'}
              </button>
            ))}
          </div>
        </div>
        <Field label="Contá qué te pareció" id="note">
          <textarea id="note" className="in area" value={s.note} onChange={set('note')} placeholder="Consejos, qué harías distinto, si vale la pena… Si querés, mencioná precios acá." />
        </Field>
        <div className="chips">
          {TAGS.map((g) => (
            <button type="button" key={g} className={'chip' + (s.tags.includes(g) ? ' on' : '')} onClick={() => toggleTag(g)} aria-pressed={s.tags.includes(g)}>{g}</button>
          ))}
        </div>
        <button className="btn primary big" type="submit" disabled={saving}>{saving ? 'Guardando…' : isStay(s) ? 'Guardar alojamiento' : 'Guardar parada'}</button>
        {id && <button type="button" className="btn danger" onClick={remove}>{isStay(s) ? 'Borrar alojamiento' : 'Borrar parada'}</button>}
      </form>
    </main>
  )
}

// Ubicación de una parada: buscarla por nombre (OpenStreetMap) o usar la ubicación actual del celular.
function LocationField({ stop, onChange }) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState(null)
  const [msg, setMsg] = useState('')
  const [dest, setDest] = useState('')
  useEffect(() => {
    if (stop.tripId) db.getTrip(stop.tripId).then((t) => setDest(dayPlace(t, stop.day) || t?.dest || ''))
  }, [stop.tripId, stop.day])
  const search = async () => {
    const query = (q || [stop.name, dest].filter(Boolean).join(', ')).trim()
    if (!query) return setMsg('Escribí el nombre del lugar para buscarlo.')
    if (!navigator.onLine) return setMsg('Sin conexión no se puede buscar. Probá "Estoy acá" o cargala después.')
    setMsg('Buscando…')
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=es&q=${encodeURIComponent(query)}`)
      const data = await r.json()
      setResults(data)
      setMsg(data.length ? '' : 'No encontré ese lugar. Probá con otro nombre o agregando la ciudad.')
    } catch {
      setMsg('No se pudo buscar. Revisá la conexión.')
    }
  }
  const here = () => {
    if (!navigator.geolocation) return setMsg('Este celular no permite ubicar.')
    setMsg('Ubicando…')
    navigator.geolocation.getCurrentPosition(
      (p) => {
        onChange({ lat: p.coords.latitude, lng: p.coords.longitude, placeLabel: 'Ubicación marcada en el lugar' })
        setMsg('')
        setResults(null)
      },
      () => setMsg('No pude ubicarte. Revisá que Safari tenga permiso de ubicación.'),
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }
  const pick = (r) => {
    onChange({ lat: +r.lat, lng: +r.lon, placeLabel: r.display_name })
    setResults(null)
    setQ('')
  }
  const has = stop.lat != null && stop.lng != null
  return (
    <div>
      <span className="lbl">Ubicación en el mapa</span>
      <div className="loc-box">
        {has && <p className="small">{stop.placeLabel || 'Ubicación guardada'}</p>}
        <div className="row gap">
          <label htmlFor="locq" className="sr">Buscar lugar</label>
          <input id="locq" className="in" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), search())} placeholder={stop.name ? `Buscar "${[stop.name, dest].filter(Boolean).join(', ')}"` : 'Nombre del lugar'} />
          <button type="button" className="btn dark" onClick={search}>Buscar</button>
        </div>
        <div className="loc-actions">
          <button type="button" className="btn small" onClick={here}><Icon name="lugar" size={18} /> Estoy acá</button>
          {has && <button type="button" className="btn small danger" onClick={() => onChange({ lat: null, lng: null, placeLabel: '' })}>Quitar ubicación</button>}
        </div>
        {msg && <p className="note" role="status">{msg}</p>}
        {results?.length > 0 && (
          <ul className="loc-results">
            {results.map((r) => (
              <li key={r.place_id}><button type="button" onClick={() => pick(r)}>{r.display_name}</button></li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function CoverPicker({ blob, onChange }) {
  const url = useBlobUrl(blob)
  const [busy, setBusy] = useState(false)
  const pick = async (e) => {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    setBusy(true)
    onChange(await db.shrink(f, 2000))
    setBusy(false)
  }
  return (
    <div className="cover-pick">
      {url && <img src={url} alt="Foto de portada elegida" />}
      <div className="cover-pick-actions">
        <label className="btn small">
          <Icon name="camera" size={18} /> {busy ? 'Cargando…' : url ? 'Cambiar foto' : 'Elegir de la galería'}
          <input type="file" accept="image/*" onChange={pick} className="sr" />
        </label>
        {url && <button type="button" className="btn small danger" onClick={() => onChange(null)}>Quitar</button>}
      </div>
    </div>
  )
}

function PhotoThumb({ blob, onRemove }) {
  const url = useBlobUrl(blob)
  return (
    <div className="photo">
      {url && <img src={url} alt="" />}
      <button type="button" className="photo-x" onClick={onRemove} aria-label="Quitar foto"><Icon name="x" size={16} /></button>
    </div>
  )
}

// ---------- Ver parada ----------
function StopView({ id }) {
  const [s, setS] = useState(null)
  const [trip, setTrip] = useState(null)
  const [photos, setPhotos] = useState([])
  const [big, setBig] = useState(null)
  useEffect(() => {
    db.getStop(id).then(async (x) => {
      setS(x || false)
      if (x) setTrip(await db.getTrip(x.tripId))
    })
    db.listPhotos(id).then(setPhotos)
  }, [id])
  if (s === false) return <NotFound />
  if (!s || !trip) return null
  const T = TYPES[s.type]
  const q = encodeURIComponent([s.name, trip.dest].filter(Boolean).join(', '))
  return (
    <main className="page stack">
      <div className="row between">
        <button className="link-back" onClick={() => go(`/viaje/${trip.id}`)}><Icon name="back" /> {trip.title}</button>
        <button className="round light" onClick={() => go(`/parada/${id}/editar`)} aria-label={isStay(s) ? 'Editar alojamiento' : 'Editar parada'}><Icon name="edit" /></button>
      </div>
      <span className="chip self-start" style={{ background: T.tint, color: T.ink }}>{T.label} · {isStay(s) ? stayRange(s) : `Día ${s.day}`}</span>
      <div>
        <h1 className="title">{s.name || T.label}</h1>
        {stopSubtitle(s) && <p className="muted">{stopSubtitle(s)}</p>}
      </div>
      {photos.length > 0 && (
        <div className="gallery">
          {photos.map((p) => <GalleryImg key={p.id} blob={p.blob} onOpen={setBig} />)}
        </div>
      )}
      {(s.rating > 0 || s.note || s.tags.length > 0) && (
        <div className="card pad stack-s">
          <div className="row between">
            <strong>Recomendación</strong>
            {s.rating > 0 && <span className="stars">{stars(s.rating)}</span>}
          </div>
          {s.note && <p className="body">{s.note}</p>}
          {s.tags.length > 0 && <div className="chips">{s.tags.map((g) => <span key={g} className="chip tag">{g}</span>)}</div>}
        </div>
      )}
      {(s.lat != null || (s.name && s.type !== 'traslado')) && (
        <a className="btn primary" href={s.lat != null ? `https://maps.apple.com/?ll=${s.lat},${s.lng}&q=${encodeURIComponent(s.name || T.label)}` : `https://maps.apple.com/?q=${q}`} target="_blank" rel="noreferrer">Abrir en Mapas</a>
      )}
      {big && (
        <button className="lightbox" onClick={() => setBig(null)} aria-label="Cerrar foto">
          <img src={big} alt="" />
        </button>
      )}
    </main>
  )
}
function GalleryImg({ blob, onOpen }) {
  const url = useBlobUrl(blob)
  return (
    <button className="g-item" onClick={() => onOpen(url)} aria-label="Ver foto grande">
      {url && <img src={url} alt="" />}
    </button>
  )
}

// ---------- Piezas comunes ----------
function TopBar({ title }) {
  return (
    <header className="topbar">
      <button className="round light" onClick={back} aria-label="Volver"><Icon name="back" /></button>
      <h1 className="title small">{title}</h1>
    </header>
  )
}
function Field({ label, id, children }) {
  return (
    <div>
      <label className="lbl" htmlFor={id}>{label}</label>
      {children}
    </div>
  )
}
function Segmented({ value, onChange, options }) {
  return (
    <div className="seg" role="group">
      {options.map(([v, l]) => (
        <button type="button" key={v} className={value === v ? 'on' : ''} onClick={() => onChange(v)} aria-pressed={value === v}>{l}</button>
      ))}
    </div>
  )
}
function NotFound() {
  return (
    <main className="page stack">
      <p>No encontramos eso. Puede que se haya borrado.</p>
      <button className="btn primary" onClick={() => go('/')}>Ir al inicio</button>
    </main>
  )
}
