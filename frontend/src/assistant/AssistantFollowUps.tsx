import { useRef, useState } from 'react'

import { createFollowUpTasks } from '../api/followUpApi'
import type { FollowUpDraft } from './followUpLogic'

type Props = {
  draft: FollowUpDraft
}

export default function AssistantFollowUps({
  draft,
}: Readonly<Props>) {

  const [rows, setRows] = useState(
    draft.titles.map((title) => ({
      title,
      selected: true,
      dueOn: '',
    })),
  )

  const [busy, setBusy] = useState(false)
  const [finished, setFinished] = useState(false)
  const [notice, setNotice] = useState('')
  const running = useRef(false)

  async function save() {
    if (running.current || finished) return

    const tasks = rows
      .filter((row) => row.selected)
      .map((row) => ({
        title: row.title,
        dueOn: row.dueOn || null,
      }))

    if (!tasks.length) return

    running.current = true
    setBusy(true)
    setNotice('')

    try {
      const saved = await createFollowUpTasks(
        draft.protocolId,
        tasks,
      )

      setFinished(true)

      setNotice(
        `${saved.length} Folgeaufgaben sind gespeichert. ` +
        'Du findest sie unter „Aufgaben“. ' +
        'Bereits vorhandene Aufgaben wurden nicht dupliziert.',
      )

      window.dispatchEvent(
        new Event('terramax-followups-changed'),
      )

    } catch {
      setNotice(
        'Folgeaufgaben konnten nicht bestätigt werden. ' +
        'Bitte prüfe deine Aufgabenliste. ' +
        'Beim erneuten Versuch werden bestehende Aufgaben nicht dupliziert.',
      )
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  return (
    <div className="assistant-cancellation">

      <strong>Vorgeschlagene Folgeaufgaben</strong>
      <small>
        {draft.customerName}
        {' · '}Protokoll P-{draft.protocolId}
      </small>

      {draft.suggestedDate && (
        <small>
          Follow-up-Datum im Protokoll:
          {' '}{draft.suggestedDate}
        </small>
      )}

      {rows.map((row, index) => (
        <div key={row.title} className="stack-s">

          <label>
            <input
              type="checkbox"
              checked={row.selected}
              disabled={busy || finished}
              onChange={(event) =>
                setRows((previous) =>
                  previous.map((item, i) =>
                    i === index
                      ? {
                          ...item,
                          selected: event.target.checked,
                        }
                      : item,
                  ),
                )
              }
            />
            {' '}{row.title}
          </label>

          <label>
            Fälligkeitsdatum{' '}
            <input
              type="date"
              value={row.dueOn}
              disabled={busy || finished || !row.selected}
              onChange={(event) =>
                setRows((previous) =>
                  previous.map((item, i) =>
                    i === index
                      ? {
                          ...item,
                          dueOn: event.target.value,
                        }
                      : item,
                  ),
                )
              }
            />
          </label>
        </div>
      ))}

      <button
        type="button"
        className="btn primary"
        disabled={
          busy || finished ||
          !rows.some((row) => row.selected)
        }
        onClick={() => void save()}
      >
        {busy
          ? 'Aufgaben werden gespeichert …'
          : 'Ausgewählte Folgeaufgaben erstellen'}
      </button>

      {notice && <output className="assistant-status">{notice}</output>}

    </div>
  )
}
