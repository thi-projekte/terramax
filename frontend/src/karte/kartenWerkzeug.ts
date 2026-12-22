import { createContext, useContext } from 'react'

// Was die Bereiche neben der Karte auf der Karte auslösen können (#194). Die Karte selbst liegt in Kartenbereich.tsx.

/** `fahrzeit` blendet Fahrzeitzonen und Versorgungslücken ein, `simulation` startet dazu die Standortsimulation */
export type WerkzeugArt = 'fahrzeit' | 'simulation'

export type KartenWerkzeug = Readonly<{
  /** neu je Klick, damit dasselbe Werkzeug ein zweites Mal gestartet werden kann */
  key: number
  art: WerkzeugArt
}>

export type KartenAktionen = Readonly<{
  starteWerkzeug: (art: WerkzeugArt) => void
  /** Ein Lead wurde geändert: Pins auf der Karte aktualisieren */
  leadsGeaendert: () => void
}>

export const KartenAktionenContext = createContext<KartenAktionen>({
  starteWerkzeug: () => {},
  leadsGeaendert: () => {},
})

export const useKartenAktionen = () => useContext(KartenAktionenContext)
