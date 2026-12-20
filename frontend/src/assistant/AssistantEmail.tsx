import { useCallback, useEffect, useRef, useId, useState } from 'react'
import AssistantOutlookConnection from './AssistantOutlookConnection'
import AssistantOutlookSend from './AssistantOutlookSend'

import {
  terramaxFetch,
  type Customer,
  type Lead,
} from '../api/terramaxApi'

import {
  createEmailDraft,
  getEmailContacts,
  type EmailContact,
  type EmailDraft,
} from '../api/emailAssistantApi'

type CustomerOption = {
  id: number
  name: string
}

type Props = {
  question: string
}

function normalize(text: string): string {
  return text.toLowerCase()
    .replace(/\(fiktiv\)/gi, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

export default function AssistantEmail({
  question,
}: Readonly<Props>) {

  const fieldId = useId()
  const [customers, setCustomers] = useState<CustomerOption[]>([])
  const [customerId, setCustomerId] = useState('')
  const [contacts, setContacts] = useState<EmailContact[]>([])
  const [contactId, setContactId] = useState('')
  const [instructions, setInstructions] = useState(question)
  const [useProtocol, setUseProtocol] = useState(
    /protokoll|letzten besuch|letzte gespräch|letztes gespräch/i
      .test(question),
  )

  const [draft, setDraft] = useState<EmailDraft | null>(null)
  const [loading, setLoading] = useState(true)
  const [contactsLoading, setContactsLoading] = useState(false)
  const [contactsError, setContactsError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  const running = useRef(false)
  const selectedCustomer = useRef('')

  const selectCustomer = useCallback((id: string) => {
    if (selectedCustomer.current === id) return
    selectedCustomer.current = id
    setCustomerId(id)
    setContacts([])
    setContactId('')
    setDraft(null)
    setContactsError(false)
    setContactsLoading(Boolean(id))
    if (id) setNotice('')
  }, [])

  useEffect(() => {
    let active = true

    Promise.allSettled([
      terramaxFetch<Customer[]>('/customers', {
        headers: { Accept: 'application/json' },
      }),
      terramaxFetch<Lead[]>('/leads', {
        headers: { Accept: 'application/json' },
      }),
    ])
      .then(([customerResult, leadResult]) => {
        if (!active) return

        const customersValid =
          customerResult.status === 'fulfilled' &&
          Array.isArray(customerResult.value)

        const leadsValid =
          leadResult.status === 'fulfilled' &&
          Array.isArray(leadResult.value)

        const customers = customersValid
          ? customerResult.value
          : []

        const leads = leadsValid
          ? leadResult.value
          : []

        console.info('E-Mail-Assistent Kundendaten', {
          customersValid,
          leadsValid,
          customerCount: customers.length,
          leadCount: leads.length,
        })

        if (!customersValid && !leadsValid) {
          throw new Error('Kundendaten konnten nicht geladen werden.')
        }

        if (!customers.length && !leads.length) {
          setNotice('Keine Kunden oder Leads verfügbar.')
        }

        const options = new Map<number, CustomerOption>()

        for (const customer of customers) {
          options.set(customer.id, {
            id: customer.id,
            name: customer.name,
          })
        }

        for (const lead of leads) {
          if (lead.status === 'LOST') continue

          options.set(lead.customerId, {
            id: lead.customerId,
            name: lead.name,
          })
        }

        const rows = [...options.values()]
          .sort((a, b) => a.name.localeCompare(b.name))

        setCustomers(rows)

        const q = ` ${normalize(question)} `

        const matches = rows.filter(
          (row) => q.includes(` ${normalize(row.name)} `),
        )

        if (matches.length === 1) {
          selectCustomer(String(matches[0].id))
        }
      })
      .catch(() => {
        if (active) {
          setNotice('Kundendaten konnten nicht geladen werden.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [question, selectCustomer])

  useEffect(() => {
    if (!customerId) return
    let active = true

    getEmailContacts(Number(customerId))
      .then((rows) => {
        if (!active) return

        setContacts(rows)

        if (rows.length === 1) {
          setContactId(String(rows[0].id))
        }
      })
      .catch(() => {
        if (active) {
          setContactsError(true)
          setNotice('Ansprechpartner konnten nicht geladen werden.')
        }
      })
      .finally(() => {
        if (active) setContactsLoading(false)
      })

    return () => {
      active = false
    }
  }, [customerId])

  async function generate() {
    if (
      running.current ||
      !customerId ||
      !instructions.trim() ||
      contactsLoading ||
      contactsError
    ) return

    running.current = true
    setBusy(true)
    setNotice('')
    setDraft(null)

    try {
      const result = await createEmailDraft(
        Number(customerId),
        contactId ? Number(contactId) : null,
        instructions.trim(),
        useProtocol,
      )

      setDraft(result)
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'E-Mail-Entwurf konnte nicht erstellt werden.',
      )
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  async function copyDraft() {
    if (!draft) return

    try {
      await navigator.clipboard.writeText(
        `Betreff: ${draft.subject}\n\n${draft.body}`,
      )

      setNotice('E-Mail-Entwurf wurde kopiert.')
    } catch {
      setNotice('Bitte kopiere den Entwurf manuell.')
    }
  }

  return (
    <div className="assistant-cancellation">
      <strong>KI-E-Mail-Assistent</strong>

      <AssistantOutlookConnection />

      <label htmlFor={fieldId + "-customer"}>Kunde</label>
      <select id={fieldId + "-customer"}
        aria-label="Kunde für E-Mail"
        value={customerId}
        disabled={loading || busy}
        onChange={(e) => selectCustomer(e.target.value)}
      >
        <option value="">Kunden auswählen</option>

        {customers.map((customer) => (
          <option key={customer.id} value={customer.id}>
            {customer.name}
          </option>
        ))}
      </select>

      <label htmlFor={fieldId + "-contact"}>Ansprechpartner</label>
      <select id={fieldId + "-contact"}
        aria-label="Ansprechpartner"
        value={contactId}
        disabled={contactsLoading || busy}
        onChange={(e) => {
          setContactId(e.target.value)
          setDraft(null)
        }}
      >
        <option value="">Ohne Ansprechpartner</option>

        {contacts.map((contact) => (
          <option key={contact.id} value={contact.id}>
            {contact.name}
            {contact.email ? ` – ${contact.email}` : ''}
          </option>
        ))}
      </select>

      {customerId &&
        !contactsLoading &&
        !contactsError &&
        contacts.length === 0 && (
          <small>
            Kein Ansprechpartner hinterlegt.
            Der Entwurf wird ohne Empfängeradresse erstellt.
          </small>
        )}

      <label htmlFor={fieldId + "-instructions"}>Was soll die E-Mail enthalten?</label>
      <textarea id={fieldId + "-instructions"}
        aria-label="Anweisungen für E-Mail"
        rows={3}
        maxLength={2000}
        value={instructions}
        disabled={busy}
        onChange={(e) => setInstructions(e.target.value)}
      />

      <label>
        <input
          type="checkbox"
          checked={useProtocol}
          disabled={busy}
          onChange={(e) => setUseProtocol(e.target.checked)}
        />
        {' '}Letztes Besuchsprotokoll berücksichtigen
      </label>

      <button
        type="button"
        className="btn primary"
        disabled={
          busy ||
          loading ||
          contactsLoading ||
          contactsError ||
          !customerId ||
          !instructions.trim()
        }
        onClick={() => void generate()}
      >
        {busy
          ? 'E-Mail wird formuliert …'
          : 'E-Mail-Entwurf erstellen'}
      </button>

      {draft && (
        <div className="assistant-email-draft">

          <strong>E-Mail-Entwurf</strong>

          <small>Kunde: {draft.customerName}</small>

          <label htmlFor={fieldId + "-recipient"}>Empfänger</label>
          <input id={fieldId + "-recipient"}
            aria-label="Empfänger"
            type="email"
            placeholder="E-Mail-Adresse eingeben"
            maxLength={254}
            value={draft.recipient ?? ''}
            onChange={(e) => setDraft({
              ...draft,
              recipient: e.target.value,
            })}
          />

          <label htmlFor={fieldId + "-subject"}>Betreff</label>
          <input id={fieldId + "-subject"}
            aria-label="Betreff"
            value={draft.subject}
            maxLength={200}
            onChange={(e) => setDraft({
              ...draft,
              subject: e.target.value,
            })}
          />

          <label htmlFor={fieldId + "-message"}>Nachricht</label>
          <textarea id={fieldId + "-message"}
            aria-label="E-Mail-Nachricht"
            rows={10}
            maxLength={10000}
            value={draft.body}
            onChange={(e) => setDraft({
              ...draft,
              body: e.target.value,
            })}
          />

          {draft.protocolUsed && (
            <small>
              Letztes Besuchsprotokoll wurde berücksichtigt.
            </small>
          )}

          <button
            type="button"
            className="btn primary"
            onClick={() => void copyDraft()}
          >
            E-Mail-Entwurf kopieren
          </button>

          <AssistantOutlookSend draft={draft} />

          <small>
            KI-generierter Entwurf. Bitte vor dem Versand prüfen.
            Der Versand erfolgt erst nach deiner Bestätigung.
          </small>
        </div>
      )}

      {notice && <output className="assistant-status">{notice}</output>}
    </div>
  )
}
