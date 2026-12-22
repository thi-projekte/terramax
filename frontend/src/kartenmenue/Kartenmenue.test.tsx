import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeMap } from '../test/fakeMap'
import Kartenmenue, { type AnalysisBinding } from './Kartenmenue'
import type { LayerKey } from './layerCatalog'
import { defaultState, setAnalysis, setLayer } from './menuState'
import { STORAGE_KEY } from './menuStorage'

function stored() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
}

type Fokus = Readonly<{ key: number; ebene?: LayerKey }> | null

function setup(options: { withFahrzeit?: boolean; gapsOnlyWithZones?: boolean; map?: ReturnType<typeof fakeMap>; fokus?: Fokus } = {}) {
  const map = options.map ?? fakeMap(['territories-fill', 'white-spots-fill', 'ticket19-gap-fill'], { 'white-spots-fill': 'none' })
  const onResetAnalysis = vi.fn()
  const bindings: AnalysisBinding[] = []
  const element = (fokus: Fokus) => (
    <Kartenmenue
      map={map.map}
      fokus={fokus}
      hints={{ leads: '3 ohne Adresse' }}
      onResetAnalysis={onResetAnalysis}
      gapsOnlyWithZones={options.gapsOnlyWithZones}
      analyse={(binding) => {
        bindings.push(binding)
        return (
          <button type="button" onClick={() => binding.onAnalysisChange({ metric: 'cropType', crop: 'Wein', series: null })}>
            Kultur Wein wählen
          </button>
        )
      }}
      empfehlungen={<p>Top 10</p>}
      fahrzeit={
        options.withFahrzeit
          ? (binding) => (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={binding.zonesVisible}
                    onChange={(e) => binding.setZonesVisible(e.target.checked)}
                  />
                  Zonen
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={binding.gapsVisible}
                    onChange={(e) => binding.setGapsVisible(e.target.checked)}
                  />
                  Lücken
                </label>
                {/* wie AustriaMap: Start der Simulation blendet die Versorgungslücken ein */}
                <button type="button" onClick={() => binding.setGapsVisible(true)}>
                  Simulation starten
                </button>
              </>
            )
          : undefined
      }
    />
  )
  const ui = element(options.fokus ?? null)
  const view = render(ui)
  const showFokus = (fokus: Fokus) => view.rerender(element(fokus))
  return { ...view, ui, map, onResetAnalysis, bindings, showFokus, user: userEvent.setup() }
}

function checked(element: HTMLElement): boolean {
  return (element as HTMLInputElement).checked
}

function accessibleName(element: HTMLElement): string | null {
  return element.getAttribute('aria-label')
}

const tab = (name: RegExp) =>
  within(screen.getByRole('navigation', { name: 'Kartenmenü' })).getByRole('button', { name })
const panel = (name: string) => screen.getByRole('region', { name })
/** ↺ in der Leiste (Desktop) */
const clearAllButton = () =>
  within(screen.getByRole('navigation', { name: 'Kartenmenü' })).getByRole('button', { name: 'Alle Ebenen ausblenden' })
const visibleLayers = () => Object.entries(stored().layers).filter(([, visible]) => visible).map(([key]) => key)

beforeEach(() => localStorage.clear())
afterEach(() => vi.useRealTimers())

describe('Leiste und Bereiche', () => {
  it('öffnet per Icon, schließt per gleichem Icon und wechselt per anderem Icon', async () => {
    const { user } = setup()
    expect(screen.queryByRole('region')).toBeNull()

    await user.click(tab(/^Ebenen/))
    expect(panel('Ebenen')).toBeTruthy()
    expect(tab(/^Ebenen/).getAttribute('aria-pressed')).toBe('true')

    await user.click(tab(/^Analyse/))
    expect(panel('Analyse')).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Ebenen' })).toBeNull()
    expect(tab(/^Ebenen/).getAttribute('aria-pressed')).toBe('false')

    await user.click(tab(/^Analyse/))
    expect(screen.queryByRole('region')).toBeNull()
  })

  it('schließt mit Esc und mit ✕', async () => {
    const { user } = setup()
    await user.click(tab(/^Empfehlungen/))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('region')).toBeNull()

    await user.click(tab(/^Empfehlungen/))
    await user.click(screen.getByRole('button', { name: 'Empfehlungen schließen' }))
    expect(screen.queryByRole('region')).toBeNull()
  })

  it('zeigt Fahrzeit nur, wenn es Inhalt dafür gibt', () => {
    setup()
    expect(within(screen.getByRole('navigation')).queryByRole('button', { name: /^Fahrzeit/ })).toBeNull()
  })

  it('ohne Fahrzeit gibt es keine Versorgungslücken, weder im Menü noch auf der Karte', async () => {
    const { user, map } = setup()
    expect(map.visibility('ticket19-gap-fill')).toBe('none')
    await user.click(tab(/^Ebenen/))
    expect(screen.queryByRole('checkbox', { name: /Versorgungslücken/ })).toBeNull()
    expect(screen.getByRole('checkbox', { name: /Fahrzeitzonen/ })).toBeTruthy()
    // der gemerkte Zustand bleibt für Ansichten mit Fahrzeit erhalten
    expect(stored().layers.coverageGaps).toBe(true)
  })

  it('mit Fahrzeit sind die Versorgungslücken im Standard sichtbar und einzeln schaltbar', async () => {
    const { user, map } = setup({ withFahrzeit: true })
    expect(map.visibility('ticket19-gap-fill')).toBeUndefined()
    await user.click(tab(/^Ebenen/))
    const gaps = screen.getByRole('checkbox', { name: /Versorgungslücken \(außerhalb 60 Min\.\)/ })
    expect(checked(gaps)).toBe(true)

    await user.click(gaps)
    expect(map.visibility('ticket19-gap-fill')).toBe('none')
    expect(stored().layers.coverageGaps).toBe(false)
    expect(stored().layers.isochrones).toBe(false)
  })

  it('Start der Simulation blendet ausgeblendete Versorgungslücken wieder ein', async () => {
    const { user, map } = setup({ withFahrzeit: true })
    await user.click(tab(/^Fahrzeit/))
    await user.click(within(panel('Fahrzeit')).getByRole('checkbox', { name: 'Lücken' }))
    expect(map.visibility('ticket19-gap-fill')).toBe('none')
    expect(accessibleName(tab(/^Fahrzeit/))).toBe('Fahrzeit')

    await user.click(within(panel('Fahrzeit')).getByRole('button', { name: 'Simulation starten' }))
    expect(map.visibility('ticket19-gap-fill')).toBe('visible')
    expect(checked(within(panel('Fahrzeit')).getByRole('checkbox', { name: 'Lücken' }))).toBe(true)
    expect(accessibleName(tab(/^Fahrzeit/))).toBe('Fahrzeit, eingeblendet')
  })

  describe('Strategische Karte: Versorgungslücken nur zusammen mit den Fahrzeitzonen (#194)', () => {
    const strategie = (map?: ReturnType<typeof fakeMap>) => setup({ withFahrzeit: true, gapsOnlyWithZones: true, map })
    const haken = (name: string) => within(panel('Fahrzeit')).getByRole('checkbox', { name })

    it('beim Öffnen gibt es den Bereich Fahrzeit, aber noch keine Lücken auf der Karte', async () => {
      const { user, map } = strategie()
      expect(map.visibility('ticket19-gap-fill')).toBe('none')
      expect(accessibleName(tab(/^Fahrzeit/))).toBe('Fahrzeit')
      await user.click(tab(/^Fahrzeit/))
      expect(checked(haken('Zonen'))).toBe(false)
      expect(checked(haken('Lücken'))).toBe(false)
    })

    it('mit den Fahrzeitzonen erscheinen die Lücken und bleiben einzeln schaltbar', async () => {
      const { user, map } = strategie()
      await user.click(tab(/^Fahrzeit/))
      await user.click(haken('Zonen'))
      expect(checked(haken('Lücken'))).toBe(true)
      expect(map.visibility('ticket19-gap-fill')).toBe('visible')

      await user.click(haken('Lücken'))
      expect(checked(haken('Zonen'))).toBe(true)
      expect(map.visibility('ticket19-gap-fill')).toBe('none')
    })

    it('wer zuerst die Lücken anhakt, bekommt die Zonen dazu', async () => {
      const { user, map } = strategie()
      await user.click(tab(/^Fahrzeit/))
      await user.click(haken('Lücken'))
      expect(checked(haken('Zonen'))).toBe(true)
      expect(checked(haken('Lücken'))).toBe(true)
      expect(map.visibility('ticket19-gap-fill')).toBe('visible')
    })

    it('Start der Simulation zeigt Zonen und Lücken', async () => {
      const { user, map } = strategie()
      await user.click(tab(/^Fahrzeit/))
      await user.click(within(panel('Fahrzeit')).getByRole('button', { name: 'Simulation starten' }))
      expect(checked(haken('Zonen'))).toBe(true)
      expect(map.visibility('ticket19-gap-fill')).toBe('visible')
    })
  })

  it('Preset Abdeckung blendet Versorgungslücken ein', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...defaultState(), layers: { ...defaultState().layers, coverageGaps: false } }))
    const { user, map } = setup({ withFahrzeit: true })
    expect(map.visibility('ticket19-gap-fill')).toBe('none')
    await user.click(tab(/^Ebenen/))
    await user.click(screen.getByRole('button', { name: 'Wie ist mein Gebiet abgedeckt?' }))
    expect(map.visibility('ticket19-gap-fill')).toBe('visible')
  })

  it('Fahrzeit schaltet die Fahrzeitzonen, „Alle aus“ blendet Zonen und Lücken aus', async () => {
    const { user } = setup({ withFahrzeit: true })
    await user.click(tab(/^Fahrzeit/))
    await user.click(within(panel('Fahrzeit')).getByRole('checkbox', { name: 'Zonen' }))
    expect(stored().layers.isochrones).toBe(true)
    expect(accessibleName(tab(/^Fahrzeit/))).toBe('Fahrzeit, eingeblendet')

    await user.click(within(panel('Fahrzeit')).getByRole('button', { name: 'Alle aus' }))
    expect(stored().layers.isochrones).toBe(false)
    expect(stored().layers.coverageGaps).toBe(false)
    expect(stored().layers.customers).toBe(true)
    expect(accessibleName(tab(/^Fahrzeit/))).toBe('Fahrzeit')
  })

  it('schließt auf dem Handy beim Tipp auf die Karte', async () => {
    const map = fakeMap([])
    const matchMedia = vi.fn(() => ({ matches: true }))
    vi.stubGlobal('matchMedia', matchMedia)
    const { user } = setup({ map })
    await user.click(tab(/^Ebenen/))
    act(() => map.fire('click'))
    expect(screen.queryByRole('region')).toBeNull()
    expect(matchMedia).toHaveBeenCalledWith('(max-width: 640px)')
    vi.unstubAllGlobals()
  })

  it('merkt sich den offenen Bereich', async () => {
    const { user, unmount } = setup()
    await user.click(tab(/^Analyse/))
    unmount()
    setup()
    expect(panel('Analyse')).toBeTruthy()
  })
})

describe('Ebenen', () => {
  it('Toggle ändert die Karte, wird gespeichert und nach Neu-Rendern wiederhergestellt', async () => {
    const { user, map, unmount } = setup()
    await user.click(tab(/^Ebenen/))
    await user.click(screen.getByRole('checkbox', { name: /Vertriebsgebiete/ }))

    expect(map.visibility('territories-fill')).toBe('none')
    expect(stored().layers.territories).toBe(false)

    unmount()
    setup()
    expect(checked(screen.getByRole('checkbox', { name: /Vertriebsgebiete/ }))).toBe(false)
  })

  it('zeigt Zusatzinfos wie Leads ohne Adresse', async () => {
    const { user } = setup()
    await user.click(tab(/^Ebenen/))
    expect(checked(screen.getByRole('checkbox', { name: /Leads \(3 ohne Adresse\)/ }))).toBe(true)
  })

  it('Preset setzt die erwarteten Ebenen', async () => {
    const { user, map } = setup()
    await user.click(tab(/^Ebenen/))
    const preset = screen.getByRole('button', { name: 'Wo sind Marktlücken?' })
    await user.click(preset)

    expect(preset.getAttribute('aria-pressed')).toBe('true')
    expect(checked(screen.getByRole('checkbox', { name: /Potenzielle Marktlücken/ }))).toBe(true)
    expect(checked(screen.getByRole('checkbox', { name: /Vertriebsgebiete/ }))).toBe(false)
    expect(checked(screen.getByRole('checkbox', { name: /Wettbewerber/ }))).toBe(false)
    expect(map.visibility('white-spots-fill')).toBe('visible')
  })

  it('ⓘ zeigt Beschreibung, Legende und Quelle', async () => {
    const { user } = setup()
    await user.click(tab(/^Ebenen/))
    const info = screen.getByRole('button', { name: 'Erklärung zu Potenzielle Marktlücken' })
    expect(info.getAttribute('aria-expanded')).toBe('false')

    await user.click(info)
    expect(info.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByText(/Potenzial-Score ab 60/)).toBeTruthy()
    const legend = screen.getByRole('list', { name: 'Legende Potenzielle Marktlücken' })
    expect(within(legend).getByText('Marktlücke (Score ab 60)')).toBeTruthy()
    expect(screen.getByText(/Quelle: INVEKOS/)).toBeTruthy()

    await user.click(info)
    expect(screen.queryByText(/Potenzial-Score ab 60/)).toBeNull()
  })

  it('Gruppen lassen sich zuklappen und zeigen die Anzahl', async () => {
    const { user } = setup()
    await user.click(tab(/^Ebenen/))
    const gruppe = screen.getByRole('button', { name: /Kunden & Leads/ })
    expect(gruppe.getAttribute('aria-expanded')).toBe('true')
    expect(gruppe.textContent).toContain('(2/3)')

    await user.click(gruppe)
    expect(gruppe.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('checkbox', { name: /Kunden$/ })).toBeNull()
    expect(stored().expandedGroups).not.toContain('kundenLeads')
  })

  it('„Alle aus“ im Bereich blendet alle Ebenen aus und lässt die Analyse in Ruhe', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(setAnalysis(defaultState(), { metric: 'x', crop: null, series: null })))
    const { user, onResetAnalysis, map } = setup()
    await user.click(tab(/^Ebenen/))
    await user.click(within(panel('Ebenen')).getByRole('button', { name: 'Alle aus' }))

    expect(visibleLayers()).toEqual([])
    expect(map.visibility('territories-fill')).toBe('none')
    expect(screen.getAllByRole('checkbox').every((box) => !checked(box))).toBe(true)
    expect(stored().analysis).not.toBeNull()
    expect(onResetAnalysis).not.toHaveBeenCalled()
  })

  it('Preset Standardansicht stellt den Standard wieder her', async () => {
    const { user, map } = setup()
    await user.click(tab(/^Ebenen/))
    const standard = screen.getByRole('button', { name: 'Standardansicht' })
    expect(standard.getAttribute('aria-pressed')).toBe('true')

    await user.click(within(panel('Ebenen')).getByRole('button', { name: 'Alle aus' }))
    expect(standard.getAttribute('aria-pressed')).toBe('false')
    await user.click(standard)
    expect(stored().layers).toEqual(defaultState().layers)
    expect(map.visibility('territories-fill')).toBe('visible')
    expect(standard.getAttribute('aria-pressed')).toBe('true')
  })

  it('Legende der Vertriebsgebiete: Farbe je Verkäufer und Beschriftung', async () => {
    const { user } = setup()
    await user.click(tab(/^Ebenen/))
    await user.click(screen.getByRole('button', { name: 'Erklärung zu Vertriebsgebiete' }))
    const legend = screen.getByRole('list', { name: 'Legende Vertriebsgebiete' })
    expect(within(legend).getByText('Gebietsfläche, Farbe je Verkäufer')).toBeTruthy()
    expect(within(legend).getByText('Beschriftung: zuständiger Verkäufer')).toBeTruthy()
    const swatches = legend.querySelectorAll<HTMLElement>('.km-swatch')
    expect(swatches[0].style.background).toContain('conic-gradient')
    expect(swatches[2].textContent).toBe('Aa')
    expect(screen.getByText(/kein Kunde/)).toBeTruthy()
  })
})

describe('Badges', () => {
  it('zählen sichtbare Ebenen und zeigen eine gewählte Kennzahl', async () => {
    const { user } = setup()
    // Standard ohne Fahrzeit: 7 Ebenen, die Versorgungslücken gibt es hier nicht
    expect(accessibleName(tab(/^Ebenen/))).toBe('Ebenen, 7 sichtbar')
    expect(accessibleName(tab(/^Analyse/))).toBe('Analyse')

    await user.click(tab(/^Ebenen/))
    await user.click(within(panel('Ebenen')).getByRole('button', { name: 'Alle aus' }))
    expect(accessibleName(tab(/^Ebenen/))).toBe('Ebenen')
    expect(within(tab(/^Ebenen/)).queryByText(/\d/)).toBeNull()

    await user.click(screen.getByRole('checkbox', { name: /Vertriebsgebiete/ }))
    await user.click(screen.getByRole('checkbox', { name: /Verlorene Leads/ }))
    expect(accessibleName(tab(/^Ebenen/))).toBe('Ebenen, 2 sichtbar')
    expect(within(tab(/^Ebenen/)).getByText('2')).toBeTruthy()

    await user.click(tab(/^Analyse/))
    await user.click(screen.getByRole('button', { name: 'Kultur Wein wählen' }))
    expect(accessibleName(tab(/^Analyse/))).toBe('Analyse, Kennzahl gewählt')
    expect(stored().analysis).toEqual({ metric: 'cropType', crop: 'Wein', series: null })
  })
})

describe('Analyse', () => {
  it('„Alle aus“ leert die Auswahl und hängt die Analyse neu ein', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(setAnalysis(defaultState(), { metric: 'cropType', crop: 'Wein', series: null })))
    const { user, onResetAnalysis, bindings } = setup()
    expect(bindings.at(-1)?.initialAnalysis).toEqual({ metric: 'cropType', crop: 'Wein', series: null })

    await user.click(tab(/^Analyse/))
    await user.click(within(panel('Analyse')).getByRole('button', { name: 'Alle aus' }))
    expect(onResetAnalysis).toHaveBeenCalledTimes(1)
    expect(stored().analysis).toBeNull()
    expect(bindings.at(-1)?.resetKey).toBe(1)
    expect(bindings.at(-1)?.initialAnalysis).toBeNull()
  })

  it('eine gewählte Kennzahl blendet das ausgeschaltete Marktraster ein', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(setLayer(defaultState(), 'marketGrid', false)))
    const map = fakeMap(['h3-fill', 'h3-lines'], { 'h3-fill': 'none', 'h3-lines': 'none' })
    const { user } = setup({ map })
    await user.click(tab(/^Analyse/))
    await user.click(screen.getByRole('button', { name: 'Kultur Wein wählen' }))
    expect(stored().layers).toEqual(defaultState().layers)
    expect(map.visibility('h3-fill')).toBe('visible')
    expect(map.visibility('h3-lines')).toBe('visible')
  })

  it('das Wiederherstellen der gespeicherten Kennzahl lässt das ausgeschaltete Marktraster aus', async () => {
    const wein = { metric: 'cropType', crop: 'Wein', series: null }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(setLayer(setAnalysis(defaultState(), wein), 'marketGrid', false)))
    const { user } = setup()
    await user.click(tab(/^Analyse/))
    await user.click(screen.getByRole('button', { name: 'Kultur Wein wählen' }))
    expect(stored().layers.marketGrid).toBe(false)
  })

  it('Empfehlungen haben kein „Alle aus“ für den Bereich', async () => {
    const { user } = setup()
    await user.click(tab(/^Empfehlungen/))
    expect(within(panel('Empfehlungen')).queryByRole('button', { name: 'Alle aus' })).toBeNull()
  })
})

describe('Alle Ebenen ausblenden', () => {
  it('blendet alles aus und stellt es mit Rückgängig wieder her', async () => {
    const { user, map, onResetAnalysis, bindings } = setup()
    await user.click(tab(/^Ebenen/))
    await user.click(screen.getByRole('button', { name: 'Wo sind Marktlücken?' }))
    await user.click(tab(/^Analyse/))
    await user.click(screen.getByRole('button', { name: 'Kultur Wein wählen' }))
    const before = stored()

    await user.click(clearAllButton())
    expect(map.visibility('white-spots-fill')).toBe('none')
    expect(map.visibility('territories-fill')).toBe('none')
    expect(visibleLayers()).toEqual([])
    expect(stored().analysis).toBeNull()
    expect(onResetAnalysis).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status').textContent).toContain('Alle Ebenen ausgeblendet')

    await user.click(screen.getByRole('button', { name: 'Rückgängig' }))
    expect(stored()).toEqual(before)
    expect(map.visibility('white-spots-fill')).toBe('visible')
    expect(map.visibility('territories-fill')).toBe('none')
    expect(bindings.at(-1)?.initialAnalysis).toEqual(before.analysis)
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('schaltet das Marktraster mit aus und mit Rückgängig wieder ein', async () => {
    const map = fakeMap(['h3-fill', 'h3-lines'])
    const { user } = setup({ map })
    await user.click(tab(/^Ebenen/))
    expect(checked(screen.getByRole('checkbox', { name: /Marktraster/ }))).toBe(true)

    await user.click(clearAllButton())
    expect(map.visibility('h3-fill')).toBe('none')
    expect(map.visibility('h3-lines')).toBe('none')
    expect(checked(screen.getByRole('checkbox', { name: /Marktraster/ }))).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Rückgängig' }))
    expect(map.visibility('h3-fill')).toBe('visible')
    expect(map.visibility('h3-lines')).toBe('visible')
    expect(stored().layers.marketGrid).toBe(true)
  })

  it('der Hinweis verschwindet nach einigen Sekunden', () => {
    vi.useFakeTimers()
    setup()
    fireEvent.click(clearAllButton())
    expect(screen.getByRole('status')).toBeTruthy()
    act(() => vi.advanceTimersByTime(6000))
    expect(screen.queryByRole('status')).toBeNull()
  })
})

describe('Alle Ebenen ausblenden im Sheet', () => {
  it('steht als eigener Button am Fuß des Bereichs, getrennt vom „Alle aus“ in der Kopfzeile', async () => {
    const { user } = setup()
    await user.click(tab(/^Analyse/))
    const footer = panel('Analyse').querySelector('footer')
    expect(footer).not.toBeNull()
    const button = within(footer as HTMLElement).getByRole('button', { name: 'Alle Ebenen ausblenden' })
    expect(panel('Analyse').querySelector('header')?.contains(button)).toBe(false)

    await user.click(button)
    expect(visibleLayers()).toEqual([])
    expect(screen.getByRole('status').textContent).toContain('Alle Ebenen ausgeblendet')
  })
})

describe('Bottom Sheet', () => {
  it('Griff vergrößert per Tipp und schließt per Wischen nach unten', async () => {
    const { user } = setup()
    await user.click(tab(/^Ebenen/))
    const grip = within(panel('Ebenen')).getByRole('button', { name: 'Bereich vergrößern' })
    await user.click(grip)
    expect(panel('Ebenen').getAttribute('data-size')).toBe('full')

    const shrink = within(panel('Ebenen')).getByRole('button', { name: 'Bereich verkleinern' })
    fireEvent.pointerDown(shrink, { clientY: 100, pointerId: 1 })
    fireEvent.pointerMove(shrink, { clientY: 200, pointerId: 1 })
    fireEvent.pointerUp(shrink, { clientY: 200, pointerId: 1 })
    fireEvent.click(shrink)
    expect(panel('Ebenen').getAttribute('data-size')).toBe('half')

    const grip2 = within(panel('Ebenen')).getByRole('button', { name: 'Bereich vergrößern' })
    fireEvent.pointerDown(grip2, { clientY: 100, pointerId: 1 })
    fireEvent.pointerUp(grip2, { clientY: 200, pointerId: 1 })
    expect(screen.queryByRole('region')).toBeNull()
  })

  it('Wischen nach oben vergrößert, kurzes Ziehen ändert nichts', async () => {
    const { user } = setup()
    await user.click(tab(/^Ebenen/))
    const grip = within(panel('Ebenen')).getByRole('button', { name: 'Bereich vergrößern' })
    fireEvent.pointerMove(grip, { clientY: 50, pointerId: 1 })
    fireEvent.pointerDown(grip, { clientY: 300, pointerId: 1 })
    fireEvent.pointerMove(grip, { clientY: 280, pointerId: 1 })
    fireEvent.pointerUp(grip, { clientY: 280, pointerId: 1 })
    expect(panel('Ebenen').getAttribute('data-size')).toBe('half')

    fireEvent.pointerDown(grip, { clientY: 300, pointerId: 1 })
    fireEvent.pointerUp(grip, { clientY: 100, pointerId: 1 })
    fireEvent.pointerUp(grip, { clientY: 100, pointerId: 1 })
    expect(panel('Ebenen').getAttribute('data-size')).toBe('full')
  })
})

describe('Fokus aus der Glocke', () => {
  const leadsAus = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(setLayer(defaultState(), 'leads', false)))

  it('blendet ausgeschaltete Leads ein, ändert sonst nichts und meldet es kurz', async () => {
    leadsAus()
    vi.useFakeTimers()
    const { showFokus } = setup()
    showFokus({ key: 1, ebene: 'leads' })

    expect(stored().layers).toEqual(defaultState().layers)
    expect(screen.getByRole('status').textContent).toBe('Ebene „Leads“ eingeblendet')
    expect(accessibleName(tab(/^Ebenen/))).toBe('Ebenen, 7 sichtbar')

    act(() => vi.advanceTimersByTime(5000))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('setzt im Bereich Ebenen den Haken', async () => {
    leadsAus()
    const { user, showFokus } = setup()
    await user.click(tab(/^Ebenen/))
    expect(checked(screen.getByRole('checkbox', { name: /^Leads/ }))).toBe(false)
    showFokus({ key: 1, ebene: 'leads' })
    expect(checked(screen.getByRole('checkbox', { name: /^Leads/ }))).toBe(true)
  })

  it('kein Hinweis, wenn die Ebene schon an ist oder der Fokus keine Ebene hat', () => {
    const { showFokus } = setup()
    showFokus({ key: 1, ebene: 'leads' })
    showFokus({ key: 2 })
    expect(screen.queryByRole('status')).toBeNull()
    expect(stored().layers).toEqual(defaultState().layers)
  })

  it('wirkt je Klick einmal: selbst wieder ausgeblendet bleibt aus, bis ein neuer Fokus kommt', async () => {
    leadsAus()
    const { user, showFokus } = setup({ fokus: { key: 1, ebene: 'leadsLost' } })
    expect(stored().layers.leadsLost).toBe(true)

    await user.click(tab(/^Ebenen/))
    await user.click(screen.getByRole('checkbox', { name: /Verlorene Leads/ }))
    expect(stored().layers.leadsLost).toBe(false)

    showFokus({ key: 2, ebene: 'leadsLost' })
    expect(stored().layers.leadsLost).toBe(true)
  })

  describe('Eine Karte für beide Rollen (#194)', () => {
    const { map } = fakeMap([])
    const menue = (props: { rolle?: 'sales' | 'dealer'; fahrzeitKey?: number; sichtbar?: boolean; linkKey?: number }) => (
      <Kartenmenue map={map} analyse={() => null} empfehlungen={null} fahrzeit={() => <p>Zonen</p>} gapsOnlyWithZones {...props} />
    )

    it('wechselt mit der Rolle den Startzustand', () => {
      const view = render(menue({ rolle: 'sales' }))
      expect(stored().layers.competitor).toBe(false)
      view.rerender(menue({ rolle: 'dealer' }))
      expect(stored().layers.competitor).toBe(true)
    })

    it('öffnet auf Verlangen den Bereich Fahrzeit mit Zonen und Lücken', () => {
      const view = render(menue({ rolle: 'dealer' }))
      expect(screen.queryByRole('region', { name: 'Fahrzeit' })).toBeNull()
      view.rerender(menue({ rolle: 'dealer', fahrzeitKey: 1 }))
      expect(panel('Fahrzeit')).toBeTruthy()
      expect(stored().layers).toMatchObject({ isochrones: true, coverageGaps: true })
    })

    it('liest nach einer Antwort des KI-Assistenten den Kartenlink aus der URL, in jedem Bereich der Karte', async () => {
      window.history.replaceState(null, '', '/#/lagebild')
      const view = render(menue({ rolle: 'dealer' }))
      const config = { version: 1, layers: { ...defaultState().layers, leads: false }, analysis: null, kamera: null }
      window.history.pushState(null, '', `/?mapConfig=${encodeURIComponent(JSON.stringify(config))}#/lagebild`)
      view.rerender(menue({ rolle: 'dealer', linkKey: 1 }))
      expect(await screen.findByText(/Kartenansicht aus Link geladen/)).toBeTruthy()
      expect(stored().layers.leads).toBe(false)
      expect(window.location.search).toBe('')
      window.history.replaceState(null, '', '/')
    })

    it('Esc schließt den Bereich nur, wenn die Karte zu sehen ist und kein Detailpanel offen ist', () => {
      const view = render(<>{menue({ rolle: 'dealer' })}<aside className="drawer open" /></>)
      const esc = () => fireEvent.keyDown(document, { key: 'Escape' })
      view.rerender(<>{menue({ rolle: 'dealer', fahrzeitKey: 1 })}<aside className="drawer open" /></>)
      esc()
      expect(panel('Fahrzeit')).toBeTruthy()
      view.rerender(<>{menue({ rolle: 'dealer', fahrzeitKey: 1, sichtbar: false })}<aside className="drawer" /></>)
      esc()
      expect(panel('Fahrzeit')).toBeTruthy()
      view.rerender(<>{menue({ rolle: 'dealer', fahrzeitKey: 1 })}<aside className="drawer" /></>)
      esc()
      expect(screen.queryByRole('region', { name: 'Fahrzeit' })).toBeNull()
    })
  })
})
