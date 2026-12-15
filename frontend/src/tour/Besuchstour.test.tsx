import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import Besuchstour from './Besuchstour'

// Spielt die Besuchstour gegen eine nachgebaute Engine durch: nur die REST-Aufrufe, die die Oberfläche braucht.

vi.mock('../keycloak', () => ({
  default: { token: 'token', tokenParsed: { preferred_username: 'sales' }, updateToken: async () => true, login: vi.fn() },
}))

type Aufruf = { method: string; path: string; body: unknown }

/** Kleine Engine: hält die Reihenfolge, den aktuellen Kunden und die offene Aufgabe einer Tour */
class FakeEngine {
  kunden = ['1', '2', '3']
  /** Platz des aktuellen Besuchs; davor liegende sind offen geblieben (TerraMax hat sie nicht gespeichert) */
  platz = 0
  schritt: string | null = 'Task_BesuchVorbereiten'
  aufrufe: Aufruf[] = []
  lehntReihenfolgeAb = false
  abschlussScheitert = false
  private nummer = 1

  private task() {
    return {
      id: `task-${this.nummer}`,
      name: 'Aufgabe',
      taskDefinitionKey: this.schritt,
      processInstanceId: 'tour-1',
      assignee: 'sales',
    }
  }

  private plan() {
    return this.kunden.map((kundeId, i) => ({
      position: i + 1,
      kundeId,
      name: `Hof ${kundeId}`,
      ort: 'Ingolstadt',
      latitude: null,
      longitude: null,
      letzterBesuch: null,
      entfernungKm: null,
      status: 'OFFEN',
    }))
  }

  private variablen() {
    const objekt = (value: unknown) => ({ type: 'Object', value })
    if (this.schritt === 'Task_TourAbschliessen') {
      const besuche = this.plan().map((kunde) => ({ ...kunde, protokollIds: [] }))
      return { touruebersicht: objekt({ tourDatum: '2026-12-16', besuche, anzahlOffen: 3 }) }
    }
    return { besuchsplan: objekt(this.plan()), kunde: objekt(this.plan()[this.platz]) }
  }

  antwort(method: string, path: string, body: unknown): Response {
    const ok = (daten: unknown) => new Response(JSON.stringify(daten), { status: 200 })
    if (method === 'GET' && path.startsWith('/task?')) return ok(this.schritt ? [this.task()] : [])
    if (method === 'GET' && path.includes('/variables')) return ok(this.variablen())
    this.aufrufe.push({ method, path, body })
    if (path === '/message') {
      if (this.schritt === 'Task_TourAbschliessen') {
        return new Response(JSON.stringify({ message: 'Cannot correlate message' }), { status: 400 })
      }
      this.schritt = 'Task_TourAbschliessen'
    } else if (path.endsWith('/complete')) {
      if (this.abschlussScheitert) {
        return new Response(JSON.stringify({ message: 'terramax-service nicht erreichbar' }), { status: 500 })
      }
      const { variables } = body as { variables: { neueReihenfolge?: { value: string } } }
      if (variables.neueReihenfolge) {
        if (!this.lehntReihenfolgeAb) this.kunden = JSON.parse(variables.neueReihenfolge.value) as string[]
      } else if (this.schritt === 'Task_TourAbschliessen') {
        this.schritt = null
      }
    }
    this.nummer += 1
    return new Response(null, { status: 204 })
  }

  geaendert() {
    return this.aufrufe.map((aufruf) => aufruf.path)
  }
}

let engine: FakeEngine

beforeEach(() => {
  engine = new FakeEngine()
  window.history.replaceState(null, '')
  sessionStorage.clear()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const pfad = url.split('/engine-rest')[1]
      if (pfad === undefined) return new Response('[]', { status: 200 })
      return engine.antwort(init?.method ?? 'GET', pfad, init?.body ? JSON.parse(String(init.body)) : undefined)
    }),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

async function oeffneTour() {
  const onTourEnde = vi.fn()
  render(<Besuchstour onTourEnde={onTourEnde} />)
  await screen.findByRole('heading', { name: /^(Neue|Laufende) Tour/ })
  return { onTourEnde, user: userEvent.setup() }
}

const knopf = (name: string | RegExp) => screen.getByRole('button', { name })

describe('Tour abbrechen', () => {
  test('zeigt erst die Übersicht, an der Tour ändert sich noch nichts', async () => {
    const { user } = await oeffneTour()
    await user.click(knopf('Tour abbrechen'))

    const karte = screen.getByRole('heading', { name: 'Tour abbrechen?' }).parentElement!
    expect(within(karte).getAllByRole('listitem')).toHaveLength(3)
    expect(engine.geaendert()).toEqual([])

    await user.click(knopf('Zurück zur Tour'))
    expect(screen.queryByRole('heading', { name: 'Tour abbrechen?' })).toBeNull()
    expect(knopf('Tour abbrechen')).toBeDefined()
    expect(engine.geaendert()).toEqual([])
  })

  test('bestätigen beendet die Tour und führt zum Startbildschirm', async () => {
    const { user, onTourEnde } = await oeffneTour()
    await user.click(knopf('Tour abbrechen'))
    await user.click(knopf('Abbrechen bestätigen'))

    expect(await screen.findByRole('button', { name: 'Tour starten' })).toBeDefined()
    expect(screen.getByRole('status').textContent).toBe('Tour abgebrochen.')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(engine.aufrufe[0]).toEqual({
      method: 'POST',
      path: '/message',
      body: { messageName: 'TourAbbrechen', processInstanceId: 'tour-1' },
    })
    expect(engine.geaendert()).toEqual(['/message', '/task/task-2/complete'])
    expect(onTourEnde).toHaveBeenCalledOnce()
  })

  test('nach einem Fehler macht ein neuer Versuch dort weiter, wo es hängen blieb', async () => {
    const { user } = await oeffneTour()
    engine.abschlussScheitert = true
    await user.click(knopf('Tour abbrechen'))
    await user.click(knopf('Abbrechen bestätigen'))
    expect((await screen.findByRole('alert')).textContent).toContain('nicht erreichbar')

    engine.abschlussScheitert = false
    await user.click(knopf('Abbrechen bestätigen'))
    expect(await screen.findByRole('button', { name: 'Tour starten' })).toBeDefined()
    expect(engine.geaendert().filter((pfad) => pfad === '/message')).toHaveLength(1)
  })
})

describe('Tour abbrechen scheitert auf halbem Weg', () => {
  test('"Zurück zur Tour" zeigt den Stand der Engine, nicht den veralteten Schritt', async () => {
    const { user } = await oeffneTour()
    engine.abschlussScheitert = true
    await user.click(knopf('Tour abbrechen'))
    await user.click(knopf('Abbrechen bestätigen'))
    await screen.findByRole('alert')

    await user.click(knopf('Zurück zur Tour'))
    expect(await screen.findByRole('heading', { name: /^Tourübersicht/ })).toBeDefined()
    expect(screen.queryByRole('button', { name: 'Besuch beginnen' })).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('Reihenfolge während der Tour', () => {
  test('"Später besuchen" setzt den aktuellen Besuch ans Ende', async () => {
    const { user } = await oeffneTour()
    await user.click(knopf('Später besuchen'))

    await waitFor(() => expect(engine.kunden).toEqual(['2', '3', '1']))
    expect((await screen.findByRole('status')).textContent).toContain('Hof 1 ist jetzt der letzte Besuch')
  })

  test('beim letzten offenen Besuch gibt es kein "Später besuchen"', async () => {
    engine.kunden = ['1']
    await oeffneTour()
    expect(screen.queryByRole('button', { name: 'Später besuchen' })).toBeNull()
  })

  test('"Zuerst besuchen" in der Übersicht zieht einen Besuch vor', async () => {
    const { user } = await oeffneTour()
    await user.click(knopf(/^Besuche \d/))
    const zeile = screen.getByText('Hof 3').closest('li')!
    await user.click(within(zeile).getByRole('button', { name: 'Zuerst besuchen' }))

    await waitFor(() => expect(engine.kunden).toEqual(['3', '1', '2']))
  })

  test('ein offen gebliebener Besuch vor dem aktuellen lässt sich nicht vorziehen', async () => {
    engine.platz = 1
    const { user } = await oeffneTour()
    await user.click(knopf(/^Besuche \d/))

    const zeile = (name: string) => within(screen.getByText(name).closest('li')!)
    expect(zeile('Hof 1').queryByRole('button', { name: 'Zuerst besuchen' })).toBeNull()
    expect(zeile('Hof 3').getByRole('button', { name: 'Zuerst besuchen' })).toBeDefined()
  })

  test('während eines Besuchs lässt sich nicht umsortieren', async () => {
    engine.schritt = 'Task_BesuchDurchfuehren'
    const { user } = await oeffneTour()
    await user.click(knopf(/^Besuche \d/))

    expect(screen.queryByRole('button', { name: 'Zuerst besuchen' })).toBeNull()
    expect(screen.getByText(/Die Reihenfolge kannst du ändern, sobald/)).toBeDefined()
  })

  test('lehnt TerraMax die Reihenfolge ab, steht das da', async () => {
    engine.lehntReihenfolgeAb = true
    const { user } = await oeffneTour()
    await user.click(knopf('Später besuchen'))

    expect((await screen.findByRole('alert')).textContent).toContain('ließ sich nicht ändern')
    expect(engine.kunden).toEqual(['1', '2', '3'])
  })
})
