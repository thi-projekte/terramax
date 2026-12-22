// Glocke als Auszug: je Art höchstens drei, der Rest über den Knopf in der Ansicht „Mitteilungen“ (#191)
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { ALERT_WEEKLY, LEAD_CAPTURED, type Notification } from './api/notificationApi'

vi.mock('./keycloak', () => ({ default: { tokenParsed: undefined } }))

const { mitteilungenAus } = await import('./mitteilungen/mitteilungen')
const { default: NotificationBell } = await import('./NotificationBell')

const TAG = '2026-12-21'
const basis = { subject: null, read: false, archived: false }

const hinweis = (nr: number, placement: 'shown' | 'more'): Notification => ({
  ...basis,
  id: `alert:D-100:${TAG}:long_unvisited-${nr}`,
  type: ALERT_WEEKLY,
  time: `${TAG}T05:00:00Z`,
  actor: null,
  data: {
    deliveredOn: TAG,
    id: `long_unvisited-${nr}`,
    kind: 'long_unvisited',
    label: 'Lange nicht besucht',
    customerId: nr,
    customerName: `Hof ${nr}`,
    region: 'Marchfeld',
    openLead: false,
    reason: `Anlass ${nr}`,
    basedOn: [],
    source: 'Besuchshistorie',
    confidence: { level: 'unbekannt', score: null, reason: null },
    placement,
  },
})
const lead = (nr: number): Notification => ({
  ...basis,
  id: `l${nr}`,
  type: LEAD_CAPTURED,
  time: `2026-12-22T10:00:0${nr}Z`,
  actor: 'sam',
  data: { customerId: 100 + nr },
})
const reihe = <T,>(n: number, f: (nr: number) => T) => Array.from({ length: n }, (_, i) => f(i + 1))

async function oeffneGlocke(events: Notification[]) {
  const onAlleMitteilungen = vi.fn()
  const onOeffneLead = vi.fn()
  const markieren = vi.fn()
  render(
    <>
    <NotificationBell
      onAlleMitteilungen={onAlleMitteilungen}
      onOeffneLead={onOeffneLead}
      mitteilungen={{
        eintraege: mitteilungenAus(events, [], 'dana'),
        archiviert: [],
        ungelesen: events.length,
        error: null,
        speicherFehler: null,
        loading: false,
        reload: vi.fn(),
        markieren,
        alleGelesen: vi.fn(),
      }}
    />
    <main onPointerDown={(e) => e.stopPropagation()}>Rest der Seite</main>
    </>,
  )
  await userEvent.click(screen.getByRole('button', { name: 'Mitteilungen' }))
  const abschnitt = (titel: string) => within(screen.getByText(titel).closest<HTMLElement>('.bell-abschnitt')!)
  return { onAlleMitteilungen, onOeffneLead, markieren, abschnitt }
}

const KNOPF = /^Alle \d+ anzeigen/

test('drei Hinweise: alle stehen in der Glocke, kein Knopf', async () => {
  const { abschnitt } = await oeffneGlocke(reihe(3, (nr) => hinweis(nr, 'shown')))
  expect(abschnitt('Hinweise der Woche').getAllByRole('listitem')).toHaveLength(3)
  expect(screen.queryByRole('button', { name: KNOPF })).toBeNull()
})

test('mehr als drei Hinweise: drei in der Glocke, der Knopf führt zu den Mitteilungen', async () => {
  const events = [...reihe(5, (nr) => hinweis(nr, 'shown')), hinweis(6, 'more'), hinweis(7, 'more')]
  const { abschnitt, onAlleMitteilungen } = await oeffneGlocke(events)
  const hinweise = abschnitt('Hinweise der Woche')
  expect(hinweise.getAllByRole('listitem')).toHaveLength(3)
  expect(hinweise.queryByText(/Anlass 4/)).toBeNull()

  await userEvent.click(hinweise.getByRole('button', { name: /Alle 7 anzeigen/ }))
  expect(onAlleMitteilungen).toHaveBeenCalledOnce()
  expect(screen.queryByText('Hinweise der Woche')).toBeNull()
})

test('weniger als vier Hinweise: auch weitere („more“) stehen in der Glocke, ohne Knopf', async () => {
  const { abschnitt } = await oeffneGlocke([hinweis(1, 'shown'), hinweis(2, 'more')])
  expect(abschnitt('Hinweise der Woche').getAllByRole('listitem')).toHaveLength(2)
  expect(screen.queryByRole('button', { name: KNOPF })).toBeNull()
})

test('weitere Hinweise füllen nur freie Plätze, die wichtigen stehen zuerst', async () => {
  const events = [hinweis(1, 'more'), hinweis(2, 'more'), hinweis(3, 'shown'), hinweis(4, 'shown')]
  const { abschnitt } = await oeffneGlocke(events)
  const hinweise = abschnitt('Hinweise der Woche')
  const texte = hinweise.getAllByRole('listitem').map((li) => li.textContent?.match(/Anlass \d/)?.[0])
  expect(texte).toEqual(['Anlass 3', 'Anlass 4', 'Anlass 1'])
  expect(hinweise.getByRole('button', { name: /Alle 4 anzeigen/ })).toBeTruthy()
})

test('Leads: ab vier erscheint derselbe Knopf', async () => {
  const { abschnitt } = await oeffneGlocke(reihe(4, lead))
  const leads = abschnitt('Leads')
  expect(leads.getAllByRole('listitem')).toHaveLength(3)
  expect(leads.getByRole('button', { name: /Alle 4 anzeigen/ })).toBeTruthy()
})

test('Lead: ein Klick auf den Eintrag öffnet ihn und markiert ihn als gelesen, ohne eigenen Knopf', async () => {
  const { abschnitt, onOeffneLead, markieren } = await oeffneGlocke([lead(1)])
  const leads = abschnitt('Leads')
  expect(leads.queryByText(/^(Lead|Kunde) öffnen$/)).toBeNull()

  await userEvent.click(leads.getByRole('button', { name: /Neuer Lead/ }))
  expect(onOeffneLead).toHaveBeenCalledWith(101)
  expect(markieren).toHaveBeenCalledWith(['l1'], { read: true })
})

test('ein Klick außerhalb schließt die Glocke, ein Klick darin nicht', async () => {
  await oeffneGlocke([hinweis(1, 'shown')])
  await userEvent.click(screen.getByText('Hinweise der Woche'))
  await userEvent.click(screen.getByRole('button', { name: 'Details aufklappen' }))
  expect(screen.getByText('Hinweise der Woche')).toBeTruthy()

  await userEvent.click(screen.getByText('Rest der Seite'))
  expect(screen.queryByText('Hinweise der Woche')).toBeNull()
})

test('die Glocke selbst öffnet und schließt weiterhin', async () => {
  await oeffneGlocke([hinweis(1, 'shown')])
  const knopf = screen.getByRole('button', { name: 'Mitteilungen' })
  await userEvent.click(knopf)
  expect(screen.queryByText('Hinweise der Woche')).toBeNull()
  await userEvent.click(knopf)
  expect(screen.getByText('Hinweise der Woche')).toBeTruthy()
})

test('neue Leads stehen oben, ältere rutschen nach unten, auch wenn die neuen schon gelesen sind', async () => {
  const gelesen = { ...lead(4), read: true }
  const { abschnitt } = await oeffneGlocke([lead(2), gelesen, lead(1), lead(3)])
  const texte = abschnitt('Leads').getAllByRole('listitem').map((li) => li.textContent?.match(/Kunde \d+/)?.[0])
  expect(texte).toEqual(['Kunde 104', 'Kunde 103', 'Kunde 102'])
})
