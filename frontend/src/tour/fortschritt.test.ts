// Tests für die Navigation der Besuchstour (#180)
import { describe, expect, test } from 'vitest'
import type { Protocol } from '../api/terramaxApi'
import type { Kunde } from './engineApi'
import {
  besuchStand,
  nachHinten,
  offeneBesuche,
  protokollFuer,
  schrittStaende,
  umsortierbar,
  vorheriger,
  vorziehen,
  zaehlen,
  zeigbar,
} from './fortschritt'

const kunde = (kundeId: string, status?: Kunde['status']): Kunde => ({
  position: Number(kundeId),
  kundeId,
  name: `Testbetrieb ${kundeId}`,
  ort: 'St. Pölten',
  latitude: null,
  longitude: null,
  letzterBesuch: null,
  entfernungKm: null,
  status,
})

describe('schrittStaende', () => {
  test('Schritte vor dem aktuellen sind erledigt, danach offen', () => {
    expect(schrittStaende('Task_SprachnotizAufnehmen').map((s) => s.stand)).toEqual(['erledigt', 'erledigt', 'aktuell', 'offen'])
  })

  test('außerhalb eines Besuchs gibt es keinen Stepper', () => {
    expect(schrittStaende('Task_BesuchsplanPruefen')).toEqual([])
    expect(schrittStaende('Task_TourAbschliessen')).toEqual([])
    expect(schrittStaende('start')).toEqual([])
  })
})

describe('zeigbar', () => {
  test('erledigte Schritte des laufenden Besuchs lassen sich nachlesen', () => {
    expect(zeigbar('Task_BesuchVorbereiten', 'Task_ProtokollPruefen')).toBe(true)
    expect(zeigbar('Task_SprachnotizAufnehmen', 'Task_ProtokollPruefen')).toBe(true)
  })

  test('der aktuelle und spätere Schritte nicht', () => {
    expect(zeigbar('Task_SprachnotizAufnehmen', 'Task_SprachnotizAufnehmen')).toBe(false)
    expect(zeigbar('Task_ProtokollPruefen', 'Task_BesuchDurchfuehren')).toBe(false)
  })

  test.each(['uebersicht', 'abbrechen'] as const)('%s nur während eines Besuchs', (ansicht) => {
    expect(zeigbar(ansicht, 'Task_BesuchVorbereiten')).toBe(true)
    expect(zeigbar(ansicht, 'Task_ProtokollPruefen')).toBe(true)
    expect(zeigbar(ansicht, 'Task_BesuchsplanPruefen')).toBe(false)
    expect(zeigbar(ansicht, 'Task_TourAbschliessen')).toBe(false)
  })
})

describe('vorheriger', () => {
  test('geht einen Schritt zurück, vom ersten Schritt zur Übersicht', () => {
    expect(vorheriger('Task_ProtokollPruefen')).toBe('Task_SprachnotizAufnehmen')
    expect(vorheriger('Task_BesuchDurchfuehren')).toBe('Task_BesuchVorbereiten')
    expect(vorheriger('Task_BesuchVorbereiten')).toBe('uebersicht')
  })

  test('vor Übersicht, Plan und Abschluss gibt es in der Tour nichts', () => {
    expect(vorheriger('uebersicht')).toBe(null)
    expect(vorheriger('Task_BesuchsplanPruefen')).toBe(null)
    expect(vorheriger('Task_TourAbschliessen')).toBe(null)
    expect(vorheriger('start')).toBe(null)
  })
})

describe('besuchStand und zaehlen', () => {
  const plan = [kunde('1', 'DOKUMENTIERT'), kunde('2', 'UEBERSPRUNGEN'), kunde('3', 'OFFEN'), kunde('4', 'OFFEN')]

  test('Stand aus TerraMax, der laufende Besuch ist "aktuell"', () => {
    expect(plan.map((k) => besuchStand(k, '3'))).toEqual(['dokumentiert', 'uebersprungen', 'aktuell', 'offen'])
  })

  test('ohne Status (ältere Engine) gilt ein Besuch als offen', () => {
    expect(besuchStand(kunde('5'), '3')).toBe('offen')
  })

  test('zählt dokumentierte und übersprungene Besuche als erledigt', () => {
    expect(zaehlen(plan)).toEqual({ dokumentiert: 1, uebersprungen: 1, erledigt: 2, gesamt: 4 })
    expect(zaehlen([])).toEqual({ dokumentiert: 0, uebersprungen: 0, erledigt: 0, gesamt: 0 })
  })
})

describe('Reihenfolge während der Tour', () => {
  const plan = [kunde('7', 'DOKUMENTIERT'), kunde('3', 'OFFEN'), kunde('1', 'OFFEN'), kunde('2', 'OFFEN')]
  const offene = offeneBesuche(plan, '3')

  test('offen sind der aktuelle Besuch und alle danach', () => {
    expect(offene).toEqual(['3', '1', '2'])
    expect(offeneBesuche(plan, undefined)).toEqual([])
  })

  test('vorziehen setzt einen Besuch an den Anfang, die anderen bleiben in ihrer Reihenfolge', () => {
    expect(vorziehen(offene, '2')).toEqual(['2', '3', '1'])
  })

  test('später besuchen setzt den aktuellen Besuch ans Ende', () => {
    expect(nachHinten(offene)).toEqual(['1', '2', '3'])
    expect(nachHinten(['3'])).toEqual(['3'])
  })

  test('geht nur, bevor der Besuch begonnen hat', () => {
    expect(umsortierbar('Task_BesuchVorbereiten')).toBe(true)
    expect(umsortierbar('Task_BesuchDurchfuehren')).toBe(false)
    expect(umsortierbar('Task_ProtokollPruefen')).toBe(false)
  })
})

describe('protokollFuer', () => {
  const protokoll = (id: number, customerId: number): Protocol => ({
    id,
    tourId: 7,
    customerId,
    contactPerson: null,
    topics: [],
    outcome: null,
    nextSteps: [],
    followUpDate: null,
    transcript: null,
    createdBy: null,
    createdAt: null,
  })
  const protokolle = [protokoll(1, 4), protokoll(2, 1), protokoll(3, 4)]

  test('nimmt die IDs aus der Tourübersicht der Engine', () => {
    expect(protokollFuer(protokolle, '4', [1])?.id).toBe(1)
  })

  test('ohne IDs das zuletzt gespeicherte Protokoll des Kunden', () => {
    expect(protokollFuer(protokolle, '4')?.id).toBe(3)
    expect(protokollFuer(protokolle, '1')?.id).toBe(2)
  })

  test('kein Protokoll für Kunden ohne Protokoll', () => {
    expect(protokollFuer(protokolle, '9')).toBe(undefined)
  })
})
