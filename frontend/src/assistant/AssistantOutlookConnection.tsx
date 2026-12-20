import { useCallback, useEffect, useState } from 'react'

import {
  connectOutlook,
  disconnectOutlook,
  getOutlookStatus,
  type OutlookStatus,
} from '../api/outlookApi'

export default function AssistantOutlookConnection() {
  const [status, setStatus] = useState<OutlookStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  const refresh = useCallback(async () => {
    try {
      setStatus(await getOutlookStatus())
    } catch {
      setNotice('Outlook-Status konnte nicht geladen werden.')
    }
  }, [])

  useEffect(() => {
    let active = true
    let request = 0

    const onFocus = () => {
      const current = ++request
      getOutlookStatus()
        .then(value => {
          if (active && current === request) setStatus(value)
        })
        .catch(() => {
          if (active && current === request) setNotice('Outlook-Status konnte nicht geladen werden.')
        })
    }

    onFocus()
    window.addEventListener('focus', onFocus)

    return () => {
      active = false
      window.removeEventListener('focus', onFocus)
    }
  }, [])

  async function connect() {
    if (busy) return

    const popup = window.open('about:blank', '_blank')

    if (!popup) {
      setNotice('Bitte Pop-ups für TerraMax erlauben.')
      return
    }

    popup.opener = null

    setBusy(true)
    setNotice('')

    try {
      const result = await connectOutlook()

      const url = new URL(result.authorizationUrl)

      if (url.origin !== 'https://login.microsoftonline.com') {
        throw new Error('Ungültiger Microsoft-Anmeldelink.')
      }

      popup.location.replace(url.href)

      setNotice(
        'Schließe die Microsoft-Anmeldung ab '
        + 'und prüfe anschließend die Verbindung.',
      )
    } catch {
      popup.close()
      setNotice('Outlook-Verbindung konnte nicht gestartet werden.')
    } finally {
      setBusy(false)
    }
  }

  async function disconnect() {
    if (busy) return

    setBusy(true)

    try {
      setStatus(await disconnectOutlook())
      setNotice('Lokale Outlook-Verknüpfung getrennt.')
    } catch {
      setNotice('Outlook konnte nicht getrennt werden.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="assistant-cancellation">
      <strong>Microsoft Outlook</strong>

      {status?.connected ? (
        <>
          <small>✓ Verbunden: {status.mailbox}</small>

          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => void disconnect()}
          >
            Outlook trennen
          </button>
        </>
      ) : (
        <>
          <small>
            {status?.configured
              ? 'Outlook ist noch nicht verbunden.'
              : 'Outlook-Konfiguration nicht verfügbar.'}
          </small>

          <button
            type="button"
            className="btn primary"
            disabled={busy || !status?.configured}
            onClick={() => void connect()}
          >
            Outlook verbinden
          </button>
        </>
      )}

      <button
        type="button"
        className="btn"
        disabled={busy}
        onClick={() => {
          setNotice('')
          void refresh()
        }}
      >
        Verbindung prüfen
      </button>

      {notice && <output className="assistant-status">{notice}</output>}
    </div>
  )
}
