import { withOccurrenceKeys } from './stableListKeys'
import { useRef, useState } from 'react'

import {
  abschliessen,
  aktuelleAufgabe,
  variablen,
  boolean,
  json,
  string,
} from '../tour/engineApi'

import { toProtokoll } from '../speech/tourProtocol'

import {
  aktuellerProtokollBesuch,
  type ProtocolDraft,
} from './protocolAssistantLogic'

type Props = {
  draft: ProtocolDraft
}

export default function AssistantProtocol({
  draft,
}: Readonly<Props>) {

  const [busy, setBusy] = useState(false)
  const [finished, setFinished] = useState(false)
  const [notice, setNotice] = useState('')
  const running = useRef(false)

  const p = draft.protocol

  async function uebernehmen() {
    if (running.current || finished) return

    running.current = true
    setBusy(true)
    setNotice('')

    let submitted = false

    try {
      const current = await aktuellerProtokollBesuch(
        draft.taskId,
      )

      if (current.tourId !== draft.tourId ||
          current.customerId !== draft.customerId ||
          current.processInstanceId !== draft.processInstanceId) {
        setFinished(true)
        setNotice(
          'Der aktuelle Besuch stimmt nicht mehr mit diesem Entwurf überein.',
        )
        return
      }

      submitted = true

      await abschliessen(draft.taskId, {
        sprachnotizVorhanden: boolean(false),
        protokollEntwurf: json(toProtokoll(p)),
        transkript: string(draft.transcript),
      })

      const task = await aktuelleAufgabe()

      if (task?.taskDefinitionKey === 'Task_ProtokollPruefen' &&
          task.processInstanceId === draft.processInstanceId) {
        const vars = await variablen(task.id)

        if (String(vars.kunde?.kundeId) === String(draft.customerId) &&
            String(vars.tourId) === String(draft.tourId)) {
          setFinished(true)
          setNotice(
            'Entwurf erfolgreich übernommen. Öffne die Besuchstour, prüfe das Protokoll und bestätige es dort.',
          )
          return
        }
      }

      setFinished(true)
      setNotice(
        'Entwurf übermittelt. Bitte prüfe den aktuellen Schritt deiner Besuchstour.',
      )

    } catch (error) {
      if (submitted) {
        setFinished(true)
        setNotice(
          'Der Prozessstatus konnte nicht bestätigt werden. Bitte lade die Besuchstour neu.',
        )
      } else {
        setNotice(
          error instanceof Error
            ? error.message
            : 'Der Besuch konnte nicht geprüft werden.',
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
      <strong>KI-Besuchsprotokoll – Entwurf</strong>
      <small>{draft.customerName}</small>

      <strong>Gesprächspartner</strong>
      <span>{p.contactPerson ?? 'Nicht erfasst'}</span>

      <strong>Gesprächsthemen</strong>
      <ul>
        {withOccurrenceKeys(p.topics, thema => thema).map(({ key, value: thema }) => (
          <li key={key}>{thema}</li>
        ))}
      </ul>

      <strong>Gesprächsergebnis</strong>
      <span>{p.outcome ?? 'Nicht erfasst'}</span>

      <strong>Nächste Schritte</strong>
      <ul>
        {withOccurrenceKeys(p.nextSteps, schritt => schritt).map(({ key, value: schritt }) => (
          <li key={key}>{schritt}</li>
        ))}
      </ul>

      <strong>Follow-up</strong>
      <span>{p.followUpDate ?? 'Kein Termin erfasst'}</span>

      <details>
        <summary>Originalnotiz anzeigen</summary>
        <p>{draft.transcript}</p>
      </details>

      <button
        type="button"
        className="btn primary"
        disabled={busy || finished}
        onClick={() => void uebernehmen()}
      >
        {busy
          ? 'Entwurf wird übernommen …'
          : 'Entwurf zur Protokollprüfung übernehmen'}
      </button>

      {notice && <output className="assistant-status">{notice}</output>}

      <small className="map-assistant-note">
        KI-generierter Entwurf. Bitte überprüfe
        die Angaben vor dem endgültigen Speichern.
      </small>
    </div>
  )
}
