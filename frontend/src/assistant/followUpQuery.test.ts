import { describe, expect, it, vi } from 'vitest'

vi.mock('../api/followUpApi', () => ({
  getFollowUpTasks: vi.fn(),
}))

import type { FollowUpTask } from '../api/followUpApi'

import {
  filterAufgaben,
  parseAufgabenFilter,
  erledigungsId,
  istAufgabenAbfrage,
} from './followUpQuery'

const heute = '2026-12-20'

function task(
  id: number,
  dueOn: string | null,
  status: FollowUpTask['status'] = 'OPEN',
  customerName = 'Testbetrieb 05 (fiktiv)',
): FollowUpTask {
  return {
    id,
    protocolId: 1,
    customerId: 5,
    customerName,
    title: `Aufgabe ${id}`,
    dueOn,
    status,
    createdAt: '2026-12-18T10:00:00Z',
    completedAt: null,
  }
}

const tasks = [
  task(1, '2026-12-19'),
  task(2, '2026-12-20'),
  task(3, '2026-12-21'),
  task(4, '2026-12-23'),
  task(5, '2026-12-20', 'COMPLETED'),
  task(6, null),
  task(7, '2026-12-28', 'OPEN', 'Testbetrieb 02'),
]

function ids(question: string) {
  return filterAufgaben(
    tasks,
    parseAufgabenFilter(question),
    heute,
  ).map((row) => row.id)
}

describe('KI-Folgeaufgaben', () => {
  it('filtert heute fällige offene Aufgaben', () => {
    expect(ids('Welche Aufgaben sind heute fällig?'))
      .toEqual([2])
  })

  it('filtert morgen fällige Aufgaben', () => {
    expect(ids('Welche Aufgaben sind morgen fällig?'))
      .toEqual([3])
  })

  it('filtert überfällige Aufgaben', () => {
    expect(ids('Welche Aufgaben sind überfällig?'))
      .toEqual([1])
  })

  it('verwendet Montag bis Sonntag als Kalenderwoche', () => {
    expect(ids('Welche Aufgaben sind diese Woche fällig?'))
      .toEqual([1, 2])
  })

  it('filtert die nächste Kalenderwoche', () => {
    expect(ids('Welche Aufgaben sind nächste Woche fällig?'))
      .toEqual([3, 4])
  })

  it('zeigt erledigte Aufgaben', () => {
    expect(ids('Zeige mir meine erledigten Aufgaben.'))
      .toEqual([5])
  })

  it('zeigt noch nicht erledigte Aufgaben', () => {
    expect(ids('Welche Aufgaben sind noch nicht erledigt?'))
      .toEqual([1, 2, 3, 4, 7, 6])
  })

  it('filtert nach Kundenname', () => {
    expect(ids('Welche Aufgaben habe ich für Testbetrieb 05?'))
      .toEqual([1, 2, 3, 4, 6])
  })

  it('erkennt natürliche Abfragen ohne das Wort Aufgabe', () => {
    expect(istAufgabenAbfrage(
      'Was muss ich diese Woche erledigen?',
    )).toBe(true)
  })

  it('erkennt eindeutige Aufgaben-IDs', () => {
    expect(erledigungsId(
      'Markiere Aufgabe A-1 als erledigt.',
    )).toBe(1)
  })

  it('akzeptiert keine Mehrdeutigkeit oder Negation', () => {
    expect(erledigungsId(
      'Markiere Aufgabe A-1 und A-2 als erledigt.',
    )).toBeNull()

    expect(erledigungsId(
      'Markiere Aufgabe A-1 nicht als erledigt.',
    )).toBeNull()
  })
})
