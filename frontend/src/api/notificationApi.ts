import keycloak from '../keycloak'

// Client für den notification-service (Benachrichtigungen aus Kafka, docs/kafka/README.md).
const NOTIFICATION_URL: string = import.meta.env.VITE_NOTIFICATION_URL || 'http://localhost:8087'

/** Typ des Events, wenn ein Sales Professional einen Lead erfasst hat (speech-service). */
export const LEAD_CAPTURED = 'de.thi.terramax.speech.lead.captured'
/** Hinweis der Woche vom terramax-service (#191) */
export const ALERT_WEEKLY = 'de.thi.terramax.alert.weekly'

/** Notification im notification-service */
export type Notification = {
  id: string
  /** CloudEvent-Typ, z. B. de.thi.terramax.speech.lead.captured */
  type: string
  time: string | null
  subject: string | null
  /** Keycloak-sub dessen, der das Ereignis ausgelöst hat */
  actor: string | null
  data: Record<string, unknown> | null
  /** Vom angemeldeten Nutzer gelesen bzw. archiviert (#193, serverseitig) */
  read: boolean
  archived: boolean
}

/** Benachrichtigungen des angemeldeten Nutzers; Dealer Principals bekommen auch die an ihren Händler. */
export async function fetchNotifications(): Promise<Notification[]> {
  try {
    await keycloak.updateToken(30)
  } catch {
    // Sitzung abgelaufen -> neu anmelden
    await keycloak.login()
  }

  const response = await fetch(`${NOTIFICATION_URL}/notifications`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${keycloak.token}` },
  })
  if (!response.ok) {
    throw new Error(`Mitteilungen konnten nicht geladen werden (Status ${response.status})`)
  }
  return response.json()
}

/** Gelesen-/Archiv-Status setzen (#193); was fehlt, bleibt unverändert. */
export async function setNotificationStatus(
  ids: string[],
  status: { read?: boolean; archived?: boolean },
): Promise<void> {
  await keycloak.updateToken(30)
  const response = await fetch(`${NOTIFICATION_URL}/notifications/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${keycloak.token}` },
    body: JSON.stringify({ ids, ...status }),
  })
  if (!response.ok) {
    throw new Error(`Status konnte nicht gespeichert werden (Status ${response.status})`)
  }
}

/**
 * Hört live auf neue Benachrichtigungen (SSE, GET /notifications/stream, #190). EventSource kann keinen Bearer-Token
 * mitschicken, deshalb fetch mit gestreamter Antwort. Endet, wenn der Server die Verbindung schließt oder `signal`
 * abbricht; Fehler wirft sie an den Aufrufer weiter. `onOpen` meldet, dass die Verbindung steht.
 */
export async function streamNotifications(
  onNotification: (n: Notification) => void,
  signal: AbortSignal,
  onOpen?: () => void,
): Promise<void> {
  await keycloak.updateToken(30)
  const response = await fetch(`${NOTIFICATION_URL}/notifications/stream`, {
    headers: { Accept: 'text/event-stream', Authorization: `Bearer ${keycloak.token}` },
    signal,
  })
  if (!response.ok || !response.body) {
    throw new Error(`Live-Mitteilungen nicht verfügbar (Status ${response.status})`)
  }
  onOpen?.()
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let puffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) return
    puffer += value
    // Ein SSE-Ereignis endet mit einer Leerzeile; ein unvollständiges bleibt im Puffer
    const ereignisse = puffer.split('\n\n')
    puffer = ereignisse.pop() ?? ''
    for (const ereignis of ereignisse) {
      const data = ereignis
        .split('\n')
        .filter((zeile) => zeile.startsWith('data:'))
        .map((zeile) => zeile.slice(5).trimStart())
        .join('\n')
      if (data) onNotification(JSON.parse(data) as Notification)
    }
  }
}
