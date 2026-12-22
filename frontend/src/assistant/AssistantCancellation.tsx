import { useRef, useState } from 'react'
import { getTour } from '../api/terramaxApi'
import { hasRole, ROLES } from '../roles'
import {
  aktuelleAufgabe,
  variablen,
  abschliessen,
  boolean,
  string,
} from '../tour/engineApi'

type Props = {
  data: Record<string, unknown>
}

export default function AssistantCancellation({
  data,
}: Readonly<Props>) {

  const [busy, setBusy] = useState(false)
  const [finished, setFinished] = useState(false)
  const [notice, setNotice] = useState('')
  const running = useRef(false)

  const excluded =
    data.excludedCustomer as Record<string, unknown> | undefined

  const tourId = Number(data.tourId)
  const customerId = Number(excluded?.customerId)

  async function verifySavedCancellation() {
    for (let attempt = 0; attempt < 4; attempt++) {
      const updated = await getTour(tourId)

      const saved = updated.customers.find(
        (row) => String(row.customerId) === String(customerId),
      )

      if (saved?.status === 'UEBERSPRUNGEN') {
        setFinished(true)
        setNotice(
          'Absage erfolgreich gespeichert. Der Besuch wurde übersprungen.',
        )
        return
      }

      await new Promise<void>(
        (resolve) => window.setTimeout(resolve, 500),
      )
    }

    setFinished(true)
    setNotice(
      'Die Aktion wurde übermittelt. Der neue Tourenstatus konnte noch nicht bestätigt werden. Bitte prüfe die Besuchstour.',
    )
  }

  async function confirmCancellation() {
    if (running.current || finished) return

    if (!hasRole(ROLES.SALES_PROFESSIONAL)) {
      setNotice('Für diese Aktion ist die Sales-Rolle erforderlich.')
      return
    }

    running.current = true
    setBusy(true)
    setNotice('')

    let submitted = false
    let phase = 'Tour laden'

    try {
      const tour = await getTour(tourId)

      const customer = tour.customers.find(
        (row) => String(row.customerId) === String(customerId),
      )

      if (tour.status !== 'in_progress' &&
          tour.status !== 'planned') {
        setNotice(
          `Die Tour ist nicht aktiv. Status: ${tour.status}`,
        )
        return
      }

      if (!customer) {
        setNotice(
          'Der ausgewählte Kunde gehört nicht zu dieser Tour.',
        )
        return
      }

      if (customer.status !== 'OFFEN') {
        setNotice(
          `Der Besuch ist nicht mehr offen. Status: ${customer.status}`,
        )
        return
      }

      phase = 'Aktive Prozessaufgabe laden'
      const task = await aktuelleAufgabe()

      if (task?.taskDefinitionKey !== 'Task_BesuchVorbereiten') {
        setNotice(
          'Die Absage kann nur im Schritt „Besuch vorbereiten“ übernommen werden.',
        )
        return
      }

      if (!tour.processInstanceId ||
          task.processInstanceId !== tour.processInstanceId) {
        setNotice('Die aktive Prozessinstanz gehört zu einer anderen Tour.')
        return
      }

      phase = 'Prozessvariablen prüfen'
      const vars = await variablen(task.id)

      if (String(vars.tourId) !== String(tourId) ||
          String(vars.kunde?.kundeId) !== String(customerId)) {
        setNotice(
          'Dieser Kunde ist momentan nicht der aktuelle Halt. Bitte wähle ihn zunächst in der laufenden Tour aus.',
        )
        return
      }

      phase = 'Absage an Process Engine übermitteln'
      submitted = true

      await abschliessen(task.id, {
        besuchUeberspringen: boolean(true),
        ueberspringenGrund: string('Kunde hat abgesagt'),
      })

      phase = 'Gespeicherten Tourenstatus prüfen'

      await verifySavedCancellation()

    } catch {
      if (submitted) {
        setFinished(true)
        setNotice(
          `Fehler bei: ${phase}. Der endgültige Status ist unklar. Bitte lade die Tour neu.`,
        )
      } else {
        setNotice(
          `Fehler bei: ${phase}. Es wurde keine Absage übermittelt.`,
        )
      }

    } finally {
      if (submitted) {
        window.dispatchEvent(new Event('terramax-tour-changed'))
      }

      running.current = false
      setBusy(false)
    }
  }

  if (!excluded ||
      data.saved !== false ||
      !Number.isSafeInteger(tourId) ||
      !Number.isSafeInteger(customerId) ||
      tourId <= 0 ||
      customerId <= 0) {
    return null
  }

  return (
    <div className="assistant-cancellation">
      <small>
        Gespeicherten Besuch überspringen:
        {' '}{typeof excluded.name === 'string' ? excluded.name : 'Kunde'}
      </small>

      <button
        type="button"
        className="btn primary"
        disabled={busy || finished}
        onClick={() => void confirmCancellation()}
      >
        {busy
          ? 'Tour wird aktualisiert …'
          : 'Absage verbindlich bestätigen'}
      </button>

      {notice && (
        <output className="assistant-status">{notice}</output>
      )}
    </div>
  )
}
