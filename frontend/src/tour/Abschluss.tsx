import { useState } from 'react'
import { updateProtocol, type Protocol } from '../api/terramaxApi'
import { toProtokoll, toVisitProtocol } from '../speech/tourProtocol'
import { datum } from '../ui/format'
import type { Besuch, Kunde, Protokoll, Touruebersicht } from './engineApi'
import { protokollFuer, zaehlen } from './fortschritt'
import { useGemerkt } from './gemerkt'
import { LeadTag } from './LeadHinzufuegen'
import { BesuchsListe, DetailsHinweis, Fortschritt, ProtokollLesen } from './Navigation'
import { ProtokollFelder } from './Schritte'
import { useTourDetails, type TourDetails } from './tourDetails'

// Tour abbrechen: erst die Übersicht mit dem bisherigen Stand, dann bestätigen. Bis dahin ist an der Tour nichts geändert.

export function TourAbbrechen({
  plan,
  kunde,
  tourId,
  besuchLaeuft,
  onZurueck,
  onBestaetigen,
  busy,
}: Readonly<{
  plan: Kunde[]
  /** Kunde des aktuellen Besuchs */
  kunde: Kunde
  tourId?: number
  /** Besuch schon begonnen: Er geht beim Abbrechen verloren */
  besuchLaeuft: boolean
  onZurueck: () => void
  onBestaetigen: () => void
  busy: boolean
}>) {
  return (
    <div className="tour-card">
      <h3>Tour abbrechen?</h3>
      <p>
        Das ist dein Stand. Dokumentierte Besuche bleiben gespeichert, offene bleiben offen. Eine abgebrochene Tour lässt
        sich nicht fortsetzen.
      </p>
      <Fortschritt {...zaehlen(plan)} />
      <BesuchsListe plan={plan} kundeId={kunde.kundeId} tourId={tourId} busy={busy} />
      {besuchLaeuft && (
        <p className="tour-hint">
          Der laufende Besuch bei <strong>{kunde.name}</strong> ist noch nicht dokumentiert. Beim Abbrechen gehen seine
          Eingaben verloren.
        </p>
      )}
      <div className="tour-actions">
        <button type="button" disabled={busy} onClick={onZurueck}>
          Zurück zur Tour
        </button>
        <button type="button" className="primary" disabled={busy} onClick={onBestaetigen}>
          Abbrechen bestätigen
        </button>
      </div>
    </div>
  )
}

// Tour abschließen (terramax:tour-uebersicht), #180: Gesamtübersicht, bevor die Tour endet. Jeder Besuch lässt sich
// öffnen, Protokolle kann der Ersteller hier noch korrigieren (PUT /protocols/{id} im terramax-service). Erst
// "Tour abschließen" beendet den Prozess. Geöffnete Besuche und angefangene Änderungen bleiben auch nach Neuladen.

const STATUS_TEXT = { DOKUMENTIERT: 'dokumentiert', UEBERSPRUNGEN: 'übersprungen', OFFEN: 'offen' } as const

/** Protokoll, das gerade bearbeitet wird, mit den Eingaben im Formular */
type Bearbeitung = { protokollId: number; formular: Protokoll }

type Meldung = { art: 'ok' | 'fehler'; text: string }

export function TourAbschliessen({
  aufgabe,
  uebersicht,
  tourId,
  onSubmit,
  busy,
}: Readonly<{
  /** ID der User Task, unter der geöffnete Besuche und Änderungen gemerkt werden */
  aufgabe: string
  uebersicht: Touruebersicht
  tourId?: number
  onSubmit: () => void
  busy: boolean
}>) {
  // Die Übersicht ist der Moment zum Prüfen: Protokolle gleich mitladen, damit "Öffnen" sofort etwas zeigt
  const { details, ersetzen } = useTourDetails(tourId, true)
  const [aufgeklappt, setAufgeklappt] = useGemerkt<string | null>(aufgabe, 'aufgeklappt', null)
  const [bearbeitung, setBearbeitung] = useGemerkt<Bearbeitung | null>(aufgabe, 'bearbeitung', null)
  const [speichert, setSpeichert] = useState(false)
  const [meldung, setMeldung] = useState<Meldung | null>(null)
  const erledigt = uebersicht.anzahlDokumentiert + uebersicht.anzahlUebersprungen

  const speichern = async (original: Protocol, name: string) => {
    if (!bearbeitung) return
    setSpeichert(true)
    setMeldung(null)
    try {
      // PUT ersetzt alle Inhaltsfelder: das Transkript der Sprachnotiz unverändert mitschicken
      const gespeichert = await updateProtocol(original.id, {
        ...toVisitProtocol(bearbeitung.formular),
        transcript: original.transcript,
      })
      ersetzen(gespeichert)
      setBearbeitung(null)
      setMeldung({ art: 'ok', text: `Protokoll für ${name} gespeichert.` })
    } catch (e) {
      setMeldung({ art: 'fehler', text: e instanceof Error ? e.message : 'Protokoll konnte nicht gespeichert werden' })
    } finally {
      setSpeichert(false)
    }
  }

  return (
    <div className="tour-card">
      <h3>Tourübersicht {datum(uebersicht.tourDatum)}</h3>
      <p>
        Prüfe deine Besuche, bevor du die Tour abschließt. Protokolle kannst du öffnen und noch korrigieren; danach
        findest du sie unter „Protokolle“.
      </p>
      <Fortschritt
        dokumentiert={uebersicht.anzahlDokumentiert}
        uebersprungen={uebersicht.anzahlUebersprungen}
        erledigt={erledigt}
        gesamt={uebersicht.besuche.length}
      />
      <ol className="tour-plan tour-besuchsliste">
        {uebersicht.besuche.map((besuch) => {
          const offen = aufgeklappt === besuch.kundeId
          return (
            <li key={besuch.kundeId}>
              <span className="tour-plan-name">
                <span>
                  <strong>{besuch.name}</strong>
                  {besuch.ort && <> · {besuch.ort}</>} <LeadTag lead={besuch.lead} />
                </span>
                {besuch.status === 'UEBERSPRUNGEN' && <small>Grund: {besuch.grund || '–'}</small>}
                {besuch.status === 'OFFEN' && <small>nicht besucht</small>}
                {besuch.status === 'DOKUMENTIERT' && (
                  <button
                    type="button"
                    className="tour-link"
                    aria-expanded={offen}
                    onClick={() => setAufgeklappt(offen ? null : besuch.kundeId)}
                  >
                    {offen ? 'Zuklappen' : 'Protokoll öffnen'}
                  </button>
                )}
              </span>
              <span className={`tour-status ${besuch.status.toLowerCase()}`}>{STATUS_TEXT[besuch.status]}</span>
              {offen && (
                <ProtokollBereich
                  besuch={besuch}
                  details={details}
                  bearbeitung={bearbeitung}
                  speichert={speichert}
                  onBearbeiten={(protokoll) => {
                    setMeldung(null)
                    setBearbeitung({ protokollId: protokoll.id, formular: toProtokoll(protokoll) })
                  }}
                  onAendern={(formular) => bearbeitung && setBearbeitung({ ...bearbeitung, formular })}
                  onAbbrechen={() => setBearbeitung(null)}
                  onSpeichern={(protokoll) => speichern(protokoll, besuch.name)}
                />
              )}
            </li>
          )
        })}
      </ol>
      {meldung && (
        <p className={meldung.art === 'ok' ? 'tour-hint' : 'tour-error'} role={meldung.art === 'ok' ? 'status' : 'alert'}>
          {meldung.text}
        </p>
      )}
      {bearbeitung && <p className="tour-leise">Speichere oder verwirf zuerst deine Änderungen am Protokoll.</p>}
      <div className="tour-actions">
        <button type="button" className="primary" disabled={busy || speichert || bearbeitung !== null} onClick={onSubmit}>
          Tour abschließen
        </button>
      </div>
    </div>
  )
}

function ProtokollBereich({
  besuch,
  details,
  bearbeitung,
  speichert,
  onBearbeiten,
  onAendern,
  onAbbrechen,
  onSpeichern,
}: Readonly<{
  besuch: Besuch
  details: TourDetails
  bearbeitung: Bearbeitung | null
  speichert: boolean
  onBearbeiten: (protokoll: Protocol) => void
  onAendern: (formular: Protokoll) => void
  onAbbrechen: () => void
  onSpeichern: (protokoll: Protocol) => void
}>) {
  if (details.status !== 'da') return <DetailsHinweis details={details} />
  const protokoll = protokollFuer(details.protokolle, besuch.kundeId, besuch.protokollIds)
  if (!protokoll) return <p className="tour-details">Kein Protokoll gespeichert.</p>

  if (bearbeitung?.protokollId === protokoll.id) {
    return (
      <form
        className="tour-details tour-bearbeiten"
        onSubmit={(e) => {
          e.preventDefault()
          onSpeichern(protokoll)
        }}
      >
        <ProtokollFelder protokoll={bearbeitung.formular} onChange={onAendern} />
        <div className="tour-actions">
          <button type="button" disabled={speichert} onClick={onAbbrechen}>
            Verwerfen
          </button>
          <button type="submit" className="primary" disabled={speichert}>
            {speichert ? 'Wird gespeichert …' : 'Änderungen speichern'}
          </button>
        </div>
      </form>
    )
  }

  return (
    <div className="tour-protokoll">
      <ProtokollLesen protokoll={protokoll} />
      <button type="button" disabled={bearbeitung !== null} onClick={() => onBearbeiten(protokoll)}>
        Bearbeiten
      </button>
    </div>
  )
}
