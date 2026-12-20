import AssistantOutlookReplies from './AssistantOutlookReplies'
import { useEffect, useId, useState } from 'react'
import { terramaxFetch } from '../api/terramaxApi'

type Customer = {
  id: number
  name: string
}

type Entry = {
  id: number
  customerId: number
  customerName: string
  senderEmail: string
  recipient: string
  subject: string
  body: string
  attachmentName: string | null
  createdAt: string
  acceptedAt: string | null
  status: string
}

export function isEmailHistoryQuestion(text: string) {
  if (/^(hat|haben|zeige|welche|wann|was)\b/i.test(text)
      && /antwort|rückmeldung|geantwortet|reagiert/i.test(text)) {
    return true
  }

  if (!/e[\s-]?mail|mail\b|angebot|versandhistorie/i.test(text)) return false

  if (/^(bitte\s+)?(verfass|schreib|formulier|erstell|schick|send)\w*\b/i.test(text)) {
    return false
  }

  return /historie|verlauf|verschickt|versendet|gesendet|geschickt|zuletzt|letzte|welche|wann/i.test(text)
}

function normalize(text: string) {
  return text.toLowerCase()
    .replaceAll('(fiktiv)', '')
    .replace(/\s+/g, ' ')
    .trim()
}

function localDate(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

function initialDates(question: string) {
  const today = new Date()
  const day = new Date(today)

  if (/heute/i.test(question)) {
    return [localDate(today), localDate(today)]
  }

  if (/gestern/i.test(question)) {
    day.setDate(day.getDate() - 1)
    return [localDate(day), localDate(day)]
  }

  if (/diese woche|letzte woche/i.test(question)) {
    day.setDate(day.getDate() - ((day.getDay() + 6) % 7))

    if (/letzte woche/i.test(question)) {
      day.setDate(day.getDate() - 7)
    }

    const end = new Date(day)
    end.setDate(end.getDate() + 6)

    return [localDate(day), localDate(end)]
  }

  return ['', '']
}

const statusLabels: Record<string, string> = {
  ACCEPTED: 'Zum Versand angenommen',
  FAILED: 'Versand fehlgeschlagen',
  UNKNOWN: 'Versandergebnis unbekannt – Outlook prüfen',
  PENDING: 'Versandstatus noch nicht bestätigt',
}

export default function AssistantEmailHistory({ question }: Readonly<{ question: string }>) {
  const fieldId = useId()
  const dates = initialDates(question)

  const [customers, setCustomers] = useState<Customer[]>([])
  const [customer, setCustomer] = useState('')
  const [entries, setEntries] = useState<Entry[]>([])
  const [from, setFrom] = useState(dates[0])
  const [to, setTo] = useState(dates[1])
  const [offersOnly, setOffersOnly] = useState(/angebot/i.test(question))
  const [lastOnly, setLastOnly] = useState(
    /zuletzt|letztes angebot|letzte e-mail/i.test(question)
  )
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    terramaxFetch<Customer[]>('/email-history/customers')
      .then(rows => {
        if (!active) return

        setCustomers(rows)

        const q = normalize(question)
        const matches = rows.filter(row =>
          normalize(row.name).length > 2 &&
          q.includes(normalize(row.name))
        )

        if (matches.length === 1) {
          setCustomer(String(matches[0].id))
        } else if (matches.length > 1 || /\b(an|für|bei|von)\b/i.test(question)) {
          setCustomer('')
        } else {
          setCustomer('all')
        }
      })
      .catch(() => {
        if (active) setError('Kunden konnten nicht geladen werden.')
      })
      .finally(() => {
        if (active) setBusy(false)
      })

    return () => { active = false }
  }, [question])

  useEffect(() => {
    if (!customer) return

    let active = true

    setBusy(true)
    setError('')
    setEntries([])

    const params = new URLSearchParams()

    if (customer !== 'all') params.set('customerId', customer)
    if (from) params.set('from', from)
    if (to) params.set('to', to)

    params.set('offersOnly', String(offersOnly))
    params.set('limit', lastOnly ? '1' : '101')

    terramaxFetch<Entry[]>(`/email-history?${params}`)
      .then(rows => {
        if (active) setEntries(rows)
      })
      .catch(() => {
        if (active) setError('E-Mail-Historie konnte nicht geladen werden.')
      })
      .finally(() => {
        if (active) setBusy(false)
      })

    return () => { active = false }
  }, [customer, from, to, offersOnly, lastOnly])

  return (
    <div className="assistant-cancellation">
      <strong>E-Mail-Historie</strong>

      <label htmlFor={fieldId + "-customer"}>Kunde</label>
      <select id={fieldId + "-customer"} value={customer} onChange={e => setCustomer(e.target.value)}>
        <option value="">Kunden auswählen</option>
        <option value="all">Alle meine Kunden</option>

        {customers.map(c => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>

      <label>Von{' '}
        <input type="date" value={from}
          onChange={e => setFrom(e.target.value)} />
      </label>

      <label>Bis{' '}
        <input type="date" value={to}
          onChange={e => setTo(e.target.value)} />
      </label>

      <label>
        <input type="checkbox" checked={offersOnly}
          onChange={e => setOffersOnly(e.target.checked)} />
        {' '}Nur Angebote
      </label>

      <label>
        <input type="checkbox" checked={lastOnly}
          onChange={e => setLastOnly(e.target.checked)} />
        {' '}Nur letzter Versandeintrag
      </label>

      {busy && <small>Historie wird geladen …</small>}
      {error && <small role="alert">{error}</small>}

      {!busy && !customer && !error && (
        <small>Bitte wähle den gewünschten Kunden aus.</small>
      )}

      {!busy && customer && !error && entries.length === 0 && (
        <small>Keine protokollierten E-Mails gefunden.</small>
      )}

      {entries.slice(0, 100).map((entry, index) => (
        <div key={entry.id} className="assistant-email-draft">
          <strong>{entry.subject}</strong>
          <small>Kunde: {entry.customerName}</small>
          <small>Empfänger: {entry.recipient}</small>
          <small>
            {new Date(entry.acceptedAt ?? entry.createdAt)
              .toLocaleString('de-DE')}
          </small>

          {entry.attachmentName && (
            <small>PDF: {entry.attachmentName}</small>
          )}

          <small>{statusLabels[entry.status] ?? entry.status}</small>

          <details>
            <summary>E-Mail anzeigen</summary>
            <div style={{ whiteSpace: 'pre-wrap' }}>{entry.body}</div>
          </details>

          {entry.status === 'ACCEPTED' && (
            <AssistantOutlookReplies
              historyId={entry.id}
              customerName={entry.customerName}
              auto={index === 0 && /antwort|geantwortet|rückmeldung|reagiert/i.test(question)}
            />
          )}
        </div>
      ))}

      {entries.length > 100 && (
        <small>Weitere Einträge vorhanden. Bitte Zeitraum eingrenzen.</small>
      )}

      <small>
        Nur dokumentierte TerraMax-Versandvorgänge.
      </small>
    </div>
  )
}
