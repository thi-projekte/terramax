import { useRef, useState } from 'react'

import {
  getFollowUpTasks,
  completeFollowUpTask,
  type FollowUpTask,
} from '../api/followUpApi'

type Props = {
  task: FollowUpTask
}

export default function AssistantTaskCompletion({
  task,
}: Readonly<Props>) {

  const [busy, setBusy] = useState(false)
  const [finished, setFinished] = useState(false)
  const [notice, setNotice] = useState('')
  const running = useRef(false)

  async function confirm() {
    if (running.current || finished) return

    running.current = true
    setBusy(true)
    setNotice('')

    let submitted = false

    try {
      const current = (await getFollowUpTasks())
        .find((row) => row.id === task.id)

      if (!current) {
        setNotice('Die Aufgabe ist nicht mehr verfügbar.')
        setFinished(true)
        return
      }

      if (current.status === 'COMPLETED') {
        setNotice('Diese Aufgabe ist bereits erledigt.')
        setFinished(true)
        return
      }

      if (
        current.title !== task.title ||
        current.customerId !== task.customerId ||
        current.protocolId !== task.protocolId ||
        current.dueOn !== task.dueOn
      ) {
        setNotice(
          'Die Aufgabe wurde geändert. Bitte frage sie erneut ab.',
        )
        setFinished(true)
        return
      }

      submitted = true

      const updated = await completeFollowUpTask(task.id)

      if (
        updated.id !== task.id ||
        updated.status !== 'COMPLETED'
      ) {
        throw new Error('Status nicht bestätigt.')
      }

      setFinished(true)

      setNotice(
        `Aufgabe A-${task.id} wurde erfolgreich als erledigt gespeichert.`,
      )

    } catch {
      if (submitted) {
        setFinished(true)
        setNotice(
          'Der gespeicherte Status konnte nicht sicher bestätigt werden. Bitte frage deine Aufgaben erneut ab.',
        )
      } else {
        setNotice(
          'Die Aufgabe konnte nicht geprüft werden. Es wurde keine Änderung übermittelt.',
        )
      }
    } finally {
      if (submitted) {
        window.dispatchEvent(
          new Event('terramax-followups-changed'),
        )
      }

      running.current = false
      setBusy(false)
    }
  }

  return (
    <div className="assistant-cancellation">
      <strong>Aufgabe A-{task.id}</strong>

      <span>{task.title}</span>

      <small>Kunde: {task.customerName}</small>

      <small>
        Fällig: {task.dueOn ?? 'Nicht festgelegt'}
      </small>

      <button
        type="button"
        className="btn primary"
        disabled={busy || finished}
        onClick={() => void confirm()}
      >
        {busy
          ? 'Aufgabe wird aktualisiert …'
          : 'Aufgabe verbindlich als erledigt markieren'}
      </button>

      {notice && <output className="assistant-status">{notice}</output>}
    </div>
  )
}
