import { useState } from 'react'
import { useVoiceRecorder } from '../speech/useVoiceRecorder'
import { transcribe } from '../speech/transcribe'

type Props = {
  disabled: boolean
  onTranscript: (text: string) => void
}

export default function AssistantVoice({
  disabled,
  onTranscript,
}: Readonly<Props>) {

  const recorder = useVoiceRecorder()

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [usedAudio, setUsedAudio] = useState<Blob | null>(null)

  async function recognise() {
    if (!recorder.audio || busy) return

    setBusy(true)
    setError('')

    try {
      const result = await transcribe(
        recorder.audio,
        `assistant:${crypto.randomUUID()}`,
      )

      const text = result.transcript.trim()

      if (!text) {
        setError('Es wurde keine Sprache erkannt.')
        return
      }

      onTranscript(text)
      setUsedAudio(recorder.audio)
    } catch {
      setError(
        'Die Spracherkennung ist fehlgeschlagen. Bitte prüfe den Speech-Service.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="assistant-voice">
      <button
        type="button"
        className={`btn assistant-mic ${recorder.isRecording ? 'recording' : ''}`}
        disabled={disabled || busy}
        aria-label={recorder.isRecording
          ? 'Aufnahme stoppen'
          : 'Spracheingabe starten'}
        onClick={() => {
          if (recorder.isRecording) {
            recorder.stop()
          } else {
            setError('')
            void recorder.start()
          }
        }}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <rect x="9" y="2" width="6" height="13" rx="3" />
          <path d="M5 10v2a7 7 0 0 0 14 0v-2" />
          <path d="M12 19v3M8 22h8" />
        </svg>

        {recorder.isRecording
          ? `Aufnahme stoppen (${recorder.elapsedSeconds}s)`
          : 'Spracheingabe'}
      </button>

      {recorder.audio && recorder.audio !== usedAudio
        && !recorder.isRecording && (
          <button
            type="button"
            className="btn"
            disabled={busy || disabled}
            onClick={() => void recognise()}
          >
            {busy ? 'Wird transkribiert …' : 'Sprache in Text umwandeln'}
          </button>
        )}

      {(error || recorder.error) && (
        <small role="alert" className="assistant-voice-error">
          {error || recorder.error}
        </small>
      )}
    </div>
  )
}
