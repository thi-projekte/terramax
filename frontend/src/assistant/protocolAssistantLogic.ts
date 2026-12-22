import {
  aktuelleAufgabe,
  variablen,
  type Task,
} from '../tour/engineApi'

import {
  getTour,
  getTours,
  getTourProtocols,
} from '../api/terramaxApi'

import {
  generateProtocol,
  type VisitProtocol,
} from '../speech/protocol'

import { customerNameAtEnd, namedTranscript } from './assistantText'
import { hasRole, ROLES } from '../roles'

export type ProtocolDraft = {
  tourId: number
  customerId: number
  customerName: string
  taskId: string
  processInstanceId: string
  transcript: string
  protocol: VisitProtocol
}

export function istProtokollerstellung(text: string): boolean {
  return /^(bitte\s+)?(erstelle|schreibe|generiere|verfasse)\s+(mir\s+)?(ein\s+)?(besuchsprotokoll|protokoll)\b/i.test(
    text.trim(),
  )
}

export function istProtokollabfrage(text: string): boolean {
  const input = text.toLowerCase()

  if (
    input.includes('besuchsergebnis') ||
    input.includes('besuchsstatus') ||
    (input.includes('ergebnis') &&
      (input.includes('tour') || input.includes('besuch')))
  ) {
    return false
  }

  return (
    /letzte[nmrs]?|zuletzt/i.test(text) &&
    /protokoll|besuch|besprochen|gespräch/i.test(text) &&
    !istProtokollerstellung(text)
  )
}

function normalisieren(text: string): string {
  return text.toLowerCase()
    .replaceAll('(fiktiv)', '')
    .replace(/[.!?]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function pruefeRolle() {
  if (!hasRole(ROLES.SALES_PROFESSIONAL)) {
    throw new Error(
      'Besuchsprotokolle sind für Sales Professionals verfügbar.',
    )
  }
}

export async function aktuellerProtokollBesuch(
  expectedTask?: Task['id'],
) {
  pruefeRolle()

  const task = await aktuelleAufgabe()

  if (task?.taskDefinitionKey !== 'Task_SprachnotizAufnehmen') {
    throw new Error(
      'Bitte führe den Kundenbesuch bis zum Schritt „Sprachnotiz aufnehmen“ durch.',
    )
  }

  if (expectedTask && task.id !== expectedTask) {
    throw new Error(
      'Der aktuelle Besuch hat sich geändert. Bitte erstelle einen neuen Entwurf.',
    )
  }

  const vars = await variablen(task.id)

  const tourId = Number(vars.tourId)
  const customerId = Number(vars.kunde?.kundeId)

  if (!vars.kunde ||
      !Number.isSafeInteger(tourId) ||
      !Number.isSafeInteger(customerId) ||
      tourId <= 0 ||
      customerId <= 0) {
    throw new Error(
      'Kein gültiger aktueller Kundenbesuch gefunden.',
    )
  }

  const tour = await getTour(tourId)

  const kunde = tour.customers.find(
    (row) => row.customerId === customerId,
  )

  if (tour.processInstanceId !== task.processInstanceId ||
      (tour.status !== 'in_progress' && tour.status !== 'planned') ||
      kunde?.status !== 'OFFEN') {
    throw new Error(
      'Der Kundenbesuch ist nicht mehr offen oder gehört zu einer anderen Tour.',
    )
  }

  const protokolle = await getTourProtocols(tourId)

  if (protokolle.some((p) => p.customerId === customerId)) {
    throw new Error(
      'Für diesen Besuch existiert bereits ein gespeichertes Protokoll.',
    )
  }

  return {
    tourId,
    customerId,
    customerName: kunde.name,
    customerLocation: vars.kunde.ort,
    taskId: task.id,
    processInstanceId: task.processInstanceId,
  }
}

export async function erstelleProtokoll(
  text: string,
): Promise<ProtocolDraft> {

  const besuch = await aktuellerProtokollBesuch()

  let transcript = text.trim().replace(
    /^(bitte\s+)?(erstelle|schreibe|generiere|verfasse)\s+(mir\s+)?(ein\s+)?(besuchsprotokoll|protokoll)\b/i,
    '',
  ).trim()

  if (/^für\s+/i.test(transcript)) {
    const match = namedTranscript(transcript)

    if (!match) {
      throw new Error(
        'Bitte trenne den Kundennamen und die Gesprächsnotizen durch einen Doppelpunkt.',
      )
    }

    if (normalisieren(match[0]) !==
        normalisieren(besuch.customerName)) {
      throw new Error(
        'Der genannte Kunde ist nicht der aktuelle Kunde: ' +
        besuch.customerName,
      )
    }

    transcript = match[1].trim()
  } else {
    transcript = transcript.replace(/^[.!?:\s]+/, '')
  }

  if (transcript.length < 10) {
    throw new Error(
      'Bitte nenne die Inhalte des Kundengesprächs.',
    )
  }

  const protocol = await generateProtocol(
    `${besuch.tourId}:${besuch.customerId}`,
    transcript,
    `${besuch.customerName}, ${besuch.customerLocation}`,
  )

  return {
    ...besuch,
    transcript,
    protocol,
  }
}

export async function letztesProtokoll(
  text: string,
): Promise<string> {

  pruefeRolle()

  const tours = await getTours()

  const kunden = new Map<number, string>()

  for (const tour of tours) {
    for (const kunde of tour.customers) {
      kunden.set(kunde.customerId, kunde.name)
    }
  }

  let customerId: number

  const name = customerNameAtEnd(text)

  if (name && !/^(diesen|den aktuellen|meinen aktuellen)\s+kunden$/i.test(name.trim())) {
    const matches = [...kunden.entries()].filter(
      ([, customerName]) =>
        normalisieren(customerName) === normalisieren(name),
    )

    if (matches.length !== 1) {
      return 'Der Kunde konnte nicht eindeutig zugeordnet werden. Bitte nenne seinen vollständigen Namen.'
    }

    customerId = matches[0][0]
  } else {
    const task = await aktuelleAufgabe()

    if (!task) {
      return 'Keine laufende Besuchstour gefunden. Bitte nenne den Kundennamen.'
    }

    const vars = await variablen(task.id)
    customerId = Number(vars.kunde?.kundeId)
  }

  if (!Number.isSafeInteger(customerId) ||
      customerId <= 0) {
    return 'Kein aktueller Kunde gefunden.'
  }

  const passendeTouren = tours.filter(
    (tour) => tour.customers.some(
      (kunde) => kunde.customerId === customerId,
    ),
  )

  const protokolle = (
    await Promise.all(
      passendeTouren.map(
        (tour) => getTourProtocols(tour.id),
      ),
    )
  ).flat()
    .filter((p) => p.customerId === customerId)
    .sort((a, b) =>
      (b.createdAt ?? '').localeCompare(a.createdAt ?? ''),
    )

  const p = protokolle[0]
  const kunde = kunden.get(customerId) ?? `Kunde ${customerId}`

  if (!p) {
    return `Für ${kunde} ist noch kein Besuchsprotokoll gespeichert.`
  }

  return [
    `Letztes gespeichertes Besuchsprotokoll: ${kunde}`,
    `Protokoll P-${p.id}`,
    `Datum: ${p.createdAt ? new Date(p.createdAt).toLocaleDateString('de-AT') : 'Unbekannt'}`,
    '',
    `Gesprächspartner: ${p.contactPerson ?? 'Nicht erfasst'}`,
    '',
    'Themen:',
    ...(p.topics.length ? p.topics.map((t) => `• ${t}`) : ['Keine erfasst']),
    '',
    `Ergebnis: ${p.outcome ?? 'Nicht erfasst'}`,
    '',
    'Nächste Schritte:',
    ...(p.nextSteps.length ? p.nextSteps.map((s) => `• ${s}`) : ['Keine erfasst']),
    '',
    `Follow-up: ${p.followUpDate ?? 'Kein Termin erfasst'}`,
  ].join('\n')
}
