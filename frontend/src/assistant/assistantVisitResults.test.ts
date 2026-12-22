import { describe, expect, it } from 'vitest'
import { assistantRoute } from './assistantRoute'

const customers = [
  { customerId: 2, position: 2, name: 'Hof B', status: 'UEBERSPRUNGEN', skipReason: 'Nicht erreichbar', latitude: 48, longitude: 15 },
  { customerId: 1, position: 1, name: 'Hof A', status: 'DOKUMENTIERT', latitude: 47, longitude: 16 },
  { customerId: 3, position: 3, name: 'Hof C', status: 'OFFEN', latitude: null, longitude: null },
]

describe('visit_results', () => {
  it('preserves actual visit statuses, order, reasons and protocol IDs', () => {
    const route = assistantRoute('visit_results', {
      customers, tourDate: '2026-12-19',
      overview: { besuche: [{ kundeId: 1, protokollIds: [7] }] },
    })
    expect(route?.art).toBe('historie')
    expect(route?.halte.map(h => h.status)).toEqual(['DOKUMENTIERT', 'UEBERSPRUNGEN', 'OFFEN'])
    expect(route?.halte.map(h => h.kundeId)).toEqual(['1', '2', '3'])
    expect(route?.halte[0].resultNote).toContain('Protokolle: 7')
    expect(route?.halte[1].resultNote).toContain('Nicht erreichbar')
    expect(route?.halte[2].resultNote).toContain('Keine Kartenkoordinaten')
  })

  it('keeps results without map coordinates available', () => {
    expect(assistantRoute('visit_results', { customers: [customers[2]] })?.halte).toHaveLength(1)
  })

  it('does not present an unknown status as an actual visit result', () => {
    expect(assistantRoute('visit_results', { customers: [{ ...customers[0], status: 'unknown' }] })).toBeNull()
  })

  it('keeps planned-tour previews focused on open stops', () => {
    const route = assistantRoute('tour_details', {
      status: 'in_progress',
      customers: [...customers.slice(0, 2), { ...customers[2], latitude: 48, longitude: 15 }],
    })
    expect(route?.halte.map(h => h.kundeId)).toEqual(['3'])
  })
})
