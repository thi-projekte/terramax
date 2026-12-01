import keycloak from './keycloak'

// Aufrufe an den terramax-service (Kern-Service mit Kunden, Touren und Empfehlungen).
// Ohne eigene Variable gilt dieselbe Adresse wie für die Händlerstandorte (VITE_LOCATION_SERVICE_URL), weil die
// Standorte inzwischen ebenfalls im terramax-service liegen.

const TERRAMAX_URL: string = stripTrailingSlashes(
  import.meta.env.VITE_TERRAMAX_URL || import.meta.env.VITE_LOCATION_SERVICE_URL || 'http://localhost:8088',
)

/** Entfernt abschließende Schrägstriche (ohne Regex, damit kein Backtracking möglich ist). */
function stripTrailingSlashes(url: string): string {
  let end = url.length
  while (end > 0 && url[end - 1] === '/') end--
  return url.slice(0, end)
}

export class TerraMaxError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** GET mit dem Token des Nutzers. Fehler kommen als TerraMaxError mit der Meldung des Service (Feld "error"). */
export async function terramaxGet<T>(path: string): Promise<T> {
  try {
    await keycloak.updateToken(30)
  } catch {
    // Sitzung abgelaufen -> neu anmelden
    await keycloak.login()
  }

  let response: Response
  try {
    response = await fetch(`${TERRAMAX_URL}${path}`, { headers: { Authorization: `Bearer ${keycloak.token}` } })
  } catch {
    throw new TerraMaxError(0, 'TerraMax ist nicht erreichbar')
  }

  const text = await response.text()
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    // keine JSON-Antwort, z. B. Fehlerseite eines Proxys
  }
  if (!response.ok) {
    const message = data && typeof data === 'object' && 'error' in data ? String(data.error) : `HTTP ${response.status}`
    throw new TerraMaxError(response.status, message)
  }
  return data as T
}
