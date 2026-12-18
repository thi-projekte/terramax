import { describe, expect, it, vi } from 'vitest'
import type { RegionAssessment } from './regionAssessment'
import { renderRegionAssessment, renderRegionAssessmentCompact } from './regionAssessmentView'
import type { RegionFacts } from './regionFacts'

// Absichtlich kein vi.fn: Vitest wertet einen Spy, der ein abgelehntes Promise liefert, als Fehler des Tests
let antwort: () => Promise<RegionAssessment> = () => new Promise(() => {})
vi.mock('./regionAssessment', () => ({ fetchRegionAssessment: () => antwort() }))

const FACTS: RegionFacts = {
  h3Index: '871e15b2dffffff',
  latitude: 48.2,
  longitude: 16.4,
  state: 'Niederösterreich',
  market: { potentialScore: 72, coverage: 1, nearestDealerKm: 30, knownCustomer: false },
  agriculture: { areaHa: 1000, farms: 40, mountainFarms: null, cattleFarms: null, cattleLivestockUnits: null, irrigableAreaHa: null, crops: [] },
  site: { elevationM: null, slopeDeg: null, temperatureC: null, precipitationMm: null, sunshineHours: null },
  machines: null,
  products: [{ series: '5GF', segment: 'Schmalspur', application: 'orchard_vineyard', modeledFarms: 14, affinity: 81, potentialScore: 77 }],
  layers: null
}

const KI: RegionAssessment = {
  h3Index: FACTS.h3Index,
  potentialLevel: 'hoch',
  potential: 'Hohes Potenzial durch Weinbau.',
  hypothesis: 'Weinbaubetriebe brauchen Schmalspurtraktoren.',
  action: 'Weinbaubetriebe gezielt ansprechen.',
  limitation: 'Maschinenbestand nur modelliert.',
  basedOn: ['Kultur Weinbau: 312,5 ha'],
  confidence: { level: 'mittel', reason: 'Begrenzt durch die Datenlage' },
  generatedAt: '2026-12-15T16:00:00+01:00',
  cached: false,
  products: [
    { series: '5GF', occasion: 'Neukunden', reason: 'Passt zur Hypothese Schmalspurbedarf.', check: 'Hangneigung der Rebflächen prüfen.' },
    { series: '6M', occasion: 'Ersatz', reason: 'Für die Ackerbaubetriebe.', check: '' }
  ]
}

describe('renderRegionAssessment', () => {
  it('zeigt sofort die Regeln und danach die gekennzeichnete KI-Einschätzung', async () => {
    let antworten: (a: RegionAssessment) => void = () => {}
    const offen = new Promise<RegionAssessment>(resolve => (antworten = resolve))
    antwort = () => offen
    const body = document.createElement('div')

    const fertig = renderRegionAssessment(body, FACTS)
    expect(body.textContent).toContain('Potenzielle Marktlücke')
    expect(body.textContent).toContain('KI-Einschätzung für diese Region wird erstellt')
    expect(body.getAttribute('aria-busy')).toBe('true')

    antworten(KI)
    await expect(fertig).resolves.toBe('ki')
    expect(body.textContent).toContain('Weinbaubetriebe brauchen Schmalspurtraktoren.')
    expect(body.textContent).toContain('KI-generiert')
    expect(body.textContent).toContain('Kultur Weinbau: 312,5 ha')
    expect(body.querySelector('.konfidenz-stufe strong')?.textContent).toBe('mittel')
    expect(body.textContent).toContain('John Deere 5GF')
    expect(body.textContent).toContain('Zuerst prüfen: Hangneigung der Rebflächen prüfen.')
    expect(body.textContent).not.toContain('Potenzielle Marktlücke')
    expect(body.hasAttribute('aria-busy')).toBe(false)
  })

  it('ohne KI bleibt die regelbasierte Einschätzung ohne KI-Kennzeichnung', async () => {
    antwort = () => Promise.reject(new Error('KI-Einschätzung ist ausgeschaltet'))
    const body = document.createElement('div')

    await expect(renderRegionAssessment(body, FACTS)).resolves.toBe('regeln')
    expect(body.textContent).toContain('Potenzielle Marktlücke')
    expect(body.textContent).toContain('Regelbasierte Einschätzung')
    expect(body.querySelector('.ki-hinweis')).toBeNull()
  })
})

describe('renderRegionAssessmentCompact', () => {
  it('zeigt Potenzial und Hypothese mit KI-Kennzeichnung', async () => {
    antwort = () => Promise.resolve(KI)
    const body = document.createElement('div')

    await expect(renderRegionAssessmentCompact(body, () => Promise.resolve(FACTS))).resolves.toBe('ki')
    expect(body.textContent).toContain('Potenzial hoch')
    expect(body.textContent).toContain('Weinbaubetriebe brauchen Schmalspurtraktoren.')
    expect(body.textContent).toContain('KI-generiert')
    expect(body.textContent).not.toContain('Weinbaubetriebe gezielt ansprechen.')
    expect(body.textContent).toContain('Ersatz: 6M · Neukunden: 5GF')
    expect(body.textContent).not.toContain('Passt zur Hypothese Schmalspurbedarf.')
  })

  it('ohne KI oder ohne Regionaldaten nur ein Hinweis', async () => {
    antwort = () => Promise.reject(new Error('aus'))
    const body = document.createElement('div')
    await expect(renderRegionAssessmentCompact(body, () => Promise.resolve(FACTS))).resolves.toBe('regeln')
    expect(body.textContent).toContain('nicht verfügbar')
    expect(body.querySelector('.ki-hinweis')).toBeNull()

    await expect(
      renderRegionAssessmentCompact(body, () => Promise.reject(new Error('geo')))
    ).resolves.toBe('regeln')
  })
})
