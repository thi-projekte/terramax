import { describe, expect, it } from 'vitest'
import { ebeneFuerBetrieb } from './fokusEbene'

describe('ebeneFuerBetrieb', () => {
  it('Hinweis der Glocke zu einem offenen Lead → Leads', () => {
    expect(ebeneFuerBetrieb({ lead: true })).toBe('leads')
  })

  it('Hinweis zu einem Kunden: nicht in der Kunden-Ebene → keine Ebene', () => {
    expect(ebeneFuerBetrieb({ lead: false })).toBeUndefined()
    expect(ebeneFuerBetrieb({ lead: false, status: 'CUSTOMER' }, false)).toBeUndefined()
  })

  it('Kunde, der in der Kunden-Ebene vorkommt → Kunden', () => {
    expect(ebeneFuerBetrieb({ lead: false }, true)).toBe('customers')
  })

  it.each([
    ['LEAD', 'leads'],
    ['QUALIFIED', 'leads'],
    ['LOST', 'leadsLost'],
    ['CUSTOMER', undefined]
  ] as const)('Status %s → %s', (status, ebene) => {
    expect(ebeneFuerBetrieb({ lead: status !== 'CUSTOMER', status })).toBe(ebene)
  })

  it('der genaue Status hat Vorrang vor lead', () => {
    expect(ebeneFuerBetrieb({ lead: true, status: 'LOST' })).toBe('leadsLost')
    expect(ebeneFuerBetrieb({ lead: false, status: 'QUALIFIED' })).toBe('leads')
    expect(ebeneFuerBetrieb({ lead: true, status: null })).toBe('leads')
  })
})
