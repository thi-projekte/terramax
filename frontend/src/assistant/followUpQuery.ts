import {
  getFollowUpTasks,
  type FollowUpTask,
} from '../api/followUpApi'

import { withoutTrailingPunctuation } from './assistantText'

type Zeitraum =
  | 'ALL'
  | 'TODAY'
  | 'TOMORROW'
  | 'THIS_WEEK'
  | 'NEXT_WEEK'
  | 'OVERDUE'

type AufgabenFilter = {
  status: 'OPEN' | 'COMPLETED' | 'ALL'
  zeitraum: Zeitraum
  kunde: string | null
}

function normalize(text: string): string {
  const lower = text.toLowerCase().replaceAll('(fiktiv)', '')
  return withoutTrailingPunctuation(lower)
    .replace(/\s+/g, ' ')
    .trim()
}

export function heuteInWien(): string {
  const parts = new Intl.DateTimeFormat('de-AT', {
    timeZone: 'Europe/Vienna',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())

  const part = (name: string) =>
    parts.find((p) => p.type === name)?.value

  return `${part('year')}-${part('month')}-${part('day')}`
}

function tageAddieren(datum: string, tage: number): string {
  const date = new Date(`${datum}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + tage)
  return date.toISOString().slice(0, 10)
}

function wochenbeginn(datum: string): string {
  const date = new Date(`${datum}T00:00:00Z`)
  const offset = (date.getUTCDay() + 6) % 7
  return tageAddieren(datum, -offset)
}

export function istAufgabenErledigung(text: string): boolean {
  return /^(bitte\s+)?(markiere|erledige|schließe|schliesse)\b/i
    .test(text.trim()) &&
    /aufgabe|a-\d+/i.test(text)
}

export function erledigungsId(text: string): number | null {
  const command = normalize(text)
    .replace(/^bitte\s+/, '')

  const match =
    /^markiere (?:die )?(?:folge)?aufgabe\s+(?:a[-\s]*)?(\d+) als erledigt$/.exec(command) ??
    /^erledige (?:die )?(?:folge)?aufgabe\s+(?:a[-\s]*)?(\d+)$/.exec(command) ??
    /^schlie(?:ß|ss)e (?:die )?(?:folge)?aufgabe\s+(?:a[-\s]*)?(\d+) ab$/.exec(command)

  if (!match) return null

  const id = Number(match[1])

  return Number.isSafeInteger(id) && id > 0
    ? id
    : null
}

export function istAufgabenAbfrage(text: string): boolean {
  return (
    /aufgabe|follow.up/i.test(text) &&
    /zeige|zeig|welche|was|liste|offen|fällig|erledigt|überfällig/i
      .test(text)
  ) || /^was muss ich (heute|morgen|diese woche|nächste woche) erledigen[.!?]?$/i
    .test(text.trim())
}

export function parseAufgabenFilter(
  text: string,
): AufgabenFilter {
  const q = normalize(text)

  let status: AufgabenFilter['status'] = 'OPEN'

  if (!/nicht erledigt|offen/.test(q)) {
    if (/\berledigt(?:e|en|er|es)?\b|\babgeschlossen(?:e|en|er|es)?\b/.test(q)) {
      status = 'COMPLETED'
    } else if (/\balle\b/.test(q)) {
      status = 'ALL'
    }
  }

  const zeitraeume: Zeitraum[] = []

  if (/überfällig/.test(q)) zeitraeume.push('OVERDUE')
  if (/\bheute\b/.test(q)) zeitraeume.push('TODAY')
  if (/\bmorgen\b/.test(q)) zeitraeume.push('TOMORROW')
  if (/diese?r? woche/.test(q)) zeitraeume.push('THIS_WEEK')
  if (/nächste?r? woche/.test(q)) zeitraeume.push('NEXT_WEEK')

  if (zeitraeume.length > 1) {
    throw new Error(
      'Bitte nenne nur einen Zeitraum pro Abfrage.',
    )
  }

  if (/übermorgen|diesen monat|nächsten monat/.test(q)) {
    throw new Error(
      'Dieser Zeitraum wird noch nicht unterstützt.',
    )
  }

  const zeitraum = zeitraeume[0] ?? 'ALL'

  if (status === 'COMPLETED' && zeitraum !== 'ALL') {
    throw new Error(
      'Die Datumsfilter beziehen sich auf offene Aufgaben und deren Fälligkeit.',
    )
  }

  const marker = /\b(?:für|von|bei) /.exec(q)
  const name = marker ? q.slice(marker.index + marker[0].length) : undefined

  const kunde = name &&
    !/^(heute|morgen|diese woche|nächste woche)$/.test(name)
    ? normalize(name)
    : null

  return { status, zeitraum, kunde }
}

export function filterAufgaben(
  tasks: FollowUpTask[],
  filter: AufgabenFilter,
  heute: string,
): FollowUpTask[] {
  const morgen = tageAddieren(heute, 1)
  const montag = wochenbeginn(heute)
  const naechsterMontag = tageAddieren(montag, 7)
  const uebernaechsterMontag = tageAddieren(montag, 14)

  return tasks.filter((task) => {
    if (
      filter.status !== 'ALL' &&
      task.status !== filter.status
    ) return false

    if (
      filter.kunde &&
      normalize(task.customerName) !== filter.kunde
    ) return false

    if (filter.zeitraum === 'ALL') return true

    if (task.status !== 'OPEN' || !task.dueOn) {
      return false
    }

    switch (filter.zeitraum) {
      case 'TODAY':
        return task.dueOn === heute

      case 'TOMORROW':
        return task.dueOn === morgen

      case 'OVERDUE':
        return task.dueOn < heute

      case 'THIS_WEEK':
        return task.dueOn >= montag &&
          task.dueOn < naechsterMontag

      case 'NEXT_WEEK':
        return task.dueOn >= naechsterMontag &&
          task.dueOn < uebernaechsterMontag
    }
  }).sort((a, b) =>
    (a.dueOn ?? '9999-12-31').localeCompare(
      b.dueOn ?? '9999-12-31',
    ) || a.id - b.id,
  )
}

export async function frageAufgabenAb(
  text: string,
): Promise<string> {
  const filter = parseAufgabenFilter(text)

  const tasks = filterAufgaben(
    await getFollowUpTasks(),
    filter,
    heuteInWien(),
  )

  const zeitraeume: Record<Zeitraum, string> = {
    ALL: '',
    TODAY: ' – heute fällig',
    TOMORROW: ' – morgen fällig',
    THIS_WEEK: ' – diese Woche fällig',
    NEXT_WEEK: ' – nächste Woche fällig',
    OVERDUE: ' – überfällig',
  }

  const statusLabels = {
    OPEN: 'Offene',
    COMPLETED: 'Erledigte',
    ALL: 'Alle',
  }
  const status = filter.zeitraum !== 'ALL'
    ? 'Offene'
    : statusLabels[filter.status]

  return [
    `${status} Folgeaufgaben (${tasks.length})` +
      zeitraeume[filter.zeitraum],
    ...(filter.kunde
      ? [`Kundenfilter: ${tasks[0]?.customerName ?? filter.kunde}`]
      : []),
    '',
    ...(tasks.length
      ? tasks.map((task) =>
        `A-${task.id}: ${task.title}\n` +
        `Kunde: ${task.customerName}\n` +
        `Fällig: ${task.dueOn ?? 'Nicht festgelegt'}\n` +
        `Status: ${task.status === 'OPEN' ? 'Offen' : 'Erledigt'}\n`,
      )
      : ['Keine passenden Aufgaben vorhanden.']),
  ].join('\n')
}

export async function bereiteErledigungVor(
  text: string,
): Promise<FollowUpTask> {
  const id = erledigungsId(text)

  if (!id) {
    throw new Error(
      'Bitte nenne eine eindeutige Aufgaben-ID, beispielsweise: Markiere Aufgabe A-1 als erledigt.',
    )
  }

  const task = (await getFollowUpTasks())
    .find((row) => row.id === id)

  if (!task) {
    throw new Error('Diese Aufgabe wurde nicht gefunden.')
  }

  if (task.status === 'COMPLETED') {
    throw new Error(`Aufgabe A-${id} ist bereits erledigt.`)
  }

  return task
}
