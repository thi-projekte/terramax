import { useState, useEffect, useCallback } from 'react'
import { withOccurrenceKeys } from './stableListKeys'
import { terramaxFetch } from '../api/terramaxApi'

type Reply = {
  sender: string
  subject: string
  receivedAt: string
  preview: string
}

type ReplyResult = {
  state: string
  replies: Reply[]
}

export default function AssistantOutlookReplies({
  historyId,
  customerName,
  auto,
}: Readonly<{
  historyId: number
  customerName: string
  auto: boolean
}>) {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ReplyResult | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setBusy(true)
    setError('')
    setResult(null)

    try {
      const data = await terramaxFetch<ReplyResult>(
        `/outlook/replies/${historyId}`
      )

      setResult(data)
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Outlook-Abfrage fehlgeschlagen.'
      )
    } finally {
      setBusy(false)
    }
  }, [historyId])

  useEffect(() => {
    if (!auto) return
    const timer = window.setTimeout(() => { void load() }, 0)
    return () => window.clearTimeout(timer)
  }, [auto, load])

  async function copyPrompt(reply: Reply) {
    try {
      await navigator.clipboard.writeText(
        `Verfasse eine Antwort-E-Mail an ${customerName}. ` +
        `Berücksichtige diese Vorschau der Kundenantwort als Kontext: ` +
        reply.preview
      )

      setNotice('Anfrage kopiert. Bitte unten im Assistenten einfügen.')
    } catch {
      setNotice('Bitte kopiere die Nachricht manuell.')
    }
  }

  return (
    <div className="assistant-email-draft">
      <button
        type="button"
        className="btn"
        disabled={busy}
        onClick={() => void load()}
      >
        {busy ? 'Outlook wird geprüft …' : 'Kundenantworten prüfen'}
      </button>

      {error && <small role="alert">{error}</small>}

      {result?.state === 'UNTRACKED' && (
        <small>
          Dieses Angebot wurde vor der Antwortintegration verschickt.
        </small>
      )}

      {result?.state === 'ORIGINAL_NOT_FOUND' && (
        <small>
          Originalnachricht in Outlook nicht eindeutig gefunden.
        </small>
      )}

      {result?.state === 'NOT_SENT' && (
        <small>Kein bestätigter Versand vorhanden.</small>
      )}

      {result?.state === 'OK' && result.replies.length === 0 && (
        <small>Keine zugeordnete Antwort im Posteingang gefunden.</small>
      )}

      {result && withOccurrenceKeys(result.replies, reply => JSON.stringify([
        reply.sender, reply.receivedAt, reply.subject, reply.preview,
      ])).map(({ key, value: reply }) => (
        <div className="assistant-email-draft" key={key}>
          <strong>Kundenantwort gefunden</strong>
          <small>{reply.sender}</small>
          <small>
            {new Date(reply.receivedAt).toLocaleString('de-DE')}
          </small>

          <strong>{reply.subject}</strong>
          <small>Nachrichtenvorschau</small>
          <div style={{ whiteSpace: 'pre-wrap' }}>
            {reply.preview}
          </div>

          <button
            type="button"
            className="btn primary"
            onClick={() => void copyPrompt(reply)}
          >
            Antwortentwurf vorbereiten
          </button>
        </div>
      ))}

      {notice && <output className="assistant-status">{notice}</output>}
    </div>
  )
}
