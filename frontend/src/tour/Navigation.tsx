import { useState } from 'react'
import type { Protocol } from '../api/terramaxApi'
import { datum } from '../ui/format'
import type { Kunde, TourVariablen } from './engineApi'
import {
  besuchStand,
  protokollFuer,
  schrittName,
  schrittStaende,
  vorheriger,
  zaehlen,
  type Ansicht,
  type BesuchsSchritt,
  type BesuchStand,
} from './fortschritt'
import { LeadTag } from './LeadHinzufuegen'
import { KundeInfo } from './Schritte'
import { useTourDetails, type TourDetails } from './tourDetails'

// Navigation in der Besuchstour (#180): Schritt-Navigation, Übersicht aller Besuche und erledigte Schritte zum
// Nachlesen. Die Schritte eines Besuchs gibt das BPMN-Modell vor, erledigte sind nur zu lesen. Offene Besuche lassen
// sich zwischen zwei Besuchen umsortieren ("Reihenfolge ändern" im Modell).

function uhrzeit(iso: string | undefined): string | null {
  return iso ? new Date(iso).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' }) : null
}

// --- Schritt-Navigation über dem Schritt ---

export function TourStepper({
  aktuell,
  bildschirm,
  plan,
  onOeffnen,
  onAktuell,
}: Readonly<{
  /** Offene Aufgabe der Engine (taskDefinitionKey) */
  aktuell: string
  /** Was gerade zu sehen ist: Ansicht oder aktueller Schritt */
  bildschirm: string
  plan: Kunde[]
  onOeffnen: (ansicht: Ansicht) => void
  onAktuell: () => void
}>) {
  const { erledigt, gesamt } = zaehlen(plan)
  const zurueck = vorheriger(bildschirm)

  return (
    <nav className="tour-stepper" aria-label="Schritte des Besuchs">
      {zurueck && (
        <button type="button" className="tour-zurueck" onClick={() => onOeffnen(zurueck)}>
          ‹ Zurück
        </button>
      )}
      <ol>
        <li>
          <button
            type="button"
            aria-current={bildschirm === 'uebersicht' ? 'step' : undefined}
            onClick={() => onOeffnen('uebersicht')}
          >
            Besuche {erledigt}/{gesamt}
          </button>
        </li>
        {schrittStaende(aktuell).map((schritt, i) => (
          <li key={schritt.key} className={schritt.stand}>
            {schritt.stand === 'offen' ? (
              <span>
                {i + 1}. {schritt.label}
              </span>
            ) : (
              <button
                type="button"
                aria-current={bildschirm === schritt.key ? 'step' : undefined}
                aria-label={schritt.stand === 'erledigt' ? `${schritt.label} (erledigt, nachlesen)` : undefined}
                onClick={() => (schritt.stand === 'aktuell' ? onAktuell() : onOeffnen(schritt.key))}
              >
                {schritt.stand === 'erledigt' ? '✓' : `${i + 1}.`} {schritt.label}
              </button>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}

// --- Übersicht aller Besuche ---

const STAND_TEXT: Record<BesuchStand, string> = {
  dokumentiert: 'dokumentiert',
  uebersprungen: 'übersprungen',
  aktuell: 'jetzt',
  offen: 'offen',
}

export type Abgeschlossen = { name: string; ergebnis: 'dokumentiert' | 'uebersprungen' }

export function BesuchsUebersicht({
  plan,
  kundeId,
  tourId,
  abgeschlossen,
  weiterText,
  onWeiter,
  onZuerst,
  busy,
}: Readonly<{
  plan: Kunde[]
  /** Kunde des laufenden Besuchs */
  kundeId?: string
  tourId?: number
  /** Gerade beendeter Besuch: Die Übersicht kommt dann statt des direkten Sprungs zum nächsten Besuch */
  abgeschlossen: Abgeschlossen | null
  weiterText: string
  onWeiter: () => void
  /** Offenen Besuch vorziehen; fehlt, solange ein Besuch läuft (dann lässt sich nicht umsortieren) */
  onZuerst?: (kunde: Kunde) => void
  busy: boolean
}>) {
  const weitereOffen = plan.some((kunde) => besuchStand(kunde, kundeId) === 'offen')

  return (
    <div className="tour-card">
      <h3>Besuche der Tour</h3>
      {abgeschlossen && (
        <p className="tour-hint" role="status">
          Besuch bei <strong>{abgeschlossen.name}</strong> {STAND_TEXT[abgeschlossen.ergebnis]}.
        </p>
      )}
      <Fortschritt {...zaehlen(plan)} />
      <BesuchsListe plan={plan} kundeId={kundeId} tourId={tourId} onOeffnen={onWeiter} onZuerst={onZuerst} busy={busy} />
      {weitereOffen && !onZuerst && (
        <p className="tour-leise">Die Reihenfolge kannst du ändern, sobald der laufende Besuch fertig ist.</p>
      )}
      <div className="tour-actions">
        <button type="button" className="primary" disabled={busy} onClick={onWeiter}>
          {weiterText}
        </button>
      </div>
    </div>
  )
}

/** Alle Besuche mit Status; erledigte lassen sich nachlesen, offene ansehen und vorziehen. */
export function BesuchsListe({
  plan,
  kundeId,
  tourId,
  onOeffnen,
  onZuerst,
  busy,
}: Readonly<{
  plan: Kunde[]
  kundeId?: string
  tourId?: number
  /** Laufenden Besuch öffnen; ohne onOeffnen zeigt er wie die offenen nur die Kundendaten */
  onOeffnen?: () => void
  onZuerst?: (kunde: Kunde) => void
  busy: boolean
}>) {
  const [aufgeklappt, setAufgeklappt] = useState<string | null>(null)
  const { details, laden } = useTourDetails(tourId)

  // Vorziehen geht nur für Besuche, die noch kommen. Ein Besuch davor kann offen geblieben sein, wenn TerraMax ihn
  // nicht gespeichert hat; die Tour ist dann schon weiter.
  const platzAktuell = plan.findIndex((kunde) => kunde.kundeId === kundeId)

  const umschalten = (kunde: Kunde, erledigt: boolean) => {
    setAufgeklappt(aufgeklappt === kunde.kundeId ? null : kunde.kundeId)
    if (erledigt) laden()
  }

  return (
    <ol className="tour-plan tour-besuchsliste">
      {plan.map((kunde, platz) => {
        const stand = besuchStand(kunde, kundeId)
        const erledigt = stand === 'dokumentiert' || stand === 'uebersprungen'
        const offen = aufgeklappt === kunde.kundeId
        return (
          <li key={kunde.kundeId} className={stand === 'aktuell' ? 'aktuell' : undefined}>
            <span className="tour-plan-name">
              <span>
                <strong>{kunde.name}</strong>
                {kunde.ort && <> · {kunde.ort}</>} <LeadTag lead={kunde.lead} />
              </span>
              <span className="tour-links">
                {stand === 'aktuell' && onOeffnen ? (
                  <button type="button" className="tour-link" onClick={onOeffnen}>
                    Öffnen
                  </button>
                ) : (
                  <button
                    type="button"
                    className="tour-link"
                    aria-expanded={offen}
                    onClick={() => umschalten(kunde, erledigt)}
                  >
                    {offen ? 'Zuklappen' : erledigt ? 'Nachlesen' : 'Details'}
                  </button>
                )}
                {stand === 'offen' && onZuerst && platz > platzAktuell && (
                  <button type="button" className="tour-link" disabled={busy} onClick={() => onZuerst(kunde)}>
                    Zuerst besuchen
                  </button>
                )}
              </span>
            </span>
            <span className={`tour-status ${stand}`}>{STAND_TEXT[stand]}</span>
            {offen &&
              (erledigt ? (
                <BesuchDetails kunde={kunde} stand={stand} details={details} />
              ) : (
                <div className="tour-details">
                  <KundeInfo kunde={kunde} />
                </div>
              ))}
          </li>
        )
      })}
    </ol>
  )
}

/** Zähler und Fortschrittsbalken über der Liste der Besuche (Übersicht und Tourabschluss). */
export function Fortschritt({
  dokumentiert,
  uebersprungen,
  erledigt,
  gesamt,
}: Readonly<{ dokumentiert: number; uebersprungen: number; erledigt: number; gesamt: number }>) {
  return (
    <>
      <p>
        {dokumentiert} dokumentiert · {uebersprungen} übersprungen · {gesamt - erledigt} offen
      </p>
      <div
        className="tour-fortschritt"
        role="progressbar"
        aria-label="Erledigte Besuche"
        aria-valuemin={0}
        aria-valuemax={gesamt}
        aria-valuenow={erledigt}
      >
        <span style={{ width: `${gesamt ? (erledigt / gesamt) * 100 : 0}%` }} />
      </div>
    </>
  )
}

function BesuchDetails({ kunde, stand, details }: Readonly<{ kunde: Kunde; stand: BesuchStand; details: TourDetails }>) {
  if (details.status !== 'da') return <DetailsHinweis details={details} />

  if (stand === 'uebersprungen') {
    const halt = details.tour.customers.find((h) => String(h.customerId) === kunde.kundeId)
    return <p className="tour-details">Grund: {halt?.skipReason ?? '–'}</p>
  }

  const protokoll = protokollFuer(details.protokolle, kunde.kundeId)
  return protokoll ? <ProtokollLesen protokoll={protokoll} /> : <p className="tour-details">Kein Protokoll gespeichert.</p>
}

/** Solange die Details aus TerraMax noch nicht da sind: Laden, Fehler oder "keine Details". */
export function DetailsHinweis({ details }: Readonly<{ details: TourDetails }>) {
  if (details.status === 'aus') return <p className="tour-details">Für diese Tour liegen keine Details in TerraMax.</p>
  if (details.status === 'fehler') {
    return <p className="tour-details">Details konnten nicht geladen werden: {details.meldung}</p>
  }
  return <p className="tour-details">Wird geladen …</p>
}

/** Gespeichertes Protokoll zum Lesen. */
export function ProtokollLesen({ protokoll }: Readonly<{ protokoll: Protocol }>) {
  return (
    <dl className="tour-kunde tour-details">
      <dt>Gesprächspartner</dt>
      <dd>{protokoll.contactPerson ?? '–'}</dd>
      <dt>Themen</dt>
      <dd>{protokoll.topics.join(', ') || '–'}</dd>
      <dt>Ergebnis</dt>
      <dd>{protokoll.outcome ?? '–'}</dd>
      <dt>Nächste Schritte</dt>
      <dd>{protokoll.nextSteps.join(', ') || '–'}</dd>
      <dt>Follow-up am</dt>
      <dd>{datum(protokoll.followUpDate)}</dd>
    </dl>
  )
}

// --- Erledigter Schritt des laufenden Besuchs, zum Nachlesen ---

export function SchrittNachlesen({
  schritt,
  kunde,
  vars,
  weiterText,
  onWeiter,
}: Readonly<{ schritt: BesuchsSchritt; kunde: Kunde; vars: TourVariablen; weiterText: string; onWeiter: () => void }>) {
  const begonnen = uhrzeit(vars.besuchBegonnenAm)
  const beendet = uhrzeit(vars.besuchAbgeschlossenAm)

  return (
    <div className="tour-card">
      <h3>
        {schrittName(schritt)} <span className="tour-status dokumentiert">erledigt</span>
      </h3>

      {schritt === 'Task_BesuchVorbereiten' && (
        <>
          <KundeInfo kunde={kunde} />
          {begonnen && <p>Besuch begonnen um {begonnen} Uhr.</p>}
        </>
      )}

      {schritt === 'Task_BesuchDurchfuehren' && (
        <p>
          Besuch bei <strong>{kunde.name}</strong>
          {begonnen && ` von ${begonnen}`}
          {beendet && ` bis ${beendet} Uhr`}.
        </p>
      )}

      {schritt === 'Task_SprachnotizAufnehmen' &&
        (vars.transkript ? (
          <>
            <p>Transkript deiner Sprachnotiz:</p>
            <p className="tour-transkript">{vars.transkript}</p>
          </>
        ) : (
          <p>Ohne Sprachnotiz weiter: Das Protokoll füllst du selbst aus.</p>
        ))}

      <p className="tour-leise">Erledigte Schritte kannst du nachlesen, aber nicht mehr ändern.</p>
      <div className="tour-actions">
        <button type="button" className="primary" onClick={onWeiter}>
          {weiterText}
        </button>
      </div>
    </div>
  )
}
