import {
  basisVon,
  halteAusTour,
  hatKoordinaten,
  gleicheReihenfolge,
  laengeKm,
  optimieren,
  summe,
  type Basis,
  type RouteHalt,
} from '../tour/route'

import {
  getTour,
  getMyDealer,
} from '../api/terramaxApi'

import {
  aktuelleAufgabe,
  variablen,
} from '../tour/engineApi'

import { hasRole, ROLES } from '../roles'
import { ladeStrassenRoute } from '../tour/useFahrroute'

type Snapshot = {
  tourId: number
  taskId: string
  processInstanceId: string
  basis: Basis
  halte: RouteHalt[]
}

type RouteMetrics = {
  km: number
  minuten: number
}

export type OptimizationProposal = {
  snapshot: Snapshot
  halte: RouteHalt[]
  vorher: RouteMetrics
  nachher: RouteMetrics
  geprueft: number
  angefragt: number
  besser: boolean
}

export function istOptimierungsfrage(text: string): boolean {
  return (
    /optimier|effizienter|schnellere|kürzere/i.test(text) &&
    /tour|route|besuchsreihenfolge|besuche/i.test(text) &&
    !/\b(nicht|keine|morgen|übermorgen)\b/i.test(text)
  )
}

export async function aktuelleTour(): Promise<Snapshot> {
  if (!hasRole(ROLES.SALES_PROFESSIONAL)) {
    throw new Error('Die Sales-Rolle ist erforderlich.')
  }

  const task = await aktuelleAufgabe()

  if (task?.taskDefinitionKey !== 'Task_BesuchVorbereiten') {
    throw new Error(
      'Die Optimierung ist im Schritt „Besuch vorbereiten“ verfügbar.',
    )
  }

  const vars = await variablen(task.id)
  const tourId = Number(vars.tourId)

  if (!Number.isSafeInteger(tourId) || tourId <= 0) {
    throw new Error('Keine gültige aktive Tour gefunden.')
  }

  const tour = await getTour(tourId)

  if ((tour.status !== 'in_progress' && tour.status !== 'planned') ||
      tour.processInstanceId !== task.processInstanceId) {
    throw new Error('Keine passende laufende Tour gefunden.')
  }

  const halte = halteAusTour(tour)
    .filter((halt) => halt.status === 'OFFEN')

  if (halte.length === 0 ||
      halte[0].kundeId !== String(vars.kunde?.kundeId)) {
    throw new Error(
      'Der gespeicherte Tourenstatus stimmt nicht mit der aktuellen Aufgabe überein.',
    )
  }

  const basis = basisVon(await getMyDealer())

  if (!basis ||
      !Number.isFinite(basis.latitude) ||
      !Number.isFinite(basis.longitude)) {
    throw new Error('Der Händlerstandort ist nicht verfügbar.')
  }

  if (halte.length < 2) {
    throw new Error(
      'Es sind weniger als zwei offene Besuche vorhanden.',
    )
  }

  if (halte.length > 23 ||
      !halte.every((halt) =>
        hatKoordinaten(halt) &&
        Number.isFinite(halt.latitude) &&
        Number.isFinite(halt.longitude))) {
    throw new Error(
      'Die Tour enthält zu viele Halte oder ungültige Koordinaten.',
    )
  }

  return {
    tourId,
    taskId: task.id,
    processInstanceId: task.processInstanceId,
    basis,
    halte,
  }
}

export function routenKandidaten(
  basis: Basis,
  halte: RouteHalt[],
): RouteHalt[][] {
  const valid = halte.filter(hatKoordinaten)

  if (valid.length !== halte.length) return []

  const optimal = optimieren(basis, valid)

  const kandidaten: RouteHalt[][] = []
  const bekannt = new Set<string>()

  function add(route: RouteHalt[]) {
    const key = JSON.stringify(
      route.map((halt) => halt.kundeId),
    )

    if (!bekannt.has(key)) {
      bekannt.add(key)
      kandidaten.push(route)
    }
  }

  add(valid)
  add(optimal)
  add([...optimal].reverse())
  add([...valid].reverse())

  const weitere = []

  for (let i = 0; i < valid.length - 1; i++) {
    for (let j = i + 1; j < valid.length; j++) {
      weitere.push([
        ...valid.slice(0, i),
        ...valid.slice(i, j + 1).reverse(),
        ...valid.slice(j + 1),
      ])
    }
  }

  weitere.sort(
    (a, b) => laengeKm(basis, a) - laengeKm(basis, b),
  )

  for (const route of weitere) {
    if (kandidaten.length >= 6) break
    add(route)
  }

  return kandidaten.slice(0, 6)
}

export function istBesser(
  kandidat: RouteMetrics,
  bisher: RouteMetrics,
): boolean {
  return (
    kandidat.minuten < bisher.minuten ||
    (
      kandidat.minuten === bisher.minuten &&
      kandidat.km < bisher.km - 1
    )
  )
}

export function gleicherStand(
  a: Snapshot,
  b: Snapshot,
): boolean {
  return (
    a.taskId === b.taskId &&
    a.tourId === b.tourId &&
    a.processInstanceId === b.processInstanceId &&
    a.basis.latitude === b.basis.latitude &&
    a.basis.longitude === b.basis.longitude &&
    gleicheReihenfolge(a.halte, b.halte) &&
    a.halte.every((halt, i) =>
      halt.latitude === b.halte[i].latitude &&
      halt.longitude === b.halte[i].longitude)
  )
}

export async function optimiereTour():
  Promise<OptimizationProposal> {

  const snapshot = await aktuelleTour()

  const kandidaten = routenKandidaten(
    snapshot.basis,
    snapshot.halte,
  )

  const ergebnisse = await Promise.all(
    kandidaten.map(async (halte) => {
      const route = await ladeStrassenRoute(
        snapshot.basis,
        halte,
      )

      return route
        ? { halte, metrics: summe(route.etappen) }
        : null
    }),
  )

  const original = ergebnisse[0]

  if (!original) {
    throw new Error(
      'Die bisherige Straßenroute konnte nicht berechnet werden.',
    )
  }

  let beste = original
  let geprueft = 0

  for (const kandidat of ergebnisse) {
    if (!kandidat) continue

    geprueft++

    if (istBesser(kandidat.metrics, beste.metrics)) {
      beste = kandidat
    }
  }

  if (geprueft < 2) {
    throw new Error(
      'Es konnte keine alternative Straßenroute berechnet werden.',
    )
  }

  return {
    snapshot,
    halte: beste.halte,
    vorher: original.metrics,
    nachher: beste.metrics,
    geprueft,
    angefragt: kandidaten.length,
    besser: istBesser(beste.metrics, original.metrics),
  }
}
