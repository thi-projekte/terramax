import { useRef, useId, useState } from 'react'

import {
  getOutlookStatus,
  sendOutlookEmail,
  type OutlookPdfAttachment,
} from '../api/outlookApi'

import type { EmailDraft } from '../api/emailAssistantApi'

const MAX_PDF_SIZE = 2 * 1024 * 1024

async function readPdf(file: File): Promise<OutlookPdfAttachment> {
  const bytes = new Uint8Array(await file.arrayBuffer())

  if (
    bytes.length > MAX_PDF_SIZE ||
    new TextDecoder().decode(bytes.subarray(0, 5)) !== '%PDF-'
  ) {
    throw new Error('Ungültige PDF-Datei')
  }

  let binary = ''

  for (let i = 0; i < bytes.length; i += 32768) {
    binary += String.fromCodePoint(
      ...bytes.subarray(i, i + 32768),
    )
  }

  return {
    name: file.name,
    contentBytes: btoa(binary),
  }
}

export default function AssistantOutlookSend({
  draft,
}: Readonly<{ draft: EmailDraft }>) {

  const fieldId = useId()
  const [pdf, setPdf] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [finished, setFinished] = useState(false)
  const [notice, setNotice] = useState('')

  const running = useRef(false)

  const recipient = draft.recipient?.trim() ?? ''

  const validRecipient =
    recipient.length <= 254 &&
    /^[A-Za-z0-9_+%.-]{1,64}@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(recipient) &&
    !recipient.startsWith('.') &&
    !recipient.includes('.@') &&
    !recipient.includes('..')

  const sendLabel = pdf
    ? 'E-Mail mit PDF verbindlich versenden'
    : 'E-Mail verbindlich versenden'

  async function send() {

    if (
      running.current ||
      finished ||
      !validRecipient ||
      !draft.subject.trim() ||
      !draft.body.trim()
    ) return

    running.current = true
    setBusy(true)
    setNotice('')

    try {
      const status = await getOutlookStatus()

      if (!status.connected) {
        setNotice('Bitte zuerst Outlook verbinden.')
        return
      }

      const confirmed = window.confirm(
        'Diese E-Mail wird an folgende Adresse gesendet:\n'
        + recipient + '\n\n'
        + 'Betreff: ' + draft.subject
        + '\n\nAnhang: '
        + (pdf ? pdf.name : 'Kein Anhang')
        + '\n\nJetzt verbindlich versenden?',
      )

      if (!confirmed) return

      let attachment: OutlookPdfAttachment | null = null

      if (pdf) {
        try {
          attachment = await readPdf(pdf)
        } catch {
          setNotice('Die PDF-Datei ist beschädigt oder ungültig.')
          return
        }
      }

      setFinished(true)

      const result = await sendOutlookEmail(
        draft.customerId,
        recipient,
        draft.subject.trim(),
        draft.body.trim(),
        attachment,
      )

      if (result.accepted) {
        setNotice(
          '✓ E-Mail von Microsoft zum Versand angenommen: '
          + result.recipient,
        )
      } else {
        setNotice(
          'Versand nicht bestätigt. Bitte Outlook prüfen.',
        )
      }

    } catch {
      setNotice(
        'Versand oder Verbindung fehlgeschlagen. '
        + 'Bitte vor einem erneuten Versuch Outlook prüfen.',
      )
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  return (
    <div className="assistant-cancellation">

      <strong>Outlook-Versand</strong>

      <small>
        Empfänger: {recipient || 'Bitte E-Mail-Adresse eingeben'}
      </small>

      {recipient && !validRecipient && (
        <small role="alert">
          Bitte eine gültige E-Mail-Adresse eingeben.
        </small>
      )}

      <label htmlFor={fieldId + "-pdf"}>PDF-Angebot anhängen (optional)</label>
      <input id={fieldId + "-pdf"}
        type="file"
        accept=".pdf,application/pdf"
        aria-label="PDF-Angebot auswählen"
        disabled={busy || finished}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0]
          e.currentTarget.value = ''

          if (!file) return

          setNotice('')

          if (
            !file.name.toLowerCase().endsWith('.pdf') ||
            file.name.length > 200 ||
            file.size === 0 ||
            file.size > MAX_PDF_SIZE
          ) {
            setPdf(null)
            setNotice('Bitte eine PDF-Datei bis maximal 2 MB auswählen.')
            return
          }

          setPdf(file)
        }}
      />

      {pdf && (
        <div className="assistant-cancellation">
          <strong>Ausgewählter PDF-Anhang</strong>
          <small>{pdf.name}</small>
          <small>
            {(pdf.size / (1024 * 1024)).toFixed(2)} MB
          </small>

          <button
            type="button"
            className="btn"
            disabled={busy || finished}
            onClick={() => {
              setPdf(null)
              setNotice('')
            }}
          >
            Anhang entfernen
          </button>
        </div>
      )}

      <small>Maximale Dateigröße: 2 MB</small>

      <button
        type="button"
        className="btn primary"
        disabled={
          busy ||
          finished ||
          !validRecipient ||
          !draft.subject.trim() ||
          !draft.body.trim()
        }
        onClick={() => void send()}
      >
        {busy
          ? 'E-Mail wird versendet …'
          : sendLabel}
      </button>

      {notice && <output className="assistant-status">{notice}</output>}

    </div>
  )
}
