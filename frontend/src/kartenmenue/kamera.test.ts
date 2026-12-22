import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FOKUS_ZOOM } from '../kartenFokus'
import {
  GLOBUS,
  INTRO_KEY,
  KAMERA_KEY,
  OESTERREICH,
  introGesehen,
  kameraVon,
  loadKamera,
  merkeIntro,
  merkeKamera,
  parseKamera,
  saveKamera,
  startKamera,
  startetBeiFokus,
  type Kamera,
  type KameraMap
} from './kamera'

const wien: Kamera = { center: [16.37, 48.21], zoom: 9.5, bearing: 20, pitch: 30 }
const fokus = { latitude: 47.07, longitude: 15.44 }

/** Speicher, der bei jedem Zugriff wirft (gesperrte Cookies, privater Modus) */
const broken = {
  getItem: () => {
    throw new Error('gesperrt')
  },
  setItem: () => {
    throw new Error('voll')
  }
} as unknown as Storage

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

describe('startKamera', () => {
  it('erster Aufruf der Sitzung: Intro mit Globus, auch mit gemerktem Ausschnitt oder Fokus', () => {
    expect(startKamera(null, null, false)).toEqual({ kamera: GLOBUS, intro: true })
    expect(startKamera(fokus, wien, false)).toEqual({ kamera: GLOBUS, intro: true })
  })

  it('danach ohne Flug beim gemerkten Ausschnitt', () => {
    expect(startKamera(null, wien, true)).toEqual({ kamera: wien, intro: false })
  })

  it('ohne gemerkten Ausschnitt über Österreich', () => {
    expect(startKamera(null, null, true)).toEqual({ kamera: OESTERREICH, intro: false })
  })

  it('ein Fokus aus der Glocke hat Vorrang vor dem gemerkten Ausschnitt', () => {
    const plan = startKamera(fokus, wien, true)
    expect(plan).toEqual({ kamera: { center: [15.44, 47.07], zoom: FOKUS_ZOOM, bearing: 0, pitch: 0 }, intro: false })
    expect(startetBeiFokus(plan, fokus)).toBe(true)
  })

  it('startetBeiFokus erkennt einen anderen Fokus und das Intro', () => {
    expect(startetBeiFokus(startKamera(fokus, wien, true), { latitude: 1, longitude: 2 })).toBe(false)
    expect(startetBeiFokus(startKamera(null, wien, true), fokus)).toBe(false)
    expect(startetBeiFokus(startKamera(fokus, null, false), fokus)).toBe(false)
  })
})

describe('parseKamera', () => {
  it('liest einen gültigen Ausschnitt', () => {
    expect(parseKamera(JSON.parse(JSON.stringify(wien)))).toEqual(wien)
  })

  it.each([
    ['kein Objekt', 'x'],
    ['null', null],
    ['Array', [1, 2]],
    ['Zentrum fehlt', { zoom: 5, bearing: 0, pitch: 0 }],
    ['Zentrum mit drei Werten', { ...wien, center: [1, 2, 3] }],
    ['Längengrad außerhalb', { ...wien, center: [200, 48] }],
    ['Breitengrad als Text', { ...wien, center: [16, '48'] }],
    ['Zoom zu groß', { ...wien, zoom: 30 }],
    ['Zoom NaN', { ...wien, zoom: Number.NaN }],
    ['Neigung zu groß', { ...wien, pitch: 90 }],
    ['Drehung fehlt', { center: [16, 48], zoom: 5, pitch: 0 }]
  ])('ergibt bei %s null', (_name, value) => {
    expect(parseKamera(value)).toBeNull()
  })
})

describe('Speicher', () => {
  it('speichert und lädt den Ausschnitt unter eigenem Schlüssel', () => {
    saveKamera(wien)
    expect(JSON.parse(localStorage.getItem(KAMERA_KEY) ?? '')).toEqual(wien)
    expect(loadKamera()).toEqual(wien)
  })

  it('fehlender, kaputter oder ungültiger Wert ergibt null', () => {
    expect(loadKamera()).toBeNull()
    localStorage.setItem(KAMERA_KEY, '{kaputt')
    expect(loadKamera()).toBeNull()
    localStorage.setItem(KAMERA_KEY, JSON.stringify({ ...wien, zoom: 'weit' }))
    expect(loadKamera()).toBeNull()
  })

  it('gesperrter Speicher wirft nicht', () => {
    expect(loadKamera(broken)).toBeNull()
    expect(() => saveKamera(wien, broken)).not.toThrow()
    expect(introGesehen(broken)).toBe(false)
    expect(() => merkeIntro(broken)).not.toThrow()
  })

  it('merkt das Intro in sessionStorage, nicht in localStorage', () => {
    expect(introGesehen()).toBe(false)
    merkeIntro()
    expect(introGesehen()).toBe(true)
    expect(sessionStorage.getItem(INTRO_KEY)).toBe('1')
    expect(localStorage.getItem(INTRO_KEY)).toBeNull()
  })
})

function kameraMap(start: { lng: number; lat: number }) {
  const handlers = new Map<string, () => void>()
  const position = { ...start, zoom: 8, bearing: 10, pitch: 20 }
  const map = {
    getCenter: () => ({ lng: position.lng, lat: position.lat }),
    getZoom: () => position.zoom,
    getBearing: () => position.bearing,
    getPitch: () => position.pitch,
    on: vi.fn((event: string, handler: () => void) => handlers.set(event, handler)),
    off: vi.fn((event: string) => handlers.delete(event))
  }
  return {
    map: map as unknown as KameraMap,
    position,
    moveEnd: () => handlers.get('moveend')?.(),
    bound: () => handlers.has('moveend')
  }
}

describe('merkeKamera', () => {
  afterEach(() => vi.useRealTimers())

  it('liest den Ausschnitt und bringt den Längengrad nach dem Weiterdrehen zurück', () => {
    const { map } = kameraMap({ lng: 376.37, lat: 48.21 })
    const kamera = kameraVon(map)
    expect(kamera.center[0]).toBeCloseTo(16.37)
    expect(kamera).toMatchObject({ zoom: 8, bearing: 10, pitch: 20 })
  })

  it('speichert gebündelt erst, wenn die Karte stillsteht', () => {
    vi.useFakeTimers()
    const { map, position, moveEnd } = kameraMap({ lng: 14, lat: 47 })
    merkeKamera(map)

    moveEnd()
    vi.advanceTimersByTime(300)
    position.lng = 15
    moveEnd()
    vi.advanceTimersByTime(300)
    expect(loadKamera()).toBeNull()

    vi.advanceTimersByTime(200)
    expect(loadKamera()?.center).toEqual([15, 47])
  })

  it('Abmelden schreibt einen offenen Stand sofort und hört danach nicht mehr zu', () => {
    vi.useFakeTimers()
    const { map, moveEnd, bound } = kameraMap({ lng: 14, lat: 47 })
    const unbind = merkeKamera(map)
    moveEnd()
    unbind()
    expect(loadKamera()?.center).toEqual([14, 47])
    expect(bound()).toBe(false)

    localStorage.clear()
    unbind()
    vi.runAllTimers()
    expect(loadKamera()).toBeNull()
  })
})
