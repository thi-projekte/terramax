import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeMap } from '../test/fakeMap'
import { toConfig } from './ansichtConfig'
import { OESTERREICH, type Kamera } from './kamera'
import Kartenmenue from './Kartenmenue'
import { defaultLayers, defaultState, setLayer } from './menuState'
import { STORAGE_KEY } from './menuStorage'

// Gespeicherte Kartenansichten (#188) gegen ein nachgebautes /map-views: nur fetch ist gemockt.

vi.mock('../keycloak', () => ({
  default: { token: 'token', updateToken: async () => true, login: vi.fn() },
}))

const NORD: Kamera = { center: [14.3, 48.2], zoom: 8.5, bearing: 0, pitch: 0 }

type View = {
  id: number
  name: string
  description: string | null
  visibility: 'PRIVATE' | 'DEALER'
  recommended: boolean
  own: boolean
  ownerName: string
  config: unknown
  createdAt: string
  updatedAt: string
}

type Call = { method: string; path: string; body: Record<string, unknown> | undefined }

/** Kleines /map-views: Namen je Besitzer ohne Groß-/Kleinschreibung eindeutig, sonst 409 */
class FakeBackend {
  views: View[] = []
  calls: Call[] = []
  offline = false
  private next = 1

  add(name: string, config: unknown, extra: Partial<View> = {}): View {
    const view: View = {
      id: this.next++,
      name,
      description: null,
      visibility: 'PRIVATE',
      recommended: false,
      own: true,
      ownerName: 'Dana Dealer',
      config,
      createdAt: '2026-12-16T10:00:00+01:00',
      updatedAt: '2026-12-16T10:00:00+01:00',
      ...extra,
    }
    this.views.push(view)
    return view
  }

  private taken(name: string, exceptId?: number) {
    return this.views.some((v) => v.own && v.id !== exceptId && v.name.toLowerCase() === name.toLowerCase())
  }

  fetch = async (url: string, init: RequestInit = {}): Promise<Response> => {
    const method = init.method ?? 'GET'
    const path = new URL(url).pathname
    const body = init.body ? JSON.parse(String(init.body)) : undefined
    this.calls.push({ method, path, body })
    if (this.offline) throw new TypeError('Failed to fetch')
    const json = (status: number, data?: unknown) =>
      new Response(data === undefined ? null : JSON.stringify(data), { status })
    const id = Number(path.split('/')[2])
    const view = this.views.find((v) => v.id === id)
    if (method === 'GET') return json(200, this.views)
    if (method === 'POST') {
      if (this.taken(body.name)) return json(409, { error: 'doppelt' })
      return json(201, this.add(body.name, body.config, { description: body.description }))
    }
    if (!view) return json(404, { error: 'unbekannt' })
    if (method === 'PUT') {
      if (body.name !== undefined && this.taken(body.name, id)) return json(409, { error: 'doppelt' })
      Object.assign(view, Object.fromEntries(Object.entries(body).filter(([, v]) => v !== undefined)))
      return json(200, view)
    }
    this.views = this.views.filter((v) => v.id !== id)
    return new Response(null, { status: 204 })
  }

  count(method: string) {
    return this.calls.filter((c) => c.method === method).length
  }
}

let backend: FakeBackend

beforeEach(() => {
  backend = new FakeBackend()
  vi.stubGlobal('fetch', vi.fn(backend.fetch))
})

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

function stored() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
}

function setup(eigeneAnsichten = true) {
  const map = fakeMap(['territories-fill', 'leads-circles'])
  const kamera = { get: vi.fn(() => OESTERREICH), fly: vi.fn() }
  const onResetAnalysis = vi.fn()
  render(
    <Kartenmenue
      map={map.map}
      eigeneAnsichten={eigeneAnsichten}
      kamera={kamera}
      onResetAnalysis={onResetAnalysis}
      analyse={() => <p>Analyse</p>}
      empfehlungen={<p>Top 10</p>}
    />
  )
  return { map, kamera, onResetAnalysis, user: userEvent.setup() }
}

const ebenenTab = () =>
  within(screen.getByRole('navigation', { name: 'Kartenmenü' })).getByRole('button', { name: /^Ebenen/ })
const panel = () => screen.getByRole('region', { name: 'Ebenen' })
const liste = () => screen.findByRole('list', { name: 'Meine Ansichten' })
const eintrag = async (name: string) => within(await liste()).findByRole('button', { name: new RegExp(`^${name}`) })

async function oeffnen(user: ReturnType<typeof userEvent.setup>) {
  await user.click(ebenenTab())
}

describe('Rollen', () => {
  it('Sales Professional: nur die Vorlagen, kein Request an /map-views', async () => {
    const { user } = setup(false)
    await oeffnen(user)
    expect(within(panel()).getByRole('group', { name: 'Vordefinierte Ansichten' })).toBeTruthy()
    expect(within(panel()).getByText('Vorlagen')).toBeTruthy()
    expect(within(panel()).queryByText('Meine Ansichten')).toBeNull()
    expect(within(panel()).queryByRole('button', { name: /Aktuelle Ansicht speichern/ })).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('Dealer Principal: „Meine Ansichten“ mit nur den eigenen Einträgen und Speichern', async () => {
    backend.add('Nord', toConfig(defaultState(), NORD))
    backend.add('Vom Kollegen', toConfig(defaultState(), null), { own: false, visibility: 'DEALER' })
    const { user } = setup()
    expect(fetch).not.toHaveBeenCalled()
    await oeffnen(user)
    expect(await eintrag('Nord')).toBeTruthy()
    expect(within(panel()).queryByText('Vom Kollegen')).toBeNull()
    expect(within(panel()).getByRole('button', { name: '+ Aktuelle Ansicht speichern' })).toBeTruthy()
  })
})

describe('Liste laden', () => {
  it('lädt beim Öffnen des Bereichs, nicht dauernd', async () => {
    const { user } = setup()
    await oeffnen(user)
    expect(await screen.findByText('Noch keine eigenen Ansichten.')).toBeTruthy()
    expect(backend.count('GET')).toBe(1)
    await user.click(screen.getByRole('button', { name: 'Ebenen schließen' }))
    await oeffnen(user)
    await waitFor(() => expect(backend.count('GET')).toBe(2))
  })

  it('Backend nicht erreichbar: Hinweis mit erneut versuchen, die Vorlagen gehen weiter', async () => {
    backend.offline = true
    const { user } = setup()
    await oeffnen(user)
    expect((await screen.findByRole('alert')).textContent).toContain('Meine Ansichten konnten nicht geladen werden.')

    await user.click(screen.getByRole('button', { name: 'Wo sind Marktlücken?' }))
    expect(stored().layers.whiteSpots).toBe(true)

    backend.offline = false
    backend.add('Nord', toConfig(defaultState(), NORD))
    await user.click(screen.getByRole('button', { name: 'Erneut versuchen' }))
    expect(await eintrag('Nord')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('der Block klappt zu und merkt sich das', async () => {
    const { user } = setup()
    await oeffnen(user)
    await user.click(within(panel()).getByRole('button', { name: 'Ansichten' }))
    expect(within(panel()).queryByRole('group', { name: 'Vordefinierte Ansichten' })).toBeNull()
    expect(stored().viewsExpanded).toBe(false)
  })
})

describe('Speichern', () => {
  it('speichert den aktuellen Stand privat mit Name und Beschreibung und markiert ihn', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(setLayer(defaultState(), 'leads', false)))
    const { user } = setup()
    await oeffnen(user)
    await screen.findByText('Noch keine eigenen Ansichten.')
    await user.click(screen.getByRole('button', { name: '+ Aktuelle Ansicht speichern' }))
    const dialog = screen.getByRole('dialog', { name: 'Aktuelle Ansicht speichern' })
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), '  Nord  ')
    await user.type(within(dialog).getByRole('textbox', { name: /Beschreibung/ }), 'Gebiet Nord')
    await user.click(within(dialog).getByRole('button', { name: 'Speichern' }))

    const post = backend.calls.find((c) => c.method === 'POST')
    expect(post?.body).toEqual({
      name: 'Nord',
      description: 'Gebiet Nord',
      visibility: 'PRIVATE',
      config: { version: 1, layers: { ...defaultLayers(), leads: false }, analysis: null, kamera: OESTERREICH },
    })
    const nord = await eintrag('Nord')
    expect(nord.getAttribute('aria-pressed')).toBe('true')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('ohne Namen lässt sich nicht speichern, Abbrechen schließt', async () => {
    const { user } = setup()
    await oeffnen(user)
    await user.click(screen.getByRole('button', { name: '+ Aktuelle Ansicht speichern' }))
    const dialog = screen.getByRole('dialog', { name: 'Aktuelle Ansicht speichern' })
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), '   ')
    expect((within(dialog).getByRole('button', { name: 'Speichern' }) as HTMLButtonElement).disabled).toBe(true)
    await user.click(within(dialog).getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(backend.count('POST')).toBe(0)
  })

  it('409: derselbe Name in anderer Schreibweise ergibt einen verständlichen Hinweis', async () => {
    backend.add('Nord', toConfig(defaultState(), NORD))
    const { user } = setup()
    await oeffnen(user)
    await eintrag('Nord')
    await user.click(screen.getByRole('button', { name: '+ Aktuelle Ansicht speichern' }))
    const dialog = screen.getByRole('dialog', { name: 'Aktuelle Ansicht speichern' })
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'nord')
    await user.click(within(dialog).getByRole('button', { name: 'Speichern' }))
    expect((await within(dialog).findByRole('alert')).textContent).toBe('Diesen Namen hast du schon vergeben')
    // anderer Name nötig, kein „Erneut versuchen“
    expect(within(dialog).getByRole('button', { name: 'Speichern' })).toBeTruthy()
  })

  it('Netzwerkfehler: Hinweis und erneut versuchen', async () => {
    const { user } = setup()
    await oeffnen(user)
    await screen.findByText('Noch keine eigenen Ansichten.')
    await user.click(screen.getByRole('button', { name: '+ Aktuelle Ansicht speichern' }))
    const dialog = screen.getByRole('dialog', { name: 'Aktuelle Ansicht speichern' })
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Nord')
    backend.offline = true
    await user.click(within(dialog).getByRole('button', { name: 'Speichern' }))
    expect((await within(dialog).findByRole('alert')).textContent).toBe('Keine Verbindung zum Server.')

    backend.offline = false
    await user.click(within(dialog).getByRole('button', { name: 'Erneut versuchen' }))
    expect(await eintrag('Nord')).toBeTruthy()
  })
})

describe('Laden', () => {
  it('setzt Ebenen und Analyse, fliegt zur Kamera und lässt sich rückgängig machen', async () => {
    const wein = { metric: 'cropType', crop: 'Wein', series: null }
    const layers = { ...defaultLayers(), leads: false, whiteSpots: true }
    backend.add('Nord', { version: 1, layers, analysis: wein, kamera: NORD })
    const { user, map, kamera, onResetAnalysis } = setup()
    await oeffnen(user)
    await user.click(await eintrag('Nord'))

    expect(stored().layers).toEqual(layers)
    expect(stored().analysis).toEqual(wein)
    expect(map.visibility('leads-circles')).toBe('none')
    expect(kamera.fly).toHaveBeenCalledWith(NORD)
    expect(onResetAnalysis).toHaveBeenCalledTimes(1)
    expect((await eintrag('Nord')).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('status').textContent).toContain('Ansicht „Nord“ geladen')

    await user.click(screen.getByRole('button', { name: 'Rückgängig' }))
    expect(stored().layers).toEqual(defaultLayers())
    expect(stored().analysis).toBeNull()
    expect(kamera.fly).toHaveBeenLastCalledWith(OESTERREICH)
    expect((await eintrag('Nord')).getAttribute('aria-pressed')).toBe('false')
  })

  it('ohne gespeicherte Kamera bleibt die Karte stehen', async () => {
    backend.add('Ohne Kamera', { version: 1, layers: { leads: false }, analysis: null, kamera: null })
    const { user, kamera, onResetAnalysis } = setup()
    await oeffnen(user)
    await user.click(await eintrag('Ohne Kamera'))
    expect(stored().layers.leads).toBe(false)
    expect(kamera.fly).not.toHaveBeenCalled()
    expect(onResetAnalysis).not.toHaveBeenCalled()
  })

  it('kaputte config: Hinweis statt Absturz, der Zustand bleibt', async () => {
    backend.add('Kaputt', { version: 99 })
    const { user, kamera } = setup()
    await oeffnen(user)
    await user.click(await eintrag('Kaputt'))
    expect((await screen.findByRole('alert')).textContent).toContain('lässt sich nicht laden')
    expect(stored().layers).toEqual(defaultLayers())
    expect(kamera.fly).not.toHaveBeenCalled()
  })
})

describe('⋯-Menü', () => {
  async function menue(user: ReturnType<typeof userEvent.setup>, name: string) {
    await eintrag(name)
    await user.click(screen.getByRole('button', { name: `Aktionen für ${name}` }))
    return screen.getByRole('menu', { name: `Aktionen für ${name}` })
  }

  it('umbenennen, auch nur in anderer Schreibweise', async () => {
    backend.add('Nord', toConfig(defaultState(), NORD), { description: 'alt' })
    const { user } = setup()
    await oeffnen(user)
    await user.click(within(await menue(user, 'Nord')).getByRole('menuitem', { name: 'Umbenennen' }))
    const dialog = screen.getByRole('dialog', { name: '„Nord“ umbenennen' })
    const name = within(dialog).getByRole('textbox', { name: 'Name' })
    expect((name as HTMLInputElement).value).toBe('Nord')
    await user.clear(name)
    await user.type(name, 'NORD')
    await user.click(within(dialog).getByRole('button', { name: 'Umbenennen' }))

    expect(backend.calls.find((c) => c.method === 'PUT')?.body).toEqual({ name: 'NORD', description: 'alt' })
    expect(await eintrag('NORD')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('umbenennen auf den Namen einer anderen eigenen Ansicht ergibt 409', async () => {
    backend.add('Nord', toConfig(defaultState(), NORD))
    backend.add('Süd', toConfig(defaultState(), NORD))
    const { user } = setup()
    await oeffnen(user)
    await user.click(within(await menue(user, 'Süd')).getByRole('menuitem', { name: 'Umbenennen' }))
    const dialog = screen.getByRole('dialog', { name: '„Süd“ umbenennen' })
    await user.clear(within(dialog).getByRole('textbox', { name: 'Name' }))
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'nord')
    await user.click(within(dialog).getByRole('button', { name: 'Umbenennen' }))
    expect((await within(dialog).findByRole('alert')).textContent).toBe('Diesen Namen hast du schon vergeben')
  })

  it('aktuellen Kartenstand übernehmen', async () => {
    backend.add('Nord', toConfig(defaultState(), NORD))
    localStorage.setItem(STORAGE_KEY, JSON.stringify(setLayer(defaultState(), 'territories', false)))
    const { user } = setup()
    await oeffnen(user)
    expect((await eintrag('Nord')).getAttribute('aria-pressed')).toBe('false')
    await user.click(
      within(await menue(user, 'Nord')).getByRole('menuitem', { name: 'Aktuellen Kartenstand übernehmen' })
    )
    expect(backend.calls.find((c) => c.method === 'PUT')?.body).toEqual({
      config: { version: 1, layers: { ...defaultLayers(), territories: false }, analysis: null, kamera: OESTERREICH },
    })
    await waitFor(async () => expect((await eintrag('Nord')).getAttribute('aria-pressed')).toBe('true'))
  })

  it('übernehmen ohne Verbindung: Hinweis in der Zeile und erneut versuchen', async () => {
    backend.add('Nord', toConfig(defaultState(), NORD))
    const { user } = setup()
    await oeffnen(user)
    const menu = await menue(user, 'Nord')
    backend.offline = true
    await user.click(within(menu).getByRole('menuitem', { name: 'Aktuellen Kartenstand übernehmen' }))
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('Keine Verbindung zum Server.')

    backend.offline = false
    await user.click(within(alert).getByRole('button', { name: 'Erneut versuchen' }))
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    expect(backend.calls.filter((c) => c.method === 'PUT')).toHaveLength(2)
  })

  it('löschen fragt nach; Abbrechen lässt die Ansicht stehen', async () => {
    backend.add('Nord', toConfig(defaultState(), NORD))
    const { user } = setup()
    await oeffnen(user)
    await user.click(within(await menue(user, 'Nord')).getByRole('menuitem', { name: 'Löschen' }))
    const frage = screen.getByRole('alertdialog', { name: '„Nord“ löschen?' })
    await user.click(within(frage).getByRole('button', { name: 'Abbrechen' }))
    expect(backend.count('DELETE')).toBe(0)

    await user.click(within(await menue(user, 'Nord')).getByRole('menuitem', { name: 'Löschen' }))
    await user.click(
      within(screen.getByRole('alertdialog', { name: '„Nord“ löschen?' })).getByRole('button', { name: 'Löschen' })
    )
    expect(backend.count('DELETE')).toBe(1)
    expect(await screen.findByText('Noch keine eigenen Ansichten.')).toBeTruthy()
  })

  it('das Menü schließt beim zweiten Klick auf ⋯', async () => {
    backend.add('Nord', toConfig(defaultState(), NORD))
    const { user } = setup()
    await oeffnen(user)
    await menue(user, 'Nord')
    await user.click(screen.getByRole('button', { name: 'Aktionen für Nord' }))
    expect(screen.queryByRole('menu')).toBeNull()
  })
})
