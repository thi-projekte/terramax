// Farben der Fahrzeitabdeckung (#19). Eigene Datei, damit Karte und Legende im Kartenmenü dieselben Werte nutzen.

export const COVERAGE_COLORS = {
  /** Fläche innerhalb von 60 Minuten Fahrzeit */
  zone: '#3b82f6',
  /** Rand der Fahrzeitzone */
  border: '#1d4ed8',
  /** H3-Zellen außerhalb aller Fahrzeitzonen */
  gap: '#ef4444',
  /** Standorte, von denen aus die Fahrzeit berechnet wird */
  site: '#2563eb'
} as const
