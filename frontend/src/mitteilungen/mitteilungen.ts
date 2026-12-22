import { useCallback, useEffect, useMemo, useState } from 'react'
import keycloak from '../keycloak'
import {
  ALERT_WEEKLY,
  LEAD_CAPTURED,
  fetchNotifications,
  setNotificationStatus,
  streamNotifications,
  type Notification,
} from '../api/notificationApi'
import { getLeads, type Lead } from '../api/terramaxApi'
import type { Alert } from '../alerts'
import type { Art } from './arten'

// Mitteilungen aus dem notification-service (#191): neue Leads der Sales Professionals für den Dealer Principal
// (lead.captured, #190) und die Hinweise der Woche für das ganze Team (alert.weekly). Gelesen/archiviert speichert
// der notification-service je Nutzer (#193), damit es auf allen Geräten gleich ist. Gelesen wird eine Mitteilung nur
// durch Klick oder Knopf, nicht schon durchs Ansehen.

const NEU_LADEN_MS = 60_000

type Basis = {
  id: string
  time: string | null
  customerId: number
  ungelesen: boolean
  archiviert: boolean
}

export type Mitteilung =
  | (Basis & {
      art: 'lead'
      /** Der Lead aus dem terramax-service, null, wenn er dort nicht (mehr) als Lead geführt wird */
      lead: Lead | null
    })
  | (Basis & {
      art: 'hinweis'
      /** der Hinweis wie bisher aus GET /alerts/weekly, jetzt aus dem Kafka-Event */
      alert: Alert
      /** Zustelltag (Montag), JJJJ-MM-TT */
      deliveredOn: string
      /** „shown“ direkt in der Glocke, „more“ nur, solange dort Platz ist */
      placement: 'shown' | 'more'
    })

export type LeadMitteilung = Extract<Mitteilung, { art: 'lead' }>
export type HinweisMitteilung = Extract<Mitteilung, { art: 'hinweis' }>

export const istLead = (m: Mitteilung): m is LeadMitteilung => m.art === 'lead'
export const istHinweis = (m: Mitteilung): m is HinweisMitteilung => m.art === 'hinweis'

export type MitteilungStatus = { read?: boolean; archived?: boolean }

export type MitteilungenState = {
  /** Nicht archiviert, neueste zuerst (Glocke, Lagebild, Mitteilungen) */
  eintraege: Mitteilung[] | null
  /** Archiviert (Filter „Archiviert“) */
  archiviert: Mitteilung[]
  /** Ungelesen und nicht archiviert, alle Arten: ein Zähler für Glocke und Mitteilungen (#191) */
  ungelesen: number
  error: string | null
  /** Gelesen/Archiv-Status nicht gespeichert; bleibt stehen, bis das Speichern klappt oder man neu lädt */
  speicherFehler: string | null
  loading: boolean
  reload: () => void
  /** Status einzelner Mitteilungen setzen (gelesen/ungelesen, archivieren/zurückholen) */
  markieren: (ids: string[], status: MitteilungStatus) => void
  /** Alle ungelesenen als gelesen markieren, mit Art nur die eines Abschnitts */
  alleGelesen: (art?: Art) => void
}

function zeit(n: Notification): number {
  return n.time ? new Date(n.time).getTime() : 0
}

/** Leads, die andere erfasst haben, und die Hinweise der neuesten Woche; neueste zuerst (gleich alte Hinweise in der
 * Reihenfolge des Service, wichtigster zuerst). */
export function mitteilungenAus(notifications: Notification[], leads: Lead[], sub: string | undefined): Mitteilung[] {
  const byId = new Map(leads.map((l) => [l.customerId, l]))
  // Kafka hält 7 Tage: Hinweise der Vorwoche können noch da sein, gezeigt wird nur die neueste Woche
  const woche = notifications
    .filter((n) => n.type === ALERT_WEEKLY)
    .map((n) => (typeof n.data?.deliveredOn === 'string' ? n.data.deliveredOn : ''))
    .sort((a, b) => a.localeCompare(b))
    .at(-1)
  return notifications
    .filter(
      (n) =>
        (n.type === LEAD_CAPTURED && n.actor !== sub) || (n.type === ALERT_WEEKLY && n.data?.deliveredOn === woche),
    )
    .filter((n) => typeof n.data?.customerId === 'number')
    .sort((a, b) => zeit(b) - zeit(a))
    .map((n): Mitteilung => {
      const basis = {
        id: n.id,
        time: n.time,
        customerId: n.data!.customerId as number,
        ungelesen: !n.read,
        archiviert: n.archived,
      }
      if (n.type === ALERT_WEEKLY) {
        const { deliveredOn, placement, ...alert } = n.data as Record<string, unknown>
        return {
          ...basis,
          art: 'hinweis',
          alert: alert as unknown as Alert,
          deliveredOn: String(deliveredOn),
          placement: placement === 'more' ? 'more' : 'shown',
        }
      }
      return { ...basis, art: 'lead', lead: byId.get(basis.customerId) ?? null }
    })
}

/** Lädt die Mitteilungen und danach jede Minute neu; nur aktiv, wenn `aktiv` (angemeldet). */
export function useMitteilungen(aktiv: boolean): MitteilungenState {
  const [roh, setRoh] = useState<{ notifications: Notification[]; leads: Lead[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Eigener Zustand: Das Neuladen nach einem Fehler setzt `error` zurück und nähme die Meldung gleich wieder weg
  const [speicherFehler, setSpeicherFehler] = useState<string | null>(null)
  const [loading, setLoading] = useState(aktiv)
  const [version, setVersion] = useState(0)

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
              if (n.type === LEAD_CAPTURED || n.type === ALERT_WEEKLY) void laden()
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

  const neuLaden = useCallback(() => {
    setLoading(true)
    setVersion((v) => v + 1)
  }, [])
  const reload = useCallback(() => {
    setSpeicherFehler(null)
    neuLaden()
  }, [neuLaden])

  // Sofort anzeigen, dann speichern; schlägt das fehl: Meldung und vom Server neu laden
  const markieren = useCallback(
    (ids: string[], status: MitteilungStatus) => {
      if (ids.length === 0) return
      setRoh(
        (r) => r && { ...r, notifications: r.notifications.map((n) => (ids.includes(n.id) ? { ...n, ...status } : n)) },
      )
      setNotificationStatus(ids, status)
        .then(() => setSpeicherFehler(null))
        .catch((e: unknown) => {
          setSpeicherFehler(e instanceof Error ? e.message : String(e))
          neuLaden()
        })
    },
    [neuLaden],
  )

  return useMemo(() => {
    const alle = roh ? mitteilungenAus(roh.notifications, roh.leads, keycloak.tokenParsed?.sub) : null
    const eintraege = alle?.filter((m) => !m.archiviert) ?? null
    const ungelesene = eintraege?.filter((m) => m.ungelesen) ?? []
    return {
      eintraege,
      archiviert: alle?.filter((m) => m.archiviert) ?? [],
      ungelesen: ungelesene.length,
      error,
      speicherFehler,
      loading,
      reload,
      markieren,
      alleGelesen: (art?: Art) =>
        markieren(
          ungelesene.filter((m) => !art || m.art === art).map((m) => m.id),
          { read: true },
        ),
    }
  }, [roh, error, speicherFehler, loading, reload, markieren])
}

/** „03.12.2026, 09:15“ */
export function zeitpunkt(iso: string | null): string {
  if (!iso) return '–'
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** „Montag, 14.12.2026“ aus JJJJ-MM-TT (lokal, nicht UTC) */
export function zustelltag(iso: string): string {
  const [jahr, monat, tag] = iso.split('-').map(Number)
  return new Date(jahr, monat - 1, tag).toLocaleDateString('de-DE', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}
