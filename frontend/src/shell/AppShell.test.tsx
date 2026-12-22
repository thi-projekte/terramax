import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { KartenFokus } from '../kartenFokus'
import AppShell from './AppShell'
import { useShell } from './shellContext'

// Prüft die eine Karte im App-Rahmen (#194): Mapbox ist ersetzt, gezählt wird, wie oft die Karte auf- und abgebaut wird

const karte = vi.hoisted(() => ({ auf: 0, ab: 0, props: {} as Record<string, unknown>, rollen: [] as string[] }))

vi.mock('../AustriaMap', () => ({
  default: function Karte(props: Record<string, unknown>) {
    const { oeffneLead } = useShell()
    karte.props = props
    useEffect(() => {
      karte.auf++
      return () => {
        karte.ab++
      }
    }, [])
    return (
      <button type="button" onClick={() => oeffneLead?.(7)}>
        Lead im Popup öffnen
      </button>
    )
  }
}))
vi.mock('../keycloak', () => ({ default: { tokenParsed: { name: 'Test' }, logout: vi.fn() } }))
vi.mock('../roles', () => ({
  ROLES: { SALES_PROFESSIONAL: 'sales', DEALER_PRINCIPAL: 'dealer' },
  hasRole: (rolle: string) => karte.rollen.includes(rolle)
}))
vi.mock('../lead/Schnellerfassung', () => ({ default: () => <p>Erfassen</p> }))
vi.mock('../views/TourView', () => ({ default: () => <p>Tourseite</p> }))
vi.mock('../NotificationBell', () => ({
  default: (props: { onZeigeAufKarte: (z: Omit<KartenFokus, 'key'>) => void; onOeffneLead: (id: number) => void }) => (
    <>
      <button
        type="button"
        onClick={() =>
          props.onZeigeAufKarte({ name: 'Hof', region: null, anlass: 'Test', latitude: 48, longitude: 15, crmUrl: null })
        }
      >
        Auf der Karte zeigen
      </button>
      <button type="button" onClick={() => props.onOeffneLead(7)}>
        Lead aus der Glocke öffnen
      </button>
    </>
  )
}))
vi.mock('../assistant/MapAssistant', () => ({
  default: ({ onShowRegions }: { onShowRegions: (s: unknown) => boolean }) => (
    <button type="button" onClick={() => onShowRegions({ regions: [], selectedId: null })}>
      Regionen zeigen
    </button>
  )
}))
vi.mock('../api/terramaxApi', async (original) => ({
  ...(await original<typeof import('../api/terramaxApi')>()),
  getLeads: async () => [
    { customerId: 7, name: 'Testhof', status: 'LEAD', source: 'MESSE', postalCode: '3100', city: 'St. Pölten', contact: null, note: null }
  ],
  getCustomers: async () => [],
  getTours: async () => [],
  getAllProtocols: async () => [],
  getCustomerProtocols: async () => [],
  getMyDealer: async () => ({ id: 'D-1', name: 'Händler', street: null, postcode: null, city: null })
}))
vi.mock('../mitteilungen/mitteilungen', async (original) => ({
  ...(await original<typeof import('../mitteilungen/mitteilungen')>()),
  useMitteilungen: () => ({
    eintraege: [],
    archiviert: [],
    ungelesen: 0,
    error: null,
    speicherFehler: null,
    loading: false,
    reload: () => {},
    markieren: () => {},
    alleGelesen: () => {}
  })
}))

function start(hash: string, ...rollen: string[]) {
  karte.rollen = rollen
  window.history.replaceState(null, '', `/${hash}`)
  render(<AppShell />)
  return userEvent.setup()
}

const menue = () => within(screen.getByRole('navigation', { name: 'Bereiche' }))
const reiter = () => within(screen.getByRole('navigation', { name: 'Bereiche neben der Karte' }))
const bereich = (name: string) => screen.queryByRole('region', { name })
const kartenRahmen = () => screen.getByText('Lead im Popup öffnen').closest('main')!

beforeEach(() => {
  Object.assign(karte, { auf: 0, ab: 0, props: {} })
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
  window.scrollTo = vi.fn() as never
  Element.prototype.scrollTo = vi.fn() as never
  Element.prototype.scrollIntoView = vi.fn()
})

describe('Eine Karte in der App (#194)', () => {
  it('baut die Karte über alle Bereiche, Seiten und Rollen hinweg nur einmal auf', async () => {
    const user = start('', 'sales', 'dealer')
    expect(bereich('Mein Gebiet')).toBeTruthy()
    await user.click(reiter().getByRole('button', { name: 'Leads & Kunden' }))
    expect(bereich('Leads')).toBeTruthy()
    await user.click(menue().getByRole('button', { name: 'Besuchstour' }))
    expect(screen.getByText('Tourseite')).toBeTruthy()
    expect(kartenRahmen().hidden).toBe(true)
    expect(karte.props.sichtbar).toBe(false)
    await user.click(menue().getByRole('button', { name: 'Karte' }))
    expect(kartenRahmen().hidden).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Dealer Principal' }))
    for (const name of ['Erreichbarkeit & Standorte', 'Nur Karte', 'Lagebild']) {
      await user.click(reiter().getByRole('button', { name }))
    }
    expect(karte).toMatchObject({ auf: 1, ab: 0 })
  })

  it('zeigt je Rolle dieselbe Karte mit eigenem Start und eigenen Reitern', async () => {
    const user = start('', 'sales', 'dealer')
    expect(karte.props).toMatchObject({ rolle: 'sales', showCoverage: false })
    expect(reiter().queryByRole('button', { name: 'Lagebild' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Dealer Principal' }))
    expect(karte.props).toMatchObject({ rolle: 'dealer', showCoverage: true })
    expect(bereich('Lagebild')).toBeTruthy()
    expect(window.location.hash).toBe('#/lagebild')
  })

  it('öffnet alte Adressen als Bereich neben der Karte', () => {
    start('#/standort', 'dealer')
    expect(bereich('Erreichbarkeit & Standorte')).toBeTruthy()
    expect(menue().getByRole('button', { name: 'Karte' }).getAttribute('aria-current')).toBe('page')
  })

  it('öffnet einen Lead aus dem Popup neben der Karte, ohne sie zu verlassen', async () => {
    const user = start('#/karte', 'sales')
    await user.click(screen.getByRole('button', { name: 'Lead im Popup öffnen' }))
    expect(await screen.findByRole('heading', { name: 'Testhof' })).toBeTruthy()
    expect(kartenRahmen().hidden).toBe(false)
    expect(karte).toMatchObject({ auf: 1, ab: 0 })
  })

  it('öffnet als Dealer einen Lead aus der Glocke neben der Karte, ohne die Rolle zu wechseln (#192)', async () => {
    const user = start('#/lagebild', 'sales', 'dealer')
    await user.click(screen.getByRole('button', { name: 'Lead aus der Glocke öffnen' }))
    expect(await screen.findByRole('heading', { name: 'Testhof' })).toBeTruthy()
    expect(karte.props.rolle).toBe('dealer')
    expect(reiter().getByRole('button', { name: 'Leads & Kunden' }).className).toBe('on')
    expect(menue().getByRole('button', { name: 'Karte' }).getAttribute('aria-current')).toBe('page')
    await user.click(menue().getByRole('button', { name: 'Alle Mitteilungen' }))
    expect(karte.props.rolle).toBe('dealer')
    expect(karte).toMatchObject({ auf: 1, ab: 0 })
  })

  it('„Auf der Karte zeigen“ lässt den offenen Bereich stehen und führt von einer Seite zurück zur Karte', async () => {
    const user = start('#/leads', 'sales')
    await user.click(screen.getByRole('button', { name: 'Auf der Karte zeigen' }))
    expect(bereich('Leads')).toBeTruthy()
    expect(karte.props.fokus).toMatchObject({ name: 'Hof' })
    await user.click(menue().getByRole('button', { name: 'Besuchstour' }))
    await user.click(screen.getByRole('button', { name: 'Auf der Karte zeigen' }))
    expect(kartenRahmen().hidden).toBe(false)
    expect(karte.props.fokus).toMatchObject({ name: 'Hof' })
  })

  it.each(['sales', 'dealer'])('Mitteilungen sind eine Seite ohne Karte, „Auf der Karte zeigen“ führt zur Karte (%s)', async (rolle) => {
    const user = start('#/mitteilungen', rolle)
    expect(menue().getByRole('button', { name: 'Alle Mitteilungen' }).getAttribute('aria-current')).toBe('page')
    expect(screen.queryByRole('navigation', { name: 'Bereiche neben der Karte' })).toBeNull()
    expect(karte.auf).toBe(0)
    await user.click(screen.getByRole('button', { name: 'Auf der Karte zeigen' }))
    expect(kartenRahmen().hidden).toBe(false)
    expect(karte.props.fokus).toMatchObject({ name: 'Hof' })
    expect(menue().getByRole('button', { name: 'Karte' }).getAttribute('aria-current')).toBe('page')
  })

  it('startet Fahrzeit und Standortsimulation aus dem Bereich auf der Karte', async () => {
    const user = start('#/erreichbarkeit', 'dealer')
    await user.click(screen.getByRole('button', { name: 'Fahrzeit auf der Karte zeigen' }))
    expect(karte.props.werkzeug).toEqual({ key: 1, art: 'fahrzeit' })
    await user.click(screen.getByRole('button', { name: 'Neuen Standort auf Karte setzen' }))
    expect(karte.props.werkzeug).toEqual({ key: 2, art: 'simulation' })
  })

  it('behält die Regionen des Assistenten beim Wechsel der Bereiche und blendet sie auf Wunsch aus', async () => {
    const user = start('#/lagebild', 'dealer')
    const ausblenden = () => screen.queryByRole('button', { name: /Regionen des Assistenten ausblenden/ })
    await user.click(screen.getByRole('button', { name: 'Regionen zeigen' }))
    await user.click(reiter().getByRole('button', { name: 'Erreichbarkeit & Standorte' }))
    expect(ausblenden()).toBeTruthy()
    await user.click(ausblenden()!)
    expect(ausblenden()).toBeNull()
  })

  it('lädt die Leads der Karte nach der Schnellerfassung neu', async () => {
    const user = start('#/cockpit', 'sales')
    const vorher = karte.props.leadsStand as number
    await user.click(screen.getByRole('button', { name: 'Interessent erfassen' }))
    await user.click(screen.getByRole('button', { name: 'Schließen' }))
    expect(karte.props.leadsStand).toBe(vorher + 1)
  })

  it('folgt der Zurück-Taste und lädt die Karte erst, wenn sie gebraucht wird', async () => {
    start('#/tour', 'sales')
    expect(karte.auf).toBe(0)
    act(() => {
      window.location.hash = '#/leads'
    })
    await waitFor(() => expect(bereich('Leads')).toBeTruthy())
    expect(karte.auf).toBe(1)
  })

  it('zeigt ohne Rolle keinen Kartenbereich', () => {
    start('')
    expect(screen.getByText(/Kein Zugriff/)).toBeTruthy()
    expect(karte.auf).toBe(0)
  })
})
