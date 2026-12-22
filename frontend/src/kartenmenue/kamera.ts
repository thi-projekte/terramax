// Kartenausschnitt merken und Globus-Intro nur einmal je Sitzung (#185).
// Gemeinsam für alle Kartenansichten. Gespeichert werden nur Zentrum, Zoom, Drehung und Neigung, nichts Personenbezogenes.

import type { Map as MapboxMap } from 'mapbox-gl'
import { FOKUS_ZOOM, type KartenFokus } from '../kartenFokus'

/** Eigener Schlüssel: der Ausschnitt ändert sich laufend und soll den Menü-Zustand nicht mitschreiben */
export const KAMERA_KEY = 'terramax.kartenmenue.kamera.v1'
/** In sessionStorage: das Intro (Globus und Flug nach Österreich) läuft nur beim ersten Kartenaufruf je Sitzung */
export const INTRO_KEY = 'terramax.kartenmenue.intro'

const SPEICHER_VERZOEGERUNG_MS = 500

export type Kamera = Readonly<{
  center: readonly [number, number]
  zoom: number
  bearing: number
  pitch: number
}>

/** Startbild des Intros */
export const GLOBUS: Kamera = { center: [5, 20], zoom: 1.5, bearing: 0, pitch: 0 }
/** Ziel des Intros und Start ohne gemerkten Ausschnitt */
export const OESTERREICH: Kamera = { center: [14.2, 47.6], zoom: 6.1, bearing: 0, pitch: 0 }

export type StartPlan = Readonly<{
  kamera: Kamera
  /** true: mit GLOBUS starten und nach Österreich bzw. zum Fokus fliegen */
  intro: boolean
}>

type Ort = Pick<KartenFokus, 'latitude' | 'longitude'>

/**
 * Womit die Karte startet. Das Intro hat beim ersten Aufruf der Sitzung Vorrang (es fliegt dann zum Fokus);
 * danach startet die Karte ohne Flug beim Fokus aus der Glocke, sonst beim gemerkten Ausschnitt, sonst über Österreich.
 */
export function startKamera(fokus: Ort | null, gespeichert: Kamera | null, introGesehen: boolean): StartPlan {
  if (!introGesehen) return { kamera: GLOBUS, intro: true }
  if (fokus) return { kamera: { center: [fokus.longitude, fokus.latitude], zoom: FOKUS_ZOOM, bearing: 0, pitch: 0 }, intro: false }
  return { kamera: gespeichert ?? OESTERREICH, intro: false }
}

/** true, wenn die Karte schon beim Fokus gestartet ist und nur noch das Popup fehlt */
export function startetBeiFokus(plan: StartPlan, fokus: Ort): boolean {
  return !plan.intro && plan.kamera.center[0] === fokus.longitude && plan.kamera.center[1] === fokus.latitude
}

// ---------- Einlesen mit Prüfung ----------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function between(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
}

/** Prüft einen gespeicherten Ausschnitt; alles Ungültige ergibt null. */
export function parseKamera(value: unknown): Kamera | null {
  if (!isRecord(value) || !Array.isArray(value.center) || value.center.length !== 2) return null
  const [lng, lat] = value.center as unknown[]
  const { zoom, bearing, pitch } = value
  if (!between(lng, -180, 180) || !between(lat, -90, 90)) return null
  if (!between(zoom, 0, 24) || !between(bearing, -360, 360) || !between(pitch, 0, 85)) return null
  return { center: [lng, lat], zoom, bearing, pitch }
}

/** Längengrad nach dem Weiterdrehen über die Datumsgrenze wieder auf -180 bis 180 */
function wrapLng(lng: number): number {
  return ((((lng + 180) % 360) + 360) % 360) - 180
}

export type KameraMap = Pick<MapboxMap, 'getCenter' | 'getZoom' | 'getBearing' | 'getPitch' | 'on' | 'off'>

export function kameraVon(map: KameraMap): Kamera {
  const { lng, lat } = map.getCenter()
  return { center: [wrapLng(lng), lat], zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() }
}

// ---------- Speicher ----------

/** Schon der Zugriff kann werfen (z. B. gesperrte Cookies), deshalb erst im try. */
function local(): Storage | undefined {
  return globalThis.localStorage
}

function session(): Storage | undefined {
  return globalThis.sessionStorage
}

export function loadKamera(storage?: Storage): Kamera | null {
  try {
    const raw = (storage ?? local())?.getItem(KAMERA_KEY)
    return raw ? parseKamera(JSON.parse(raw)) : null
  } catch {
    // gesperrter Speicher oder kein gültiges JSON: wie ohne gemerkten Ausschnitt
    return null
  }
}

export function saveKamera(kamera: Kamera, storage?: Storage): void {
  try {
    (storage ?? local())?.setItem(KAMERA_KEY, JSON.stringify(kamera))
  } catch {
    // bewusst ignoriert: Merken ist eine Komfortfunktion
  }
}

export function introGesehen(storage?: Storage): boolean {
  try {
    return (storage ?? session())?.getItem(INTRO_KEY) === '1'
  } catch {
    return false
  }
}

export function merkeIntro(storage?: Storage): void {
  try {
    (storage ?? session())?.setItem(INTRO_KEY, '1')
  } catch {
    // ohne Speicher läuft das Intro eben wieder
  }
}

/**
 * Speichert den Ausschnitt nach jeder Bewegung, gebündelt: erst wenn die Karte eine halbe Sekunde stillsteht.
 * Die zurückgegebene Funktion meldet ab und schreibt einen noch offenen Stand sofort.
 */
export function merkeKamera(map: KameraMap, storage?: Storage): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  const save = () => {
    timer = undefined
    saveKamera(kameraVon(map), storage)
  }
  const onMoveEnd = () => {
    if (timer !== undefined) clearTimeout(timer)
    timer = setTimeout(save, SPEICHER_VERZOEGERUNG_MS)
  }
  map.on('moveend', onMoveEnd)
  return () => {
    map.off('moveend', onMoveEnd)
    if (timer !== undefined) {
      clearTimeout(timer)
      save()
    }
  }
}
