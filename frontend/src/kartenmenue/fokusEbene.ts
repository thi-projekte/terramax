// „Auf der Karte zeigen“ aus der Glocke (#185): In welcher Kartenebene ist der Betrieb zu sehen?
// Reine Funktion, damit die Zuordnung testbar ist und auch für andere Fokus-Quellen gilt.

import type { CustomerStatus } from '../api/terramaxApi'
import type { LayerKey } from './layerCatalog'

export type Betrieb = Readonly<{
  /** true bei offenem Lead (LEAD oder QUALIFIED), so liefert es der Hinweis der Glocke */
  lead: boolean
  /** genauer Status, falls bekannt; hat Vorrang vor lead */
  status?: CustomerStatus | null
}>

/**
 * Ebene, die den Betrieb zeigt, oder undefined, wenn keine Ebene ihn sicher enthält.
 * - offener Lead (LEAD, QUALIFIED) → leads, verloren (LOST) → leadsLost; beide Ebenen kommen aus dem terramax-service
 * - Kunde → customers nur, wenn er in der Kunden-Ebene vorkommt. Die kommt aus dem CRM-Export (/kunden.geojson)
 *   mit eigenen IDs, ein Kunde aus dem terramax-service steht dort also im Allgemeinen nicht.
 */
export function ebeneFuerBetrieb(betrieb: Betrieb, inKundenEbene = false): LayerKey | undefined {
  const status = betrieb.status ?? (betrieb.lead ? 'LEAD' : 'CUSTOMER')
  switch (status) {
    case 'LEAD':
    case 'QUALIFIED':
      return 'leads'
    case 'LOST':
      return 'leadsLost'
    default:
      return inKundenEbene ? 'customers' : undefined
  }
}
