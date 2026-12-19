// Farben des H3-Marktrasters (#185). Eigene Datei, damit Karte, Regionalanalyse und Legende im Kartenmenü
// dieselben Werte nutzen.

export const MARKET_GRID_COLORS = {
  /** Klassen von niedrig bis hoch, für das Marktpotenzial beim Laden und für jede Kennzahl der Analyse */
  scale: ['#fce5a4', '#f6ad55', '#e76f51', '#b83280', '#7028a0'],
  /** Zelle ohne Wert */
  unknown: '#9ca3af',
  /** Zellgrenze */
  line: '#146b50'
} as const
