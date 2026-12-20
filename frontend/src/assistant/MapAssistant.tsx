import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { terramaxFetch } from '../api/terramaxApi'
import AssistantTourRoute from './AssistantTourRoute'
import { assistantRoute } from './assistantRoute'
import { reviseAssistantPlan } from './reviseAssistantPlan'
import AssistantVoice from './AssistantVoice'
import AssistantCancellation from './AssistantCancellation'
import AssistantTourOptimization from './AssistantTourOptimization'
import {
  optimiereTour,
  istOptimierungsfrage,
  type OptimizationProposal,
} from './tourOptimization'
import AssistantProtocol from './AssistantProtocol'
import {
  istProtokollerstellung,
  istProtokollabfrage,
  erstelleProtokoll,
  letztesProtokoll,
  type ProtocolDraft,
} from './protocolAssistantLogic'
import AssistantFollowUps from './AssistantFollowUps'
import {
  istFolgeaufgabenErstellung,
  erstelleFolgeaufgabenEntwurf,
  type FollowUpDraft,
} from './followUpLogic'
import AssistantTaskCompletion from './AssistantTaskCompletion'
import {
  istAufgabenAbfrage,
  istAufgabenErledigung,
  frageAufgabenAb,
  bereiteErledigungVor,
} from './followUpQuery'
import type { FollowUpTask } from '../api/followUpApi'
import AssistantEmail from './AssistantEmail'
import AssistantEmailHistory, { isEmailHistoryQuestion } from './AssistantEmailHistory'
import './MapAssistant.css'

type AssistantResponse = {
  action: string
  mode: string
  message: string
  data: Record<string, unknown>
  dataNote?: string
}

type ChatMessage = {
  role: 'user' | 'assistant'
  text: string
  response?: AssistantResponse
  followUpDraft?: FollowUpDraft
  taskCompletion?: FollowUpTask
  emailQuestion?: string
  emailHistoryQuestion?: string
  protocolDraft?: ProtocolDraft
  optimization?: OptimizationProposal
}

type Props = {
  onApply: (config: unknown) => boolean
  canManageTours?: boolean
}


function assistantContext(response?: AssistantResponse) {
  if (!response) return {}

  const data = response.data

  const config = data.config as
    | { analysis?: Record<string, unknown> }
    | undefined

  const analysis = config?.analysis

  return {
    action: response.action === 'explain'
      ? 'top_regions'
      : response.action,
    metric: analysis?.metric ?? data.metric ?? null,
    series: analysis?.series ?? data.series ?? null,
    crop: analysis?.crop ?? data.crop ?? null,
    productGroup: data.productGroup ?? null,
    h3Index: data.h3Index ?? null,
    tourId: data.tourId ?? null,
    requestedAction: data.requestedAction ?? null,
  }
}

export default function MapAssistant({ onApply, canManageTours = false }: Props) {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = scrollRef.current

    if (element) {
      element.scrollTop = element.scrollHeight
    }
  }, [messages, busy, open, notice])

  async function send(question: string) {
    const text = question.trim()

    if (!text || busy || text.length > 2000) return

    setInput('')
    setNotice('')
    setBusy(true)

    setMessages((previous) => [
      ...previous,
      { role: 'user', text },
    ])

    try {
      if (isEmailHistoryQuestion(text)) {
        setMessages(entries => [
          ...entries,
          {
            role: 'assistant',
            text: canManageTours
              ? 'Hier ist deine E-Mail-Historie.'
              : 'Diese Funktion ist für Sales Professionals verfügbar.',
            ...(canManageTours ? { emailHistoryQuestion: text } : {}),
          },
        ])
        return
      }

      if (
        (/e[\s-]?mail|mail\b/i.test(text) &&
          /verfass|schreib|formulier|erstell|schick|send|entwurf/i.test(text)) ||
        /^(bitte\s+)?(schick\w*|send\w*)\b.*angebot/i.test(text)
      ) {
        setMessages((entries) => [
          ...entries,
          {
            role: 'assistant',
            text: canManageTours
              ? 'Ich bereite einen individuellen E-Mail-Entwurf vor. Bitte prüfe den Kunden und Ansprechpartner.'
              : 'Diese E-Mail-Funktion ist für Sales Professionals verfügbar.',
            ...(canManageTours ? { emailQuestion: text } : {}),
          },
        ])

        return
      }

      if (
        istFolgeaufgabenErstellung(text) ||
        istAufgabenErledigung(text) ||
        istAufgabenAbfrage(text)
      ) {
        if (!canManageTours) {
          setMessages((entries) => [
            ...entries,
            {
              role: 'assistant',
              text: 'Persönliche Folgeaufgaben sind für Sales Professionals verfügbar.',
            },
          ])
          return
        }

        try {
          if (istFolgeaufgabenErstellung(text)) {
            const followUpDraft = await erstelleFolgeaufgabenEntwurf(text)

            setMessages((entries) => [
              ...entries,
              {
                role: 'assistant',
                text: 'Ich habe Folgeaufgaben aus dem gespeicherten Protokoll vorbereitet. Bitte wähle die Aufgaben und ihre Fälligkeit aus.',
                followUpDraft,
              },
            ])
          } else if (istAufgabenErledigung(text)) {
            const taskCompletion = await bereiteErledigungVor(text)

            setMessages((entries) => [
              ...entries,
              {
                role: 'assistant',
                text: 'Ich habe die gewünschte Aufgabe gefunden. Bitte bestätige, dass sie erledigt wurde.',
                taskCompletion,
              },
            ])
          } else {
            const antwort = await frageAufgabenAb(text)

            setMessages((entries) => [
              ...entries,
              {
                role: 'assistant',
                text: antwort,
              },
            ])
          }
        } catch (error) {
          setMessages((entries) => [
            ...entries,
            {
              role: 'assistant',
              text: error instanceof Error
                ? error.message
                : 'Die Folgeaufgaben konnten nicht verarbeitet werden.',
            },
          ])
        }

        return
      }

      if (istProtokollerstellung(text) || istProtokollabfrage(text)) {
        if (!canManageTours) {
          setMessages((entries) => [
            ...entries,
            {
              role: 'assistant',
              text: 'Besuchsprotokolle sind für Sales Professionals verfügbar.',
            },
          ])
          return
        }

        try {
          if (istProtokollerstellung(text)) {
            const protocolDraft = await erstelleProtokoll(text)

            setMessages((entries) => [
              ...entries,
              {
                role: 'assistant',
                text: 'Ich habe aus deinen Gesprächsnotizen ein Besuchsprotokoll erstellt. Bitte prüfe den Entwurf.',
                protocolDraft,
              },
            ])
          } else {
            const antwort = await letztesProtokoll(text)

            setMessages((entries) => [
              ...entries,
              {
                role: 'assistant',
                text: antwort,
              },
            ])
          }
        } catch (error) {
          setMessages((entries) => [
            ...entries,
            {
              role: 'assistant',
              text: error instanceof Error
                ? error.message
                : 'Das Besuchsprotokoll konnte nicht verarbeitet werden.',
            },
          ])
        }

        return
      }

      if (istOptimierungsfrage(text)) {
        if (!canManageTours) {
          setMessages((entries) => [
            ...entries,
            {
              role: 'assistant',
              text: 'Die Optimierung laufender Besuchstouren ist für Sales Professionals verfügbar.',
            },
          ])
          return
        }

        try {
          const optimization = await optimiereTour()

          setMessages((entries) => [
            ...entries,
            {
              role: 'assistant',
              text: optimization.besser
                ? 'Ich habe eine effizientere Reihenfolge für deine verbleibenden Kunden gefunden. Du kannst sie nach Prüfung übernehmen.'
                : 'Unter den geprüften Alternativen ist deine bisherige Reihenfolge bereits die beste.',
              optimization,
            },
          ])
        } catch {
          setMessages((entries) => [
            ...entries,
            {
              role: 'assistant',
              text: 'Die laufende Tour konnte nicht optimiert werden. Prüfe, ob du dich im Schritt „Besuch vorbereiten“ befindest, mindestens zwei Kunden offen sind und die Straßenrouten verfügbar sind.',
            },
          ])
        }

        return
      }

      const previous = [...messages].reverse()
        .find((entry) => entry.response && [
          'map',
          'top_regions',
          'region_profile',
          'list_tours',
          'tour_details',
          'next_visit',
          'recommend_visits',
          'plan_tour',
          'preview_cancellation',
          'tour_help',
        ].includes(entry.response.action))?.response

      if (
        previous?.action === 'top_regions' &&
        previous.data.mapConfig != null &&
        /^(bitte\s+)?(zeig(e)?|zeige mir|öffne)\s+(sie|diese regionen|diese|die regionen|die top-regionen)\s+(auf|in)\s+der\s+karte[.!]?$/i.test(text)
      ) {
        setMessages((entries) => [
          ...entries,
          {
            role: 'assistant',
            text: 'Ich öffne die Produktkarte mit den Filtern deiner vorherigen Rangliste. Sie zeigt alle passenden Regionen.',
          },
        ])

        apply(previous.data.mapConfig)
        return
      }

      if (
        previous &&
        assistantRoute(previous.action, previous.data) &&
        /^(bitte\s+)?(zeig(e)?|zeige mir|öffne)\s+(mir\s+)?(die\s+|diese\s+|meine\s+)?(tourenroute|route|tour)(\s+(an|auf der karte))?[.!?]?$/i.test(text)
      ) {
        const message = 'Hier ist die Routenvorschau deiner vorherigen Besuchsauswahl.'

        setMessages((entries) => [
          ...entries,
          {
            role: 'assistant',
            text: message,
            response: {
              ...previous,
              message,
              data: {
                ...previous.data,
                showRoute: true,
              },
            },
          },
        ])

        return
      }

      if (previous?.action === 'plan_tour') {
        const revised = reviseAssistantPlan(text, previous.data)

        if (revised) {
          setMessages((entries) => [
            ...entries,
            {
              role: 'assistant',
              text: revised.message,
              response: {
                ...previous,
                mode: 'rules',
                message: revised.message,
                data: revised.data,
              },
            },
          ])

          return
        }
      }

      const response = await terramaxFetch<AssistantResponse>(
        '/map-assistant',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            context: assistantContext(previous),
          }),
        },
      )

      setMessages((previous) => [
        ...previous,
        {
          role: 'assistant',
          text: response.message,
          response,
        },
      ])
    } catch {
      setMessages((previous) => [
        ...previous,
        {
          role: 'assistant',
          text: 'Die Anfrage ist fehlgeschlagen. Bitte versuche es erneut oder prüfe deine Anmeldesitzung.',
        },
      ])
    } finally {
      setBusy(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void send(input)
  }

  function apply(config: unknown) {
    const success = onApply(config)

    setNotice(
      success
        ? 'Die Kartenansicht wird angewendet.'
        : 'Diese Kartenkonfiguration ist ungültig.',
    )
  }

  return (
    <>
      <button
        type="button"
        className="btn map-assistant-toggle"
        aria-label="KI-Assistent"
        aria-expanded={open}
        aria-controls="map-assistant-panel"
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">✦</span>
        <span className="hide-sm"> KI-Assistent</span>
      </button>

      {open && createPortal(
        <aside
          id="map-assistant-panel"
          className="map-assistant-panel"
          aria-label="TerraMax KI-Assistent"
        >
          <header className="map-assistant-header">
            <div>
              <strong>TerraMax KI-Assistent</strong>
              <small>Marktanalyse, Kunden, Touren und Aufgaben</small>
            </div>

            <button
              type="button"
              className="map-assistant-close"
              aria-label="Assistent schließen"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </header>

          <div
            className="map-assistant-messages"
            ref={scrollRef}
            aria-live="polite"
          >
            {messages.length === 0 && (
              <div className="map-assistant-welcome">
                <strong>Wie kann ich dich unterstützen?</strong>
                <p>
                  Erstelle Marktanalysen und Kartenansichten
                  mit einer Textanfrage.
                </p>

                {[
                  'Erstelle eine Karte für Weinbau mit Midsize-Traktoren.',
                  'Zeige mir die Top-Regionen für Midsize im Maisanbau.',
                  'Zeige mir potenzielle Marktlücken und Wettbewerber.',
                  'Welche Besuchstouren habe ich?',
                  'Welchen Kunden sollte ich zuerst besuchen?',
                  'Welcher Kunde ist als Nächstes dran?',
                  'Optimiere meine verbleibende Besuchstour.',
                  'Welche Aufgaben sind heute fällig?',
                  'Verfasse eine E-Mail an einen Kunden.',
                  'Welche Angebote habe ich diese Woche versendet?',
                  'Zeige meine offenen Folgeaufgaben.',
                ].map((example) => (
                  <button
                    key={example}
                    type="button"
                    className="map-assistant-example"
                    disabled={busy}
                    onClick={() => void send(example)}
                  >
                    {example}
                  </button>
                ))}
              </div>
            )}

            {messages.map((message, index) => {
              const response = message.response
              const results = response?.data.results

              return (
                <div
                  key={index}
                  className={`map-assistant-message ${message.role}`}
                >
                  <small>
                    {message.role === 'user'
                      ? 'Du'
                      : 'TerraMax Assistent'}
                  </small>

                  <div style={{ whiteSpace: "pre-line" }}>{message.text}</div>


                  {response?.mode === 'llm' && (
                    <small className="map-assistant-mode">
                      KI-gestützte Auswertung
                    </small>
                  )}

                  {response?.mode === 'rules' && (
                    <small className="map-assistant-mode">
                      Regelbasierte Auswertung
                    </small>
                  )}

                  {response?.action === 'map' && (
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => apply(response.data.config)}
                    >
                      Karte anwenden
                    </button>
                  )}

                  {response?.action === 'top_regions' &&
                    Array.isArray(results) && (
                      <div className="map-assistant-ranking">
                        {results.map((row, i) => (
                          <div key={i}>
                            <strong>
                              {row.rank}. {row.region}
                            </strong>
                            <span>
                              {response.data.metric === 'productFarmCount'
                                ? `${row.syntheticFarmCount} modellierte Betriebe`
                                : `${row.productPotentialScore} Punkte`}
                            </span>
                            <small>{row.h3Index}</small>
                          </div>
                        ))}
                      </div>
                    )}


                  {response?.action === 'top_regions' &&
                    response.data.mapConfig != null && (
                      <>
                        <button
                          type="button"
                          className="btn primary"
                          onClick={() => apply(response.data.mapConfig)}
                        >
                          Passende Produktkarte anzeigen
                        </button>
                        <small className="map-assistant-note">
                          {String(response.data.mapNote ?? '')}
                        </small>
                      </>
                    )}

                  {response?.action === 'region_profile' && (
                    <details>
                      <summary>Regionales Marktprofil</summary>
                      <pre>
                        {JSON.stringify(response.data, null, 2)}
                      </pre>
                    </details>
                  )}

                  {response && (
                    <AssistantTourRoute
                      action={response.action}
                      data={response.data}
                    />
                  )}

                  {canManageTours &&
                    response?.action === 'preview_cancellation' && (
                      <AssistantCancellation data={response.data} />
                    )}

                  {canManageTours && message.optimization && (
                    <AssistantTourOptimization
                      proposal={message.optimization}
                    />
                  )}

                  {canManageTours && message.protocolDraft && (
                    <AssistantProtocol draft={message.protocolDraft} />
                  )}

                  {canManageTours && message.emailHistoryQuestion && (
                    <AssistantEmailHistory
                      question={message.emailHistoryQuestion}
                    />
                  )}

                  {canManageTours && message.emailQuestion && (
                    <AssistantEmail
                      question={message.emailQuestion}
                    />
                  )}

                  {canManageTours && message.taskCompletion && (
                    <AssistantTaskCompletion
                      task={message.taskCompletion}
                    />
                  )}

                  {canManageTours && message.followUpDraft && (
                    <AssistantFollowUps
                      draft={message.followUpDraft}
                    />
                  )}

                  {response?.dataNote && (
                    <small className="map-assistant-note">
                      {response.dataNote}
                    </small>
                  )}
                </div>
              )
            })}

            {busy && (
              <div className="map-assistant-loading">
                Anfrage wird ausgewertet …
              </div>
            )}

            {notice && (
              <div role="status" className="map-assistant-notice">
                {notice}
              </div>
            )}
          </div>

          <form
            className="map-assistant-form"
            onSubmit={submit}
          >
            <AssistantVoice
              disabled={busy}
              onTranscript={(text) =>
                setInput((previous) =>
                  previous.trim() ? `${previous} ${text}` : text
                )
              }
            />

            <textarea
              aria-label="Nachricht"
              placeholder="Frage an TerraMax stellen …"
              value={input}
              maxLength={2000}
              rows={2}
              disabled={busy}
              onChange={(event) => setInput(event.target.value)}
            />

            <button
              type="submit"
              className="btn primary"
              disabled={busy || !input.trim()}
            >
              Senden
            </button>
          </form>
        </aside>,
        document.body,
      )}
    </>
  )
}
