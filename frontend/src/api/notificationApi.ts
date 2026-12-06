import keycloak from '../keycloak'

// Client für den notification-service (Benachrichtigungen aus Kafka, docs/kafka/README.md).
const NOTIFICATION_URL: string = import.meta.env.VITE_NOTIFICATION_URL || 'http://localhost:8087'

/** Typ des Events, wenn ein Sales Professional einen Lead erfasst hat (speech-service). */
export const LEAD_CAPTURED = 'de.thi.terramax.speech.lead.captured'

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
