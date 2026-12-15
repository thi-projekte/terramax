import { useEffect, useState } from 'react'

// Eingaben eines Schritts (geänderter Plan, Grund fürs Überspringen, Protokoll) bleiben erhalten, wenn man die Tour
// kurz verlässt, im Browser zurückgeht oder die Seite neu lädt (#180). Sie liegen nur im sessionStorage dieses Tabs
// und nur, bis der Schritt abgeschlossen ist; danach entfernt Besuchstour.tsx sie mit vergessenAusser.

const PRAEFIX = 'terramax.tour.'

function lesen<T>(schluessel: string): T | undefined {
  try {
    const text = window.sessionStorage.getItem(PRAEFIX + schluessel)
    return text === null ? undefined : (JSON.parse(text) as T)
  } catch {
    return undefined
  }
}

/** Wie useState, aber je Aufgabe (Task-ID) und Feld im sessionStorage gemerkt. */
export function useGemerkt<T>(aufgabe: string, feld: string, anfang: T) {
  const schluessel = `${aufgabe}.${feld}`
  const [wert, setWert] = useState<T>(() => lesen<T>(schluessel) ?? anfang)

  useEffect(() => {
    try {
      window.sessionStorage.setItem(PRAEFIX + schluessel, JSON.stringify(wert))
    } catch {
      // Speicher voll oder gesperrt (z. B. privater Modus): Die Eingabe bleibt dann nur, solange der Schritt offen ist
    }
  }, [schluessel, wert])

  return [wert, setWert] as const
}

/** Entfernt die gemerkten Eingaben aller anderen Aufgaben; ohne laufende Aufgabe (null) alle. */
export function vergessenAusser(aufgabe: string | null): void {
  try {
    for (const schluessel of Object.keys(window.sessionStorage)) {
      const fremd = aufgabe === null || !schluessel.startsWith(`${PRAEFIX}${aufgabe}.`)
      if (schluessel.startsWith(PRAEFIX) && fremd) window.sessionStorage.removeItem(schluessel)
    }
  } catch {
    // sessionStorage nicht verfügbar: dann gibt es auch nichts zu entfernen
  }
}
