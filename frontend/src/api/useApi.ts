import { useCallback, useEffect, useState } from 'react'

export type ApiState<T> = {
  data: T | null
  error: string | null
  loading: boolean
  reload: () => void
}

/**
 * Lädt Daten beim ersten Rendern (und bei reload). `load` sollte stabil sein (Modul-Funktion oder useCallback),
 * sonst wird bei jedem Rendern neu geladen. Für andere Parameter die Komponente per `key` neu aufbauen.
 */
export function useApi<T>(load: () => Promise<T>): ApiState<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let aktiv = true
    load()
      .then((result) => {
        if (!aktiv) return
        setData(result)
        setError(null)
      })
      .catch((e: unknown) => {
        if (aktiv) setError(e instanceof Error ? e.message : String(e))
      })
      .finally(() => {
        if (aktiv) setLoading(false)
      })
    return () => {
      aktiv = false
    }
  }, [load, version])

  const reload = useCallback(() => {
    setLoading(true)
    setVersion((v) => v + 1)
  }, [])
  return { data, error, loading, reload }
}
