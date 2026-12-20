import { useRef, useState } from 'react'

import { TourRoute } from '../tour/TourRoute'

import {
  formatKm,
  formatMinuten,
  gleicheReihenfolge,
  halteAusTour,
} from '../tour/route'

import { getTour } from '../api/terramaxApi'

import {
  aktuelleAufgabe,
  variablen,
  reihenfolgeAendern,
} from '../tour/engineApi'

import {
  aktuelleTour,
  gleicherStand,
  type OptimizationProposal,
} from './tourOptimization'

type Props = {
  proposal: OptimizationProposal
}

export default function AssistantTourOptimization({
  proposal,
}: Readonly<Props>) {
  const [busy, setBusy] = useState(false)
  const [finished, setFinished] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [notice, setNotice] = useState('')
  const running = useRef(false)

  const vorher = proposal.vorher
  const nachher = proposal.nachher

  async function confirm() {
    if (running.current || finished || !proposal.besser) {
      return
    }

    running.current = true
    setBusy(true)
    setNotice('')

    let submitted = false

    try {
      const aktuell = await aktuelleTour()

      if (!gleicherStand(aktuell, proposal.snapshot)) {
        setFinished(true)
        setNotice(
          'Die Tour hat sich inzwischen geändert. Bitte berechne einen neuen Vorschlag.',
        )
        return
      }

      const ids = proposal.halte.map(
        (halt) => halt.kundeId,
      )

      const offen = aktuell.halte.map(
        (halt) => halt.kundeId,
      )

      if (ids.length !== offen.length ||
          new Set(ids).size !== ids.length ||
          !offen.every((id) => ids.includes(id))) {
        setFinished(true)
        setNotice('Ungültige Besuchsreihenfolge.')
        return
      }

      submitted = true

      await reihenfolgeAendern(aktuell.taskId, ids)

      for (let attempt = 0; attempt < 4; attempt++) {
        const tour = await getTour(aktuell.tourId)

        const gespeichert = halteAusTour(tour)
          .filter((halt) => halt.status === 'OFFEN')

        const task = await aktuelleAufgabe()

        if (task &&
            task.processInstanceId === aktuell.processInstanceId &&
            task.taskDefinitionKey === 'Task_BesuchVorbereiten' &&
            gleicheReihenfolge(gespeichert, proposal.halte)) {

          const vars = await variablen(task.id)

          if (String(vars.kunde?.kundeId) === ids[0]) {
            setFinished(true)
            setNotice(
              'Optimierte Reihenfolge erfolgreich gespeichert. ' +
              'Nächster Kunde: ' +
              proposal.halte[0].name,
            )
            return
          }
        }

        await new Promise<void>(
          (resolve) => window.setTimeout(resolve, 500),
        )
      }

      setFinished(true)
      setNotice(
        'Die Änderung wurde übermittelt, konnte aber noch nicht bestätigt werden. Bitte prüfe die laufende Tour.',
      )

    } catch {
      if (submitted) {
        setFinished(true)
        setNotice(
          'Der endgültige Status ist unklar. Bitte prüfe die Tour, bevor du erneut optimierst.',
        )
      } else {
        setNotice(
          'Die Tour konnte nicht geprüft werden. Es wurde keine Änderung übermittelt.',
        )
      }
    } finally {
      if (submitted) {
        window.dispatchEvent(
          new Event('terramax-tour-changed'),
        )
      }

      running.current = false
      setBusy(false)
    }
  }

  return (
    <div className="assistant-cancellation">
      <strong>Intelligenter Routenvorschlag</strong>

      <small>
        {proposal.geprueft} von {proposal.angefragt}
        {' '}Routen erfolgreich verglichen
      </small>

      <div className="assistant-optimization-grid">
        <div>
          <small>Bisherige Route</small>
          <strong>{formatMinuten(vorher.minuten)}</strong>
          <span>{formatKm(vorher.km)}</span>
        </div>

        <div>
          <small>Beste gefundene Route</small>
          <strong>{formatMinuten(nachher.minuten)}</strong>
          <span>{formatKm(nachher.km)}</span>
        </div>
      </div>

      {proposal.besser ? (
        <strong className="assistant-optimization-saving">
          Zeitersparnis:
          {' '}{formatMinuten(
            vorher.minuten - nachher.minuten,
          )}
        </strong>
      ) : (
        <p>
          Keine bessere Reihenfolge unter den
          geprüften Alternativen gefunden.
          Die Tour bleibt unverändert.
        </p>
      )}

      <ol>
        {proposal.halte.map((halt) => (
          <li key={halt.kundeId}>
            {halt.name}
          </li>
        ))}
      </ol>

      <button
        type="button"
        className="btn"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? 'Route ausblenden' : 'Route anzeigen'}
      </button>

      {expanded && (
        <div className="assistant-tour-map">
          <TourRoute
            basis={proposal.snapshot.basis}
            ansicht={{
              art: 'entwurf',
              titel: 'Optimierte verbleibende Tour',
              halte: proposal.halte,
            }}
          />
        </div>
      )}

      {proposal.besser && (
        <button
          type="button"
          className="btn primary"
          disabled={busy || finished}
          onClick={() => void confirm()}
        >
          {busy
            ? 'Tour wird aktualisiert …'
            : 'Optimierte Route übernehmen'}
        </button>
      )}

      {notice && <small role="status">{notice}</small>}

      <small className="map-assistant-note">
        Vergleich ab Händlerstandort mit Rückkehr.
        Abgeschlossene und übersprungene Besuche
        bleiben unverändert.
      </small>
    </div>
  )
}
