import { useEffect, useState } from 'react'
import { Card } from '../ui/components'

import {
  getFollowUpTasks,
  completeFollowUpTask,
  type FollowUpTask,
} from '../api/followUpApi'

export default function Aufgaben() {

  const [tasks, setTasks] = useState<FollowUpTask[]>([])
  const [filter, setFilter] = useState<
    'OPEN' | 'COMPLETED' | 'ALL'
  >('OPEN')

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    const listener = () => setRefresh((n) => n + 1)

    window.addEventListener(
      'terramax-followups-changed',
      listener,
    )

    return () => window.removeEventListener(
      'terramax-followups-changed',
      listener,
    )
  }, [])

  useEffect(() => {
    let active = true

    getFollowUpTasks()
      .then((rows) => {
        if (active) {
          setTasks(rows)
          setError('')
        }
      })
      .catch(() => {
        if (active) {
          setError('Aufgaben konnten nicht geladen werden.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [refresh])

  async function complete(task: FollowUpTask) {
    if (busy !== null) return

    setBusy(task.id)
    setError('')

    try {
      const updated = await completeFollowUpTask(task.id)

      setTasks((rows) =>
        rows.map((row) =>
          row.id === task.id ? updated : row,
        ),
      )
    } catch {
      setError(
        'Die Aufgabe konnte nicht abgeschlossen werden.',
      )
    } finally {
      setBusy(null)
    }
  }

  const offen = tasks.filter(
    (task) => task.status === 'OPEN',
  )

  const erledigt = tasks.filter(
    (task) => task.status === 'COMPLETED',
  )

  const rows = tasks.filter(
    (task) => filter === 'ALL' || task.status === filter,
  )

  return (
    <div className="stack">
      <Card
        title="Meine Folgeaufgaben"
        sub="Persönliche Aufgaben aus Besuchsprotokollen"
      >
        <div className="stack">

          <div className="chips">
            <button
              type="button"
              className={`chip ${filter === 'OPEN' ? 'on' : ''}`}
              onClick={() => setFilter('OPEN')}
            >
              Offen ({offen.length})
            </button>

            <button
              type="button"
              className={`chip ${filter === 'COMPLETED' ? 'on' : ''}`}
              onClick={() => setFilter('COMPLETED')}
            >
              Erledigt ({erledigt.length})
            </button>

            <button
              type="button"
              className={`chip ${filter === 'ALL' ? 'on' : ''}`}
              onClick={() => setFilter('ALL')}
            >
              Alle ({tasks.length})
            </button>
          </div>

          {loading && <p>Aufgaben werden geladen …</p>}

          {error && <p role="alert">{error}</p>}

          {!loading && !error && rows.length === 0 && (
            <p className="empty">
              Keine passenden Folgeaufgaben vorhanden.
            </p>
          )}

          {rows.map((task) => (
            <div
              key={task.id}
              className="stack-s"
              style={{
                border: '1px solid #dedbe7',
                borderRadius: 12,
                padding: 18,
              }}
            >
              <strong>{task.title}</strong>

              <span>{task.customerName}</span>

              <small>
                Aufgabe A-{task.id}
                {' · '}Protokoll P-{task.protocolId}
              </small>

              <span>
                Fällig: {task.dueOn ?? 'Noch nicht festgelegt'}
              </span>

              <span className={
                `tag ${task.status === 'OPEN' ? 'warn' : 'ok'}`
              }>
                {task.status === 'OPEN'
                  ? 'Offen'
                  : 'Erledigt'}
              </span>

              {task.status === 'OPEN' && (
                <button
                  type="button"
                  className="btn primary"
                  disabled={busy !== null}
                  onClick={() => void complete(task)}
                >
                  {busy === task.id
                    ? 'Wird gespeichert …'
                    : 'Als erledigt markieren'}
                </button>
              )}
            </div>
          ))}
        </div>
      </Card>

      <Card title="Zugewiesene Aufgaben">
        <p className="muted">
          Die allgemeine Aufgabenzuweisung durch
          Dealer Principals ist noch nicht verfügbar.
        </p>
      </Card>
    </div>
  )
}
