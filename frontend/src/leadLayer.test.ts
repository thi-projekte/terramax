import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Lead } from './api/terramaxApi'
import { refreshLeadLayer } from './leadLayer'

const getLeads = vi.hoisted(() => vi.fn())
vi.mock('./api/terramaxApi', () => ({ getLeads }))

const lead = (customerId: number, latitude: number | null) =>
  ({ customerId, name: `Hof ${customerId}`, status: 'LEAD', latitude, longitude: latitude && 15 }) as Lead

function karte(mitEbene = true) {
  const setData = vi.fn()
  return { setData, map: { getSource: () => (mitEbene ? { setData } : undefined) } as unknown as Parameters<typeof refreshLeadLayer>[0] }
}

describe('refreshLeadLayer (#194)', () => {
  beforeEach(() => {
    getLeads.mockReset()
  })

  it('zeigt neue Leads auf der bestehenden Karte und zählt die ohne Adresse', async () => {
    getLeads.mockResolvedValue([lead(1, 48), lead(2, null)])
    const { map, setData } = karte()
    expect(await refreshLeadLayer(map)).toEqual({ ohneKoordinaten: 1 })
    expect(setData.mock.lastCall?.[0].features).toHaveLength(1)
  })

  it('macht nichts, solange die Ebene fehlt oder der Aufruf überholt ist', async () => {
    getLeads.mockResolvedValue([lead(1, 48)])
    expect(await refreshLeadLayer(karte(false).map)).toBeNull()
    expect(getLeads).not.toHaveBeenCalled()
    const { map, setData } = karte()
    expect(await refreshLeadLayer(map, () => true)).toBeNull()
    expect(setData).not.toHaveBeenCalled()
  })

  it('behält bei einem Fehler den bisherigen Stand', async () => {
    const gemeldet = vi.spyOn(console, 'error').mockImplementation(() => {})
    getLeads.mockImplementation(async () => {
      throw new Error('offline')
    })
    const { map, setData } = karte()
    expect(await refreshLeadLayer(map)).toBeNull()
    expect(setData).not.toHaveBeenCalled()
    expect(gemeldet).toHaveBeenCalledOnce()
    gemeldet.mockRestore()
  })
})
