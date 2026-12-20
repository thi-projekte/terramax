import type { Map as MapboxMap } from 'mapbox-gl'

// Welches Popup kommt beim Klick auf eine H3-Zelle (#185)? Zwei Layer liegen übereinander und haben je ein Popup:
// - `cell-colours-fill` (cellColourLayer.ts): Zellstatus mit Potenzial, Rang, Abdeckung, Händlerentfernung
// - `h3-fill` (AustriaMap.tsx): Agrarfläche laut INVEKOS mit Datenquelle und Konfidenz, Marktpotenzial, H3-ID
// Regel: Sind die Marktlücken eingeblendet, kommt der Zellstatus, sonst die Agrarfläche. So öffnet genau eins.
// Früher entschied die Sichtbarkeit von `cell-colours-fill`, die nur nebenbei über den Marktlücken-Schalter wechselte.

type PopupMap = Pick<MapboxMap, 'getLayer' | 'getLayoutProperty'>

/** true: Klick auf eine Zelle zeigt den Zellstatus (cellColourLayer), false: das Hektar-Popup (AustriaMap). */
export function isCellStatusPopupActive(map: PopupMap): boolean {
  return Boolean(map.getLayer('cell-colours-fill')) &&
    Boolean(map.getLayer('white-spots-fill')) &&
    map.getLayoutProperty('white-spots-fill', 'visibility') !== 'none'
}

/**
 * true: Klick auf eine Zelle zeigt das Hektar-Popup von `h3-fill`. Nicht bei ausgeschaltetem Marktraster
 * (Kartenmenü, layout visibility none) und nicht, wenn der Zellstatus den Klick beantwortet.
 */
export function isMarketGridPopupActive(map: PopupMap): boolean {
  return Boolean(map.getLayer('h3-fill')) &&
    map.getLayoutProperty('h3-fill', 'visibility') !== 'none' &&
    !isCellStatusPopupActive(map)
}
