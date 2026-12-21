import type { Map as MapboxMap, Point } from 'mapbox-gl'
import { describe, expect, it } from 'vitest'
import { CLICKABLE_POINT_LAYER_IDS, getClickablePointAt } from './pointPriority'
import { fakeMap } from './test/fakeMap'

const at = { x: 100, y: 100 } as Point

function setup(...args: Parameters<typeof fakeMap>) {
  const helper = fakeMap(...args)
  return { ...helper, map: helper.fake as unknown as MapboxMap }
}

describe('getClickablePointAt', () => {
  it.each([
    ['Kunden', 'customers-circles'],
    ['Leads', 'leads-circles'],
    ['verlorene Leads', 'leads-lost-circles'],
    ['Wettbewerber', 'locations-competitor-points'],
    ['Mehrmarken-Händler', 'locations-mixed_competitor-points'],
    ['John-Deere-Standorte', 'locations-john_deere-points'],
    ['Standort-Cluster', 'locations-competitor-clusters'],
    ['Standorte der Fahrzeitberechnung', 'ticket19-sites-points'],
    ['Kunden der Fahrzeitberechnung', 'ticket19-customer-points']
  ])('findet %s', (_name, id) => {
    const { map, place } = setup(['h3-fill', ...CLICKABLE_POINT_LAYER_IDS])
    place(id, 100, 100)
    expect(getClickablePointAt(map, at)?.layer?.id).toBe(id)
  })

  it('fragt nur Layer ab, die existieren und sichtbar sind', () => {
    const { map, fake, place } = setup(['customers-circles', 'leads-circles', 'leads-lost-circles'], {
      'leads-circles': 'visible',
      'leads-lost-circles': 'none'
    })
    place('leads-lost-circles', 100, 100)
    expect(getClickablePointAt(map, at)).toBeUndefined()
    expect(fake.queryRenderedFeatures.mock.calls[0][1]).toEqual({ layers: ['customers-circles', 'leads-circles'] })
  })

  it('ohne passenden Layer: keine Abfrage', () => {
    const { map, fake } = setup(['h3-fill', 'customers-circles'], { 'customers-circles': 'none' })
    expect(getClickablePointAt(map, at)).toBeUndefined()
    expect(fake.queryRenderedFeatures).not.toHaveBeenCalled()
  })

  it('kein Punkt unter dem Cursor: undefined', () => {
    const { map, place } = setup(['h3-fill', 'customers-circles'])
    place('h3-fill', 100, 100)
    expect(getClickablePointAt(map, at)).toBeUndefined()
  })

  it('fragt nur den exakten Klickpunkt ab, ohne Toleranz', () => {
    const { map, fake, place } = setup(['customers-circles'])
    place('customers-circles', 101, 100)
    expect(getClickablePointAt(map, at)).toBeUndefined()
    expect(fake.queryRenderedFeatures.mock.calls[0][0]).toEqual({ x: 100, y: 100 })
  })
})
