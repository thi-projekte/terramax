import {
  getTours,
  getTourProtocols,
} from '../api/terramaxApi'

import { customerNameAtEnd } from './assistantText'
import { getFollowUpTasks } from '../api/followUpApi'

export type FollowUpDraft = {
  protocolId: number
  customerName: string
  suggestedDate: string | null
  titles: string[]
}

function normalize(text: string): string {
  return text.toLowerCase()
    .replaceAll('(fiktiv)', '')
    .replace(/[.!?]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function istFolgeaufgabenErstellung(
  text: string,
): boolean {
  return /^(bitte\s+)?(erstelle|lege|generiere)\b/i.test(
    text.trim(),
  ) && /folgeaufgabe|follow.up/i.test(text)
}

export function istFolgeaufgabenAbfrage(
  text: string,
): boolean {
  return /folgeaufgabe|follow.up|vertriebsaufgabe/i.test(text) &&
    /zeige|welche|offen|fällig|erledigt/i.test(text) &&
    !istFolgeaufgabenErstellung(text) &&
    !/^markiere\b/i.test(text.trim())
}

export async function erstelleFolgeaufgabenEntwurf(
  text: string,
): Promise<FollowUpDraft> {

  const name = customerNameAtEnd(text)

  if (!name) {
    throw new Error(
      'Bitte nenne den Kunden, beispielsweise: Erstelle Folgeaufgaben aus dem letzten Protokoll für Testbetrieb 05.',
    )
  }

  const tours = await getTours()
  const kunden = new Map<number, string>()

  for (const tour of tours) {
    for (const kunde of tour.customers) {
      kunden.set(kunde.customerId, kunde.name)
    }
  }

  const matches = [...kunden.entries()].filter(
    ([, customerName]) =>
      normalize(customerName) === normalize(name),
  )

  if (matches.length !== 1) {
    throw new Error(
      'Der Kunde konnte nicht eindeutig zugeordnet werden.',
    )
  }

  const [customerId, customerName] = matches[0]

  const relevanteTouren = tours.filter(
    (tour) => tour.customers.some(
      (kunde) => kunde.customerId === customerId,
    ),
  )

  const protokolle = (
    await Promise.all(
      relevanteTouren.map(
        (tour) => getTourProtocols(tour.id),
      ),
    )
  ).flat()
    .filter((p) => p.customerId === customerId)
    .sort((a, b) =>
      (b.createdAt ?? '').localeCompare(a.createdAt ?? ''),
    )

  const protocol = protokolle[0]

  if (!protocol) {
    throw new Error(
      `Für ${customerName} gibt es kein gespeichertes Protokoll.`,
    )
  }

  const titles = [...new Set(
    protocol.nextSteps.map((step) => step.trim())
      .filter((step) => step.length > 0 && step.length <= 500),
  )]

  if (titles.length === 0) {
    throw new Error(
      'Im letzten Protokoll wurden keine geeigneten nächsten Schritte festgehalten.',
    )
  }

  return {
    protocolId: protocol.id,
    customerName,
    suggestedDate: protocol.followUpDate,
    titles,
  }
}

export async function offeneFolgeaufgaben(): Promise<string> {

  const tasks = (await getFollowUpTasks()).filter(
    (task) => task.status === 'OPEN',
  )

  if (!tasks.length) {
    return 'Du hast derzeit keine offenen Folgeaufgaben.'
  }

  return [
    `Deine offenen Folgeaufgaben (${tasks.length}):`,
    '',
    ...tasks.map((task) =>
      `A-${task.id}: ${task.title}\n` +
      `Kunde: ${task.customerName}\n` +
      `Fällig: ${task.dueOn ?? 'Nicht festgelegt'}\n`,
    ),
  ].join('\n')
}
