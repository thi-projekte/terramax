import { useState, type FormEvent } from 'react'
import { changeLeadStatus, updateLead, type CustomerStatus, type Lead, type LeadUpdate } from '../api/terramaxApi'
import { geocode } from '../lead/lead'
import { QUELLE_LABEL, STATUS_LABEL, datum, ort } from '../ui/format'
import { leadFollowUpUeberfaellig } from './kennzahlen'

// Detail eines Leads im Drawer: Status ändern (Backlog B1), Daten und Follow-up bearbeiten.
// Nach jeder Änderung meldet onChanged den Lead so, wie der terramax-service ihn zurückgibt.

type Props = {
  lead: Lead
  onChanged: (lead: Lead) => void
}

type Bestaetigung = 'kunde' | 'verloren' | null

function fehlertext(e: unknown): string {
  return e instanceof Error ? e.message : 'Änderung fehlgeschlagen'
}

export default function LeadDetail({ lead, onChanged }: Props) {
  const [bearbeiten, setBearbeiten] = useState(false)
  const [bestaetigung, setBestaetigung] = useState<Bestaetigung>(null)
  const [grund, setGrund] = useState('')
  const [beschaeftigt, setBeschaeftigt] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)

  async function ausfuehren(aktion: () => Promise<Lead>) {
    setBeschaeftigt(true)
    setFehler(null)
    try {
      onChanged(await aktion())
      setBestaetigung(null)
      setBearbeiten(false)
    } catch (e) {
      setFehler(fehlertext(e))
    } finally {
      setBeschaeftigt(false)
    }
  }

  const status = (next: CustomerStatus, lostReason: string | null = null) =>
    ausfuehren(() => changeLeadStatus(lead.customerId, next, lostReason))

  const offen = lead.status === 'LEAD' || lead.status === 'QUALIFIED'

  return (
    <div className="stack">
      <div className="row">
        <span className={`tag ${lead.status}`}>{STATUS_LABEL[lead.status] ?? lead.status}</span>
        {lead.newCustomer && <span className="tag brand">neu angelegt</span>}
        {lead.statusChangedAt && <span className="xs muted">Status seit {datum(lead.statusChangedAt)}</span>}
      </div>

      {lead.status === 'CUSTOMER' && (
        <div className="notice">
          <span className="ic">✓</span>
          <div>
            <b>Ist jetzt Kunde.</b> Er steht in der Kundenliste und auf der Karte und kann in Touren eingeplant werden.
          </div>
        </div>
      )}

      {lead.status !== 'CUSTOMER' && !bearbeiten && (
        <div className="row">
          {lead.status === 'LEAD' && (
            <button type="button" className="btn sm" disabled={beschaeftigt} onClick={() => status('QUALIFIED')}>
              Qualifizieren
            </button>
          )}
          {offen && (
            <button
              type="button"
              className="btn sm primary"
              disabled={beschaeftigt}
              onClick={() => setBestaetigung('kunde')}
            >
              Zum Kunden machen
            </button>
          )}
          {lead.status === 'QUALIFIED' && (
            <button type="button" className="btn sm" disabled={beschaeftigt} onClick={() => status('LEAD')}>
              Zurück auf Lead
            </button>
          )}
          {offen && (
            <button type="button" className="btn sm" disabled={beschaeftigt} onClick={() => setBestaetigung('verloren')}>
              Verloren …
            </button>
          )}
          {lead.status === 'LOST' && (
            <button type="button" className="btn sm" disabled={beschaeftigt} onClick={() => status('LEAD')}>
              Wieder öffnen
            </button>
          )}
          <button type="button" className="btn sm ghost" disabled={beschaeftigt} onClick={() => setBearbeiten(true)}>
            Bearbeiten
          </button>
        </div>
      )}

      {bestaetigung === 'kunde' && (
        <div className="card card-b stack-s">
          <p className="small">
            <b>{lead.name}</b> wird Bestandskunde: Er erscheint in Kundenliste, Karte und Tourplanung und ist danach kein
            Lead mehr. Das Follow-up wird gelöscht.
          </p>
          <div className="row">
            <button type="button" className="btn sm primary" disabled={beschaeftigt} onClick={() => status('CUSTOMER')}>
              Ja, zum Kunden machen
            </button>
            <button type="button" className="btn sm ghost" disabled={beschaeftigt} onClick={() => setBestaetigung(null)}>
              Abbrechen
            </button>
          </div>
        </div>
      )}

      {bestaetigung === 'verloren' && (
        <form
          className="card card-b stack-s"
          onSubmit={(e) => {
            e.preventDefault()
            void status('LOST', grund.trim() || null)
          }}
        >
          <label className="stack-s small">
            Grund (optional)
            <input
              type="text"
              maxLength={500}
              value={grund}
              placeholder="z. B. kauft beim Mitbewerber, kein Bedarf"
              onChange={(e) => setGrund(e.target.value)}
            />
          </label>
          <div className="row">
            <button type="submit" className="btn sm primary" disabled={beschaeftigt}>
              Als verloren markieren
            </button>
            <button type="button" className="btn sm ghost" disabled={beschaeftigt} onClick={() => setBestaetigung(null)}>
              Abbrechen
            </button>
          </div>
        </form>
      )}

      {fehler && (
        <p className="small" role="alert" style={{ color: 'var(--crit)' }}>
          {fehler}
        </p>
      )}

      {bearbeiten ? (
        <LeadForm
          lead={lead}
          beschaeftigt={beschaeftigt}
          onSpeichern={(update) => void ausfuehren(async () => updateLead(lead.customerId, await update()))}
          onAbbrechen={() => {
            setBearbeiten(false)
            setFehler(null)
          }}
          onFehler={setFehler}
        />
      ) : (
        <dl className="kv">
          {offen && (
            <>
              <dt>Follow-up</dt>
              <dd>
                {lead.followUpOn ? (
                  <span className={`tag ${leadFollowUpUeberfaellig(lead) ? 'crit' : 'warn'}`}>{datum(lead.followUpOn)}</span>
                ) : (
                  '–'
                )}
                {lead.followUpNote && <div className="small">{lead.followUpNote}</div>}
              </dd>
            </>
          )}
          {lead.status === 'LOST' && (
            <>
              <dt>Grund</dt>
              <dd>{lead.lostReason ?? '–'}</dd>
            </>
          )}
          <dt>Adresse</dt>
          <dd>
            {lead.street ?? ''} {ort(lead.postalCode, lead.city)}
          </dd>
          <dt>Ansprechpartner</dt>
          <dd>
            {lead.contact?.name ?? '–'}
            {lead.contact?.role && ` (${lead.contact.role})`}
          </dd>
          <dt>Telefon</dt>
          <dd>{lead.contact?.phone ?? '–'}</dd>
          <dt>E-Mail</dt>
          <dd>{lead.contact?.email ?? '–'}</dd>
          <dt>Quelle</dt>
          <dd>
            {lead.source ? QUELLE_LABEL[lead.source] : '–'}
            {lead.note?.eventName && ` · ${lead.note.eventName}`}
          </dd>
          <dt>Erfasst</dt>
          <dd>{datum(lead.note?.createdAt)}</dd>
          <dt>Erfasst von</dt>
          <dd>{lead.note?.createdByName ?? '–'}</dd>
          <dt>Kommentar</dt>
          <dd>{lead.note?.comment ?? '–'}</dd>
        </dl>
      )}

      {lead.note?.transcript && !bearbeiten && (
        <div className="stack-s">
          <div className="cap">Diktat (speech-service)</div>
          <div className="transcript">{lead.note.transcript}</div>
        </div>
      )}
    </div>
  )
}

type FormProps = {
  lead: Lead
  beschaeftigt: boolean
  /** update baut die Änderung (inkl. Geokodierung) erst, wenn das Speichern läuft */
  onSpeichern: (update: () => Promise<LeadUpdate>) => void
  onAbbrechen: () => void
  onFehler: (meldung: string) => void
}

type Felder = {
  name: string
  kontaktName: string
  rolle: string
  telefon: string
  email: string
  street: string
  postalCode: string
  city: string
  followUpOn: string
  followUpNote: string
}

const FELDER: { name: keyof Felder; label: string; typ?: string }[] = [
  { name: 'name', label: 'Betrieb / Name' },
  { name: 'kontaktName', label: 'Ansprechpartner' },
  { name: 'rolle', label: 'Funktion' },
  { name: 'telefon', label: 'Telefon', typ: 'tel' },
  { name: 'email', label: 'E-Mail', typ: 'email' },
  { name: 'street', label: 'Straße' },
  { name: 'postalCode', label: 'PLZ' },
  { name: 'city', label: 'Ort' },
]

const leerZuNull = (wert: string) => (wert.trim() === '' ? null : wert.trim())

function LeadForm({ lead, beschaeftigt, onSpeichern, onAbbrechen, onFehler }: FormProps) {
  const [felder, setFelder] = useState<Felder>({
    name: lead.name,
    kontaktName: lead.contact?.name ?? '',
    rolle: lead.contact?.role ?? '',
    telefon: lead.contact?.phone ?? '',
    email: lead.contact?.email ?? '',
    street: lead.street ?? '',
    postalCode: lead.postalCode ?? '',
    city: lead.city ?? '',
    followUpOn: lead.followUpOn ?? '',
    followUpNote: lead.followUpNote ?? '',
  })
  const offen = lead.status === 'LEAD' || lead.status === 'QUALIFIED'
  const setze = (name: keyof Felder, wert: string) => setFelder((f) => ({ ...f, [name]: wert }))

  function speichern(e: FormEvent) {
    e.preventDefault()
    if (felder.name.trim() === '') {
      onFehler('Der Name fehlt.')
      return
    }
    if (lead.contact && felder.kontaktName.trim() === '') {
      onFehler('Der Name des Ansprechpartners fehlt.')
      return
    }
    onSpeichern(async () => {
      const adresse = {
        street: leerZuNull(felder.street),
        postalCode: leerZuNull(felder.postalCode),
        city: leerZuNull(felder.city),
      }
      // Neue Adresse → neue Koordinaten (Karte, Empfehlungen); sonst bleiben die alten
      const adresseGeaendert =
        adresse.street !== lead.street || adresse.postalCode !== lead.postalCode || adresse.city !== lead.city
      let koordinaten = { latitude: lead.latitude, longitude: lead.longitude }
      if (adresseGeaendert) {
        const neu = await geocode({ ...adresse, name: null, company: null, role: null, phone: null, email: null })
        koordinaten = neu ?? { latitude: null, longitude: null }
      }
      return {
        name: felder.name.trim(),
        ...adresse,
        ...koordinaten,
        contact:
          felder.kontaktName.trim() === ''
            ? undefined
            : {
                name: felder.kontaktName.trim(),
                role: leerZuNull(felder.rolle),
                phone: leerZuNull(felder.telefon),
                email: leerZuNull(felder.email),
              },
        followUpOn: offen ? leerZuNull(felder.followUpOn) : null,
        followUpNote: offen ? leerZuNull(felder.followUpNote) : null,
      }
    })
  }

  return (
    <form className="stack" onSubmit={speichern}>
      {offen && (
        <div className="card card-b stack-s">
          <div className="cap">Follow-up</div>
          <label className="stack-s small">
            Nächster Kontakt
            <input type="date" value={felder.followUpOn} onChange={(e) => setze('followUpOn', e.target.value)} />
          </label>
          <label className="stack-s small">
            Was ist zu tun?
            <input
              type="text"
              maxLength={500}
              value={felder.followUpNote}
              placeholder="z. B. Angebot 8R 410 besprechen"
              onChange={(e) => setze('followUpNote', e.target.value)}
            />
          </label>
        </div>
      )}
      <div className="grid-2">
        {FELDER.map((feld) => (
          <label key={feld.name} className="stack-s small">
            {feld.label}
            <input type={feld.typ ?? 'text'} value={felder[feld.name]} onChange={(e) => setze(feld.name, e.target.value)} />
          </label>
        ))}
      </div>
      <div className="row">
        <button type="submit" className="btn sm primary" disabled={beschaeftigt}>
          {beschaeftigt ? 'Speichert …' : 'Speichern'}
        </button>
        <button type="button" className="btn sm ghost" disabled={beschaeftigt} onClick={onAbbrechen}>
          Abbrechen
        </button>
      </div>
    </form>
  )
}
