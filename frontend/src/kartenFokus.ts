import mapboxgl from 'mapbox-gl'
import type { LayerKey } from './kartenmenue/layerCatalog'

// „Auf der Karte zeigen“ aus der Glocke (#131): Die Karte fliegt zu einem Kunden und öffnet ein Popup.
// Eigenes Popup statt des Kunden-Layers, weil dessen Kunden aus dem CRM-Export kommen (andere IDs als im
// terramax-service) und Leads dort noch fehlen (#126). Die Koordinaten liefert der terramax-service mit dem Hinweis.

export type KartenFokus = Readonly<{
  /** neu je Klick, damit derselbe Kunde ein zweites Mal angezeigt werden kann */
  key: number
  name: string
  region: string | null
  /** worum es geht, z. B. der Hinweis aus der Glocke */
  anlass: string
  latitude: number
  longitude: number
  crmUrl: string | null
  /** Kartenebene, die den Betrieb zeigt; das Kartenmenü blendet sie ein, falls sie aus ist. Ohne: wie bisher */
  ebene?: LayerKey
}>

export const FOKUS_ZOOM = 11

/** Nur echte Web-Links, wie im Kunden-Popup der Karte. */
export function crmLink(url: string | null | undefined): string | null {
  return url && /^https?:\/\//.test(url) ? url : null
}

function popupInhalt(fokus: KartenFokus): HTMLDivElement {
  const box = document.createElement('div')
  box.style.cssText = 'color:#222;padding:6px;text-align:center;min-width:180px;max-width:240px'

  const title = document.createElement('strong')
  title.textContent = fokus.name
  box.append(title)

  if (fokus.region) {
    const region = document.createElement('p')
    region.textContent = fokus.region
    box.append(region)
  }

  const anlass = document.createElement('p')
  anlass.style.fontSize = '11px'
  anlass.textContent = fokus.anlass
  box.append(anlass)

  const url = crmLink(fokus.crmUrl)
  if (url) {
    const link = document.createElement('a')
    link.href = url
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.textContent = 'Im CRM öffnen'
    box.append(link)
  } else {
    const none = document.createElement('p')
    none.textContent = 'Kein CRM-Link verfügbar'
    box.append(none)
  }
  return box
}

// Je Karte nur ein Popup aus der Glocke; ein neuer Klick ersetzt das alte
const offenePopups = new WeakMap<mapboxgl.Map, mapboxgl.Popup>()

/** Popup am Kunden öffnen (ohne Kameraflug). */
export function kundenPopup(map: mapboxgl.Map, fokus: KartenFokus): mapboxgl.Popup {
  offenePopups.get(map)?.remove()
  const popup = new mapboxgl.Popup({ closeButton: true, maxWidth: '260px' })
    .setLngLat([fokus.longitude, fokus.latitude])
    .setDOMContent(popupInhalt(fokus))
    .addTo(map)
  offenePopups.set(map, popup)
  return popup
}

/** Zum Kunden fliegen und nach dem Flug das Popup öffnen. */
export function fliegeZuKunde(map: mapboxgl.Map, fokus: KartenFokus): void {
  map.once('moveend', () => kundenPopup(map, fokus))
  map.flyTo({ center: [fokus.longitude, fokus.latitude], zoom: FOKUS_ZOOM, essential: true })
}
