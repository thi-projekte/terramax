// Gespeicherte Kartenansichten (#188) im terramax-service: GET/POST /map-views, GET/PUT/DELETE /map-views/{id}.
// Das Frontend legt nur private Ansichten an und setzt recommended nie. Teilen (visibility DEALER) und Empfehlen
// kann das Backend, beides wird hier bewusst nicht angeboten.

import { terramaxFetch, TerramaxApiError } from './terramaxApi'

/** Grenzen aus MapViewInput.java */
export const MAP_VIEW_NAME_MAX = 120
export const MAP_VIEW_DESCRIPTION_MAX = 500

export type MapViewVisibility = 'PRIVATE' | 'DEALER'

/** MapViewDto; config ist das JSON-Objekt des Frontends, geprüft wird es erst beim Laden (ansichtConfig.ts) */
export type MapView = {
  id: number
  name: string
  description: string | null
  visibility: MapViewVisibility
  recommended: boolean
  /** true: eigene Ansicht, nur die darf man ändern */
  own: boolean
  ownerName: string | null
  config: unknown
  createdAt: string
  updatedAt: string
}

export type NewMapView = Readonly<{
  name: string
  description?: string | null
  config: object
}>

/** Teil-Update: nicht angegebene Felder bleiben, wie sie sind. Leere Beschreibung löscht sie. */
export type MapViewUpdate = Readonly<{
  name?: string
  description?: string
  config?: object
}>

export const NAME_TAKEN_MESSAGE = 'Diesen Namen hast du schon vergeben'

/** 409 vom Backend: Der Nutzer hat schon eine Ansicht mit diesem Namen (ohne Groß- und Kleinschreibung). */
export class MapViewNameTakenError extends Error {
  constructor() {
    super(NAME_TAKEN_MESSAGE)
    this.name = 'MapViewNameTakenError'
  }
}

/** Macht aus einer 409 einen verständlichen Fehler, alles andere geht unverändert weiter. */
async function withNameCheck<T>(request: Promise<T>): Promise<T> {
  try {
    return await request
  } catch (error) {
    if (error instanceof TerramaxApiError && error.status === 409) throw new MapViewNameTakenError()
    throw error
  }
}

function sendJson<T>(method: 'POST' | 'PUT', path: string, body: unknown): Promise<T> {
  return terramaxFetch<T>(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/** Alle sichtbaren Ansichten (eigene und mit dem Händler geteilte); die Liste im Menü filtert auf own. */
export const getMapViews = () => terramaxFetch<MapView[]>('/map-views')

/** Legt eine private Ansicht an; recommended wird nie gesetzt. */
export const createMapView = (view: NewMapView) =>
  withNameCheck(
    sendJson<MapView>('POST', '/map-views', {
      name: view.name,
      description: view.description ?? null,
      visibility: 'PRIVATE',
      config: view.config,
    }),
  )

export const updateMapView = (id: number, update: MapViewUpdate) =>
  withNameCheck(sendJson<MapView>('PUT', `/map-views/${id}`, update))

export const deleteMapView = (id: number) => terramaxFetch<void>(`/map-views/${id}`, { method: 'DELETE' })
