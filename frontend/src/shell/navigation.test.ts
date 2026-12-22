import { describe, expect, it } from 'vitest'
import { NAV, inMode, istKartenHash, kartenReiter, liegtAufKarte, menueEintrag, viewFromHash } from './navigation'

describe('Navigation mit einer Karte (#194)', () => {
  it('hat je Rolle genau einen Karteneintrag in der Seitenleiste', () => {
    for (const mode of ['sales', 'dealer'] as const) {
      const eintraege = NAV.filter((n) => n.mode === mode && !n.nurReiter)
      expect(eintraege.filter((n) => n.label === 'Karte')).toHaveLength(1)
      expect(eintraege.map((n) => n.id)).not.toContain('cockpit')
      expect(eintraege.map((n) => n.id)).not.toContain('lagebild')
    }
  })

  it('unterstützt alle alten Adressen weiter', () => {
    for (const id of ['cockpit', 'karte', 'leads', 'lagebild', 'strategie', 'erreichbarkeit'] as const) {
      expect(viewFromHash(`#/${id}`)).toBe(id)
      expect(liegtAufKarte(id)).toBe(true)
    }
    expect(viewFromHash('#/mitteilungen')).toBe('mitteilungen')
    expect(viewFromHash('#/standort')).toBe('erreichbarkeit')
    expect(viewFromHash('#erfassung')).toBe('leads')
    expect(viewFromHash('#/gibtsnicht')).toBeNull()
  })

  it('erkennt Adressen mit Karte', () => {
    expect(istKartenHash('#/strategie')).toBe(true)
    expect(istKartenHash('#/karte')).toBe(true)
    expect(istKartenHash('#/tour')).toBe(false)
    expect(istKartenHash('#/mitteilungen')).toBe(false)
    expect(istKartenHash('')).toBe(false)
  })

  it('zeigt die Reiter der Rolle, „Nur Karte“ zuletzt', () => {
    expect(kartenReiter('sales', 'cockpit').map((n) => n.reiter)).toEqual([
      'Mein Gebiet', 'Leads & Kunden', 'Nur Karte'
    ])
    expect(kartenReiter('dealer', 'lagebild').map((n) => n.reiter)).toEqual([
      'Lagebild', 'Erreichbarkeit & Standorte', 'Nur Karte'
    ])
  })

  it('markiert in der Seitenleiste „Karte“, außer der Bereich hat einen eigenen Eintrag', () => {
    expect(menueEintrag('cockpit', 'sales')).toBe('karte')
    expect(menueEintrag('erreichbarkeit', 'dealer')).toBe('strategie')
    expect(menueEintrag('leads', 'sales')).toBe('leads')
  })

  it('öffnet Leads aus einer Mitteilung auch als Dealer neben der Karte (#192), sonst ohne Reiter', () => {
    expect(inMode('leads', 'dealer')).toBe(true)
    expect(kartenReiter('dealer', 'leads').map((n) => n.reiter)).toEqual([
      'Lagebild', 'Erreichbarkeit & Standorte', 'Leads & Kunden', 'Nur Karte'
    ])
    expect(kartenReiter('dealer', 'lagebild').map((n) => n.id)).not.toContain('leads')
    expect(menueEintrag('leads', 'dealer')).toBe('strategie')
  })
})
