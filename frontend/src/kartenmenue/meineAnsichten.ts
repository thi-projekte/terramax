// „Meine Ansichten“ im Kartenmenü (#188): eigene gespeicherte Kartenansichten des Dealer Principal.
// Geladen wird beim Öffnen des Bereichs Ebenen und nach jeder Änderung, ohne Dauerabfrage. Ohne Berechtigung
// (enabled false, z. B. Sales Professional) gibt es keinen Request.

import { useCallback, useEffect, useState } from 'react'
import {
  createMapView,
  deleteMapView,
  getMapViews,
  MapViewNameTakenError,
  updateMapView,
  type MapView
} from '../api/mapViewApi'
import { TerramaxApiError } from '../api/terramaxApi'
import type { AnsichtConfig } from './ansichtConfig'

export type ListStatus = 'idle' | 'loading' | 'ready' | 'error'

export type MeineAnsichten = Readonly<{
  views: readonly MapView[]
  status: ListStatus
  reload: () => void
  save: (name: string, description: string, config: AnsichtConfig) => Promise<void>
  rename: (id: number, name: string, description: string) => Promise<void>
  overwrite: (id: number, config: AnsichtConfig) => Promise<void>
  remove: (id: number) => Promise<void>
}>

/** Verständlicher Text zu einem Fehler beim Laden oder Speichern. */
export function fehlerText(error: unknown): string {
  if (error instanceof MapViewNameTakenError) return error.message
  if (error instanceof TerramaxApiError) return `Das hat nicht geklappt (Status ${error.status}).`
  return 'Keine Verbindung zum Server.'
}

/** Nur eigene Ansichten, nach Name (ohne Groß- und Kleinschreibung) */
export function eigene(views: readonly MapView[]): MapView[] {
  return views
    .filter((view) => view.own)
    .sort((a, b) => a.name.localeCompare(b.name, 'de', { sensitivity: 'base' }) || a.id - b.id)
}

export function useMeineAnsichten(enabled: boolean, open: boolean): MeineAnsichten {
  const [views, setViews] = useState<readonly MapView[]>([])
  const [status, setStatus] = useState<ListStatus>('idle')
  // Jede Erhöhung lädt neu (wie reload in api/useApi.ts)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!enabled || !open) return
    // Nur die Antwort der jüngsten Anfrage zählt
    let aktiv = true
    getMapViews()
      .then((list) => {
        if (!aktiv) return
        setViews(eigene(list))
        setStatus('ready')
      })
      .catch(() => {
        if (aktiv) setStatus('error')
      })
    return () => {
      aktiv = false
    }
  }, [enabled, open, version])

  /** Neu laden, z. B. nach „Erneut versuchen“ oder einer Änderung, mit Ladeanzeige */
  const reload = useCallback(() => {
    if (!enabled) return
    setStatus('loading')
    setVersion((v) => v + 1)
  }, [enabled])

  // Nach jeder Änderung neu laden; Fehler gehen an den Aufrufer (Dialog bzw. Zeile zeigt sie an)
  const save = async (name: string, description: string, config: AnsichtConfig) => {
    await createMapView({ name, description: description || null, config })
    reload()
  }
  const rename = async (id: number, name: string, description: string) => {
    await updateMapView(id, { name, description })
    reload()
  }
  const overwrite = async (id: number, config: AnsichtConfig) => {
    await updateMapView(id, { config })
    reload()
  }
  const remove = async (id: number) => {
    await deleteMapView(id)
    reload()
  }

  return { views, status, reload, save, rename, overwrite, remove }
}
