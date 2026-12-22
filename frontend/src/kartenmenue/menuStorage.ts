// Merkt den Zustand des Kartenmenüs im Browser (#185, Teil „Filter merken“ aus #188).
// Gespeichert werden nur Layer-Keys und Filterwerte, keine personenbezogenen Daten.

import { useEffect, useState } from 'react'
import type { Mode } from '../shell/navigation'
import { parse, serialize, startState, type KartenmenueState } from './menuState'

/** Mit Version im Namen: Ein neues Format bekommt einen neuen Schlüssel, alte Inhalte werden nicht gelesen. */
export const STORAGE_KEY = 'terramax.kartenmenue.v1'

/** Schon der Zugriff auf localStorage kann werfen (z. B. gesperrte Cookies), deshalb erst im try. */
function browserStorage(): Storage | undefined {
  return globalThis.localStorage
}

/** Lädt den gespeicherten Zustand; ohne Speicher, ohne Eintrag oder bei kaputtem Inhalt gilt der Standard der Rolle. */
export function loadState(storage?: Storage, rolle?: Mode): KartenmenueState {
  try {
    const raw = (storage ?? browserStorage())?.getItem(STORAGE_KEY)
    return raw ? parse(JSON.parse(raw)) : startState(rolle)
  } catch {
    // privater Modus, gesperrter Speicher oder kein gültiges JSON
    return startState(rolle)
  }
}

/** Speichert den Zustand; scheitert das (z. B. privater Modus, Speicher voll), bleibt nur der React-State. */
export function saveState(state: KartenmenueState, storage?: Storage): void {
  try {
    (storage ?? browserStorage())?.setItem(STORAGE_KEY, serialize(state))
  } catch {
    // bewusst ignoriert: Merken ist eine Komfortfunktion
  }
}

/** Zustand des Kartenmenüs, gemeinsam für alle Bereiche der Karte und automatisch gespeichert. */
export function useKartenmenueState(rolle?: Mode): [KartenmenueState, (update: (state: KartenmenueState) => KartenmenueState) => void] {
  const [state, setState] = useState<KartenmenueState>(() => loadState(undefined, rolle))
  useEffect(() => {
    saveState(state)
  }, [state])
  return [state, setState]
}
