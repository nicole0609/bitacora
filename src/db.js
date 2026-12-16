// Todo se guarda en el celular (IndexedDB), así la app funciona sin señal.
// En la etapa 2 esto se sincroniza con el servidor.
import { openDB } from 'idb'

const dbPromise = openDB('bitacora', 1, {
  upgrade(db) {
    db.createObjectStore('trips', { keyPath: 'id' })
    const stops = db.createObjectStore('stops', { keyPath: 'id' })
    stops.createIndex('tripId', 'tripId')
    const photos = db.createObjectStore('photos', { keyPath: 'id' })
    photos.createIndex('stopId', 'stopId')
  },
})

export const newId = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2))

// Pide al navegador que no borre los datos si falta espacio.
export async function askPersistentStorage() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist()
  } catch {
    /* no todos los navegadores lo permiten */
  }
}

// ---------- Viajes ----------
export async function listTrips() {
  const trips = await (await dbPromise).getAll('trips')
  return trips.sort((a, b) => (b.start || b.createdAt).localeCompare(a.start || a.createdAt))
}
export const getTrip = async (id) => (await dbPromise).get('trips', id)
export async function saveTrip(trip) {
  const t = { createdAt: new Date().toISOString(), ...trip, updatedAt: new Date().toISOString() }
  await (await dbPromise).put('trips', t)
  return t
}
export async function deleteTrip(id) {
  const db = await dbPromise
  const stops = await db.getAllFromIndex('stops', 'tripId', id)
  for (const s of stops) await deleteStop(s.id)
  await db.delete('trips', id)
}

// ---------- Paradas ----------
export async function listStops(tripId) {
  const stops = await (await dbPromise).getAllFromIndex('stops', 'tripId', tripId)
  return stops.sort((a, b) => a.day - b.day || a.order - b.order)
}
export const getStop = async (id) => (await dbPromise).get('stops', id)
export async function saveStop(stop) {
  const s = { createdAt: new Date().toISOString(), ...stop, updatedAt: new Date().toISOString() }
  await (await dbPromise).put('stops', s)
  return s
}
export async function deleteStop(id) {
  const db = await dbPromise
  const photos = await db.getAllFromIndex('photos', 'stopId', id)
  for (const p of photos) await db.delete('photos', p.id)
  await db.delete('stops', id)
}
export async function moveStop(stop, dir, dayStops) {
  const i = dayStops.findIndex((s) => s.id === stop.id)
  const other = dayStops[i + dir]
  if (!other) return
  const db = await dbPromise
  await db.put('stops', { ...stop, order: other.order })
  await db.put('stops', { ...other, order: stop.order })
}

// ---------- Fotos ----------
export async function listPhotos(stopId) {
  const photos = await (await dbPromise).getAllFromIndex('photos', 'stopId', stopId)
  return photos.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}
export async function firstPhoto(stopIds) {
  const db = await dbPromise
  for (const id of stopIds) {
    const p = await db.getAllFromIndex('photos', 'stopId', id)
    if (p.length) return p[0]
  }
  return null
}
export const deletePhoto = async (id) => (await dbPromise).delete('photos', id)

// Achica la foto (máximo 1600 px) para que no ocupe tanto lugar en el celular.
export async function addPhoto(stopId, file) {
  const blob = await shrink(file)
  const p = { id: newId(), stopId, blob, createdAt: new Date().toISOString() }
  await (await dbPromise).put('photos', p)
  return p
}
export async function shrink(file, max = 1600) {
  try {
    const bmp = await createImageBitmap(file)
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bmp.width * k)
    canvas.height = Math.round(bmp.height * k)
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height)
    return await new Promise((res) => canvas.toBlob((b) => res(b || file), 'image/jpeg', 0.82))
  } catch {
    return file
  }
}
