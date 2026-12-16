import { useCallback, useEffect, useMemo, useState } from 'react'
import keycloak from '../keycloak'
import { LEAD_CAPTURED, fetchNotifications, streamNotifications, type Notification } from '../api/notificationApi'
import { getLeads, type Lead } from '../api/terramaxApi'

// Mitteilungen für den Dealer Principal: neue Leads seiner Sales Professionals (Event lead.captured über den
// notification-service). Welche schon gelesen sind, merkt sich der Browser je Nutzer (localStorage).

const NEU_LADEN_MS = 60_000

export type Mitteilung = {
  id: string
  time: string | null
  customerId: number
  /** Der Lead aus dem terramax-service, null, wenn er dort nicht (mehr) als Lead geführt wird */
  lead: Lead | null
  ungelesen: boolean
}

export type MitteilungenState = {
  eintraege: Mitteilung[] | null
  ungelesen: number
  error: string | null
  loading: boolean
  reload: () => void
  /** Alle bis jetzt als gelesen markieren */
  alleGelesen: () => void
}

function storageKey(): string {
  return `mitteilungenGelesen:${keycloak.tokenParsed?.sub ?? ''}`
}

function gelesenBis(): number {
  return Number(localStorage.getItem(storageKey()) ?? 0)
}

function zeit(n: Notification): number {
  return n.time ? new Date(n.time).getTime() : 0
}

/** Leads, die andere erfasst haben; neueste zuerst. */
function leadMitteilungen(notifications: Notification[], leads: Lead[], bis: number): Mitteilung[] {
  const sub = keycloak.tokenParsed?.sub
  const byId = new Map(leads.map((l) => [l.customerId, l]))
  return notifications
    .filter((n) => n.type === LEAD_CAPTURED && n.actor !== sub && typeof n.data?.customerId === 'number')
    .sort((a, b) => zeit(b) - zeit(a))
    .map((n) => {
      const customerId = n.data!.customerId as number
      return { id: n.id, time: n.time, customerId, lead: byId.get(customerId) ?? null, ungelesen: zeit(n) > bis }
    })
}

/** Lädt die Mitteilungen und danach jede Minute neu; nur aktiv, wenn `aktiv` (Dealer Principal). */
export function useMitteilungen(aktiv: boolean): MitteilungenState {
  const [roh, setRoh] = useState<{ notifications: Notification[]; leads: Lead[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(aktiv)
  const [version, setVersion] = useState(0)
  const [bis, setBis] = useState(gelesenBis)

  useEffect(() => {
    if (!aktiv) return
    let laeuft = true
    const laden = async () => {
      try {
        const notifications = await fetchNotifications()
        const leads = notifications.some((n) => n.type === LEAD_CAPTURED) ? await getLeads() : []
        if (!laeuft) return
        setRoh({ notifications, leads })
        setError(null)
      } catch (e: unknown) {
        if (laeuft) setError(e instanceof Error ? e.message : String(e))
      } finally {
        if (laeuft) setLoading(false)
      }
    }
    void laden()
    const timer = window.setInterval(() => void laden(), NEU_LADEN_MS)
    // Live (#190): bei jedem neuen Lead sofort neu laden. Bricht die Verbindung ab, nach 5 s neu verbinden;
    // das Polling oben bleibt als Rückfall.
    const abbruch = new AbortController()
    // Nach jedem Neuverbinden einmal laden: Leads aus der Lücke (z. B. Proxy-Timeout) sofort holen
    let schonVerbunden = false
    const verbinden = async () => {
      while (laeuft) {
        try {
          await streamNotifications(
            (n) => {
              if (n.type === LEAD_CAPTURED) void laden()
            },
            abbruch.signal,
            () => {
              if (schonVerbunden) void laden()
              schonVerbunden = true
            },
          )
        } catch {
          // Verbindung weg oder beim Verlassen abgebrochen
        }
        if (laeuft) await new Promise((weiter) => setTimeout(weiter, 5_000))
      }
    }
    void verbinden()
    return () => {
      laeuft = false
      window.clearInterval(timer)
      abbruch.abort()
    }
  }, [aktiv, version])

  const reload = useCallback(() => {
    setLoading(true)
    setVersion((v) => v + 1)
  }, [])

  const alleGelesen = useCallback(() => {
    const jetzt = Date.now()
    localStorage.setItem(storageKey(), String(jetzt))
    setBis(jetzt)
  }, [])

  return useMemo(() => {
    const eintraege = roh ? leadMitteilungen(roh.notifications, roh.leads, bis) : null
    return {
      eintraege,
      ungelesen: eintraege?.filter((m) => m.ungelesen).length ?? 0,
      error,
      loading,
      reload,
      alleGelesen,
    }
  }, [roh, bis, error, loading, reload, alleGelesen])
}

/** „03.12.2026, 09:15“ */
export function zeitpunkt(iso: string | null): string {
  if (!iso) return '–'
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}
