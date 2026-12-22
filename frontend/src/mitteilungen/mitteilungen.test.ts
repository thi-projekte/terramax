// Tests für die gemeinsame Mitteilungsliste aus Hinweisen der Woche und neuen Leads (#191)
import { describe, expect, test, vi } from 'vitest'
import { ALERT_WEEKLY, LEAD_CAPTURED, type Notification } from '../api/notificationApi'
import type { Lead } from '../api/terramaxApi'

vi.mock('../keycloak', () => ({ default: { tokenParsed: undefined } }))

const { mitteilungenAus } = await import('./mitteilungen')

function lead(id: string, customerId: number, actor: string, time: string): Notification {
  return { id, type: LEAD_CAPTURED, time, subject: null, actor, data: { customerId }, read: false, archived: false }
}

function hinweis(alertId: string, customerId: number, deliveredOn: string, placement = 'shown'): Notification {
  return {
    id: `alert:D-100:${deliveredOn}:${alertId}`,
    type: ALERT_WEEKLY,
    time: `${deliveredOn}T05:00:00Z`,
    subject: alertId,
    actor: null,
    data: { deliveredOn, id: alertId, kind: 'follow_up', customerId, customerName: 'Hof Huber', placement },
    read: false,
    archived: false,
  }
}

describe('mitteilungenAus', () => {
  test('Leads und Hinweise werden eine Liste, je mit ihrer Art', () => {
    const liste = mitteilungenAus(
      [lead('l1', 7, 'sam', '2026-12-22T10:00:00Z'), hinweis('follow_up-3', 3, '2026-12-21')],
      [{ customerId: 7, name: 'Test Hof' } as Lead],
      'dana',
    )
    expect(liste.map((m) => m.art)).toEqual(['lead', 'hinweis'])
    expect(liste[0]).toMatchObject({ art: 'lead', customerId: 7, ungelesen: true })
    expect(liste[0].art === 'lead' && liste[0].lead?.name).toBe('Test Hof')
  })

  test('nur die Hinweise der neuesten Woche', () => {
    const liste = mitteilungenAus(
      [hinweis('follow_up-3', 3, '2026-12-14'), hinweis('skipped_visit-4', 4, '2026-12-21')],
      [],
      'dana',
    )
    expect(liste.map((m) => m.customerId)).toEqual([4])
  })

  test('eigene Leads stehen nicht in den Mitteilungen', () => {
    const liste = mitteilungenAus([lead('l1', 7, 'dana', '2026-12-22T10:00:00Z')], [], 'dana')
    expect(liste).toEqual([])
  })

  test('Hinweis: Platz und Zustelltag getrennt vom Hinweis selbst', () => {
    const [m] = mitteilungenAus([hinweis('long_unvisited-5', 5, '2026-12-21', 'more')], [], 'dana')
    expect(m.art).toBe('hinweis')
    if (m.art !== 'hinweis') return
    expect(m.placement).toBe('more')
    expect(m.deliveredOn).toBe('2026-12-21')
    expect(m.alert.customerName).toBe('Hof Huber')
    expect(m.alert).not.toHaveProperty('deliveredOn')
    expect(m.alert).not.toHaveProperty('placement')
  })
})
