import type { ReactNode } from 'react'
import { kartenZiel } from '../alerts'
import { EmpfehlungKonfidenz } from '../empfehlung/EmpfehlungKonfidenz'
import { crmLink, type KartenFokus } from '../kartenFokus'
import { KonfidenzBalken } from '../konfidenz/Konfidenz'
import { balkenFuer } from '../konfidenz/datenquellen'
import { QUELLE_LABEL } from '../ui/format'
import { zeitpunkt, zustelltag, type Mitteilung } from './mitteilungen'

/** Wohin ein Klick führt: einen Lead öffnen oder einen Kunden auf der Karte zeigen (#192) */
export type Ziel = Readonly<{ text: string; lead?: number; karte?: Omit<KartenFokus, 'key'> }>

/** Was eine Zeile zeigt, gleich für Glocke und Ansicht „Mitteilungen“ (#191) */
export type Darstellung = Readonly<{
  titel: ReactNode
  /** graue Zeilen darunter */
  zeilen: ReactNode[]
  ziel: Ziel | null
  /** nur in der Glocke, zum Aufklappen (Grundlage, Konfidenz, CRM) */
  details?: ReactNode
}>

/** Untertitel eines Abschnitts, z. B. der Zustelltag der Hinweise; null: keiner (#191) */
export function untertitel(liste: Mitteilung[]): string | null {
  const erster = liste[0]
  return erster?.art === 'hinweis' ? `zugestellt am ${zustelltag(erster.deliveredOn)}` : null
}

// Darstellung je Art (#191): Eine neue Art braucht hier einen Fall und einen Eintrag in arten.ts; Glocke und Seite
// folgen von selbst.
export function darstellung(m: Mitteilung): Darstellung {
  switch (m.art) {
    case 'lead': {
      const { lead } = m
      const quelle = lead?.note?.source ?? lead?.source
      const veranstaltung = lead?.note?.eventName
      return {
        titel: (
          <>
            Neuer Lead: {lead?.name ?? `Kunde ${m.customerId}`}
            {lead?.city && `, ${lead.city}`}
          </>
        ),
        zeilen: [
          `Erfasst von ${lead?.note?.createdByName ?? 'unbekannt'}`,
          `Quelle: ${quelle ? (QUELLE_LABEL[quelle] ?? quelle) : 'unbekannt'}${veranstaltung ? ` (${veranstaltung})` : ''} · ${zeitpunkt(m.time)}`,
        ],
        // nicht mehr in der Leadliste: meist inzwischen Kunde, dann öffnet sich der Kunde (#192)
        ziel: { text: lead ? 'Lead öffnen' : 'Kunde öffnen', lead: m.customerId },
      }
    }
    case 'hinweis': {
      const { alert } = m
      const karte = kartenZiel(alert)
      const crm = crmLink(alert.crmUrl)
      return {
        titel: alert.reason,
        zeilen: [
          `${alert.customerName ?? 'Unbekannter Kunde'}${alert.region ? ` · ${alert.region}` : ''}${alert.lead ? ' · Lead' : ''}`,
          <>
            <KonfidenzBalken anzahl={balkenFuer(alert.confidence.level)} /> Konfidenz {alert.confidence.level}
          </>,
        ],
        ziel: alert.lead
          ? { text: 'Lead öffnen', lead: m.customerId }
          : karte
            ? { text: 'Auf der Karte zeigen', karte }
            : null,
        details: (
          <>
            <p className="bell-meta">Quelle: {alert.source}</p>
            <EmpfehlungKonfidenz bewertung={alert.confidence} grundlage={alert.basedOn} />
            {crm && (
              <div className="bell-actions">
                <a className="bell-action" href={crm} target="_blank" rel="noopener noreferrer">
                  Im CRM öffnen
                </a>
              </div>
            )}
          </>
        ),
      }
    }
  }
}
