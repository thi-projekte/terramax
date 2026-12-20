import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createMapView,
  deleteMapView,
  getMapViews,
  MapViewNameTakenError,
  NAME_TAKEN_MESSAGE,
  updateMapView,
} from './mapViewApi'
import { TerramaxApiError } from './terramaxApi'

vi.mock('../keycloak', () => ({
  default: { token: 'token', updateToken: async () => true, login: vi.fn() },
}))

const fetchMock = vi.fn()

function antwort(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** Methode, Pfad und Body des n-ten Aufrufs */
function aufruf(n = 0) {
  const [url, init] = fetchMock.mock.calls[n] as [string, RequestInit]
  return {
    method: init.method ?? 'GET',
    path: new URL(url).pathname,
    body: init.body ? JSON.parse(String(init.body)) : undefined,
    headers: init.headers as Record<string, string>,
  }
}

const ansicht = {
  id: 7,
  name: 'Nord',
  description: null,
  visibility: 'PRIVATE',
  recommended: false,
  own: true,
  ownerName: 'Dana Dealer',
  config: { version: 1 },
  createdAt: '2026-12-14T10:15:00+01:00',
  updatedAt: '2026-12-14T10:15:00+01:00',
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

describe('mapViewApi', () => {
  it('getMapViews liest die Liste mit Token', async () => {
    fetchMock.mockResolvedValue(antwort(200, [ansicht]))
    await expect(getMapViews()).resolves.toEqual([ansicht])
    expect(aufruf()).toMatchObject({ method: 'GET', path: '/map-views' })
    expect(aufruf().headers.Authorization).toBe('Bearer token')
  })

  it('createMapView legt immer privat an und setzt recommended nie', async () => {
    fetchMock.mockResolvedValue(antwort(201, ansicht))
    await createMapView({ name: 'Nord', config: { version: 1 } })
    expect(aufruf()).toMatchObject({
      method: 'POST',
      path: '/map-views',
      body: { name: 'Nord', description: null, visibility: 'PRIVATE', config: { version: 1 } },
    })
    expect(aufruf().body).not.toHaveProperty('recommended')
    expect(aufruf().headers['Content-Type']).toBe('application/json')
  })

  it('updateMapView schickt nur die geänderten Felder', async () => {
    fetchMock.mockResolvedValue(antwort(200, { ...ansicht, name: 'Süd' }))
    await updateMapView(7, { name: 'Süd' })
    expect(aufruf()).toMatchObject({ method: 'PUT', path: '/map-views/7', body: { name: 'Süd' } })
  })

  it('deleteMapView kommt mit 204 ohne Body zurecht', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
    await expect(deleteMapView(7)).resolves.toBeUndefined()
    expect(aufruf()).toMatchObject({ method: 'DELETE', path: '/map-views/7' })
  })

  it('409 beim Anlegen und Umbenennen wird zu einem verständlichen Fehler', async () => {
    fetchMock.mockImplementation(async () => antwort(409, { error: 'Es gibt schon eine Ansicht mit dem Namen „nord“' }))
    await expect(createMapView({ name: 'nord', config: {} })).rejects.toBeInstanceOf(MapViewNameTakenError)
    await expect(updateMapView(7, { name: 'NORD' })).rejects.toThrow(NAME_TAKEN_MESSAGE)
  })

  it('andere Fehler behalten ihren Status', async () => {
    fetchMock.mockResolvedValue(antwort(500))
    const error = await createMapView({ name: 'x', config: {} }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(TerramaxApiError)
    expect((error as TerramaxApiError).status).toBe(500)
  })

  it('ein Netzwerkfehler geht unverändert weiter', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(updateMapView(7, { name: 'x' })).rejects.toThrow('Failed to fetch')
    await expect(getMapViews()).rejects.toThrow('Failed to fetch')
  })
})
