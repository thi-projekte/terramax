// Karten in einer scrollbaren Seite: Auf Touch-Geräten scrollt ein Finger die Seite, erst zwei Finger
// verschieben die Karte (Mapbox „cooperativeGestures“). Sonst bleibt man beim Scrollen in der Karte hängen.

/** Deutsche Hinweistexte, die Mapbox bei blockierter Geste kurz über der Karte einblendet */
export const GESTEN_LOCALE = {
  'TouchPanBlocker.Message': 'Zum Verschieben der Karte zwei Finger verwenden',
  'ScrollZoomBlocker.CtrlMessage': 'Zum Zoomen Strg gedrückt halten und scrollen',
  'ScrollZoomBlocker.CmdMessage': 'Zum Zoomen ⌘ gedrückt halten und scrollen',
}

/** true auf Geräten, die hauptsächlich per Touch bedient werden (Handy, Tablet) */
export function istTouchGeraet(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches
}
