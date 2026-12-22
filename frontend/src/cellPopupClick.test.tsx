import { render, waitFor } from '@testing-library/react'
import type { Feature, Polygon } from 'geojson'
import type { Map as MapboxMap } from 'mapbox-gl'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AustriaMap from './AustriaMap'
import { addCellColourLayer } from './cellColourLayer'
import { addCustomerPopups } from './customerPopups'
import { addLeadLayer } from './leadLayer'
import { fetchLocations, type LocationCollection } from './locationLayer'
import { fakeMap } from './test/fakeMap'

// Klick auf eine H3-Zelle: Liegt dort ein Punkt, öffnet nur dessen Popup, sonst das der Zelle. Getestet werden die
// echten Klick-Handler; Mapbox und die Backends sind ersetzt.

const state = vi.hoisted(() => ({ popups: [] as string[], map: undefined as unknown }))

vi.mock('mapbox-gl', () => ({
  default: {
    Map: vi.fn(function () {
      return state.map
    }),
    NavigationControl: vi.fn(),
    Popup: class {
      private text = ''
      setLngLat() {
        return this
      }
      setDOMContent(node: HTMLElement) {
        this.text = node.textContent ?? ''
        return this
      }
      setText(text: string) {
        this.text = text
        return this
      }
      addTo() {
        state.popups.push(this.text)
        return this
      }
    }
  }
}))

const H3 = '861e16077ffffff'
const polygon: Polygon = { type: 'Polygon', coordinates: [[[13.5, 46.8], [13.6, 46.7], [13.7, 46.8], [13.5, 46.8]]] }
const cell: Feature<Polygon> = { type: 'Feature', properties: { h3Index: H3 }, geometry: polygon }

vi.mock('./geoLayer', () => ({
  fetchGeoCells: vi.fn(async () => ({ type: 'FeatureCollection', features: [cell] }))
}))
vi.mock('./regionalPotential', () => ({
  loadRegionalAgriculture: vi.fn(async () => ({ cells: [], farmland: new Map([[H3, 12]]), scores: new Map([[H3, 50]]) }))
}))
vi.mock('./potentialLayer', () => ({
  computePotential: vi.fn(async () => ({
    farmland: new Map([[H3, 12]]),
    scoresByCell: new Map(),
    customerCells: new Set(),
    territoryCells: new Set(),
    coverageByCell: new Map(),
    rankByCell: new Map(),
    highlights: [],
    outlets: []
  }))
}))
vi.mock('./contextualPotential', () => ({ contextualPotential: () => ({ highlights: [] }) }))
vi.mock('./locationLayer', async (original) => ({
  ...(await original<typeof import('./locationLayer')>()),
  // Fahrzeitzonen (Ticket #19) laden nur im Test dafür, sonst bleibt die Anfrage offen
  fetchLocations: vi.fn(() => new Promise(() => {})),
  loadLocationLayers: vi.fn(async () => {})
}))
vi.mock('./IsochroneLayer', () => ({
  getIsochrone: vi.fn(async () => ({ type: 'FeatureCollection', features: [] }))
}))
vi.mock('./api/terramaxApi', () => ({
  getLeads: vi.fn(async () => [
    { customerId: 7, name: 'Lead Huber', status: 'LEAD', latitude: 48, longitude: 14 },
    { customerId: 8, name: 'Lead Maier', status: 'LOST', latitude: 48, longitude: 14 }
  ])
}))
vi.mock('./territoryLayers', async (original) => ({
  ...(await original<typeof import('./territoryLayers')>()),
  addTerritoryLayers: vi.fn(async () => {})
}))
vi.mock('./whiteSpotLayers', async (original) => ({
  ...(await original<typeof import('./whiteSpotLayers')>()),
  addWhiteSpotLayers: vi.fn(async () => {})
}))
vi.mock('./customerLayers', async (original) => ({
  ...(await original<typeof import('./customerLayers')>()),
  addCustomerLayers: vi.fn(async () => {})
}))
vi.mock('./kartenmenue/Kartenmenue', () => ({ default: () => null }))

const POINT_LAYERS = ['customers-circles', 'leads-circles', 'leads-lost-circles', 'locations-john_deere-points']

/** Karte mit allem, was die Handler und AustriaMap beim Laden brauchen */
function setup(layerIds: string[], whiteSpots: 'visible' | 'none') {
  const helper = fakeMap([...layerIds, 'white-spots-fill', ...POINT_LAYERS], { 'white-spots-fill': whiteSpots })
  const map = Object.assign(helper.fake, {
    addSource: vi.fn(),
    getSource: vi.fn(),
    addLayer: vi.fn((layer: { id: string }) => helper.addLayer(layer.id)),
    getStyle: vi.fn(),
    addControl: vi.fn(),
    setPaintProperty: vi.fn(),
    setCooperativeGestures: vi.fn(),
    getCanvas: () => document.createElement('canvas'),
    getContainer: () => document.createElement('div'),
    once: vi.fn(),
    flyTo: vi.fn(),
    resize: vi.fn(),
    remove: vi.fn()
  })
  return { ...helper, map: map as unknown as MapboxMap }
}

const clickEvent = (properties: object, geometry: object = polygon) => ({
  point: { x: 100, y: 100 },
  lngLat: { lng: 13.6, lat: 46.8 },
  features: [{ properties, geometry }]
})

/** Lässt auch verzögert geöffnete Popups (setTimeout 0) aufgehen */
const settle = () => new Promise((resolve) => setTimeout(resolve, 5))

beforeEach(() => {
  state.popups = []
  vi.stubEnv('VITE_MAPBOX_TOKEN', 'test')
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Hektar-Popup (h3-fill)', () => {
  async function loadedMap() {
    const helper = setup([], 'none')
    state.map = helper.map
    render(<AustriaMap />)
    helper.fire('load')
    await waitFor(() => expect(helper.fake.on).toHaveBeenCalledWith('click', 'h3-fill', expect.any(Function)))
    return helper
  }

  it('Zelle ohne Punkt: Popup wie bisher', async () => {
    const { fire } = await loadedMap()
    fire('click:h3-fill', clickEvent({ h3Index: H3, acker_ha: 12 }))
    await settle()
    expect(state.popups).toHaveLength(1)
    expect(state.popups[0]).toContain('H3-Zelle – Resolution 6')
  })

  it.each(POINT_LAYERS)('Punkt aus %s auf der Zelle: kein Popup', async (layer) => {
    const { fire, place } = await loadedMap()
    place(layer, 100, 100)
    fire('click:h3-fill', clickEvent({ h3Index: H3, acker_ha: 12 }))
    await settle()
    expect(state.popups).toEqual([])
  })
})

describe('Zellstatus-Popup (cell-colours-fill, Marktlücken an)', () => {
  async function loadedMap() {
    const helper = setup([], 'visible')
    await addCellColourLayer(helper.map, [cell], null)
    return helper
  }

  it('Zelle ohne Punkt: Popup wie bisher', async () => {
    const { fire } = await loadedMap()
    fire('click:cell-colours-fill', clickEvent({ h3Index: H3, hectares: 12 }))
    await settle()
    expect(state.popups).toHaveLength(1)
    expect(state.popups[0]).toContain('Regionales Marktpotenzial')
  })

  it.each(POINT_LAYERS)('Punkt aus %s auf der Zelle: kein Popup', async (layer) => {
    const { fire, place } = await loadedMap()
    place(layer, 100, 100)
    fire('click:cell-colours-fill', clickEvent({ h3Index: H3, hectares: 12 }))
    await settle()
    expect(state.popups).toEqual([])
  })
})

describe('Standort der Fahrzeitberechnung (ticket19-sites-points)', () => {
  const site: LocationCollection = {
    type: 'FeatureCollection',
    features: [{
      type: 'Feature',
      properties: { id: 'JD1', name: 'John Deere Test', category: 'john_deere' },
      geometry: { type: 'Point', coordinates: [14, 48] }
    }]
  }

  async function loadedMap() {
    vi.mocked(fetchLocations).mockResolvedValueOnce(site)
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })))
    const helper = setup([], 'none')
    state.map = helper.map
    render(<AustriaMap />)
    helper.fire('load')
    await waitFor(() =>
      expect(helper.fake.on).toHaveBeenCalledWith('click', 'ticket19-sites-points', expect.any(Function))
    )
    return helper
  }

  it.each(['locations-john_deere-points', 'locations-john_deere-clusters'])(
    'Standort aus %s an derselben Stelle: kein eigenes Popup',
    async (layer) => {
      const { fire, place, addLayer } = await loadedMap()
      addLayer(layer)
      place(layer, 100, 100)
      fire('click:ticket19-sites-points', clickEvent({ name: 'John Deere Test' }))
      expect(state.popups).toEqual([])
    }
  )

  it('ohne Standort an der Stelle: Popup mit dem Namen wie bisher', async () => {
    const { fire } = await loadedMap()
    fire('click:ticket19-sites-points', clickEvent({ name: 'John Deere Test' }))
    expect(state.popups).toEqual(['John Deere Test'])
  })
})

describe('Popup des Punkts öffnet sofort', () => {
  const point = { type: 'Point', coordinates: [14, 48] }

  it('Kunde', () => {
    const { map, fire } = setup([], 'none')
    addCustomerPopups(map)
    fire('click:customers-circles', clickEvent({ id: 'MOCK-015', name: 'Testbetrieb 15 (fiktiv)' }, point))
    expect(state.popups).toHaveLength(1)
    expect(state.popups[0]).toContain('Testbetrieb 15 (fiktiv)')
  })

  it.each([
    ['leads-circles', 7, 'Lead Huber'],
    ['leads-lost-circles', 8, 'Lead Maier']
  ])('Lead aus %s', async (layer, customerId, name) => {
    const { map, fire } = setup([], 'none')
    await addLeadLayer(map)
    fire(`click:${layer}`, clickEvent({ customerId }, point))
    expect(state.popups).toHaveLength(1)
    expect(state.popups[0]).toContain(name)
  })
})
