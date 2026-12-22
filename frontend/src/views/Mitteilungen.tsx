import { useState } from 'react'
import MitteilungsListe from '../mitteilungen/MitteilungsListe'
import { useShell } from '../shell/shellContext'
import { Card, Loading } from '../ui/components'

type Filter = 'ungelesen' | 'alle' | 'archiviert'

const LEER: Record<Filter, string> = {
  ungelesen: 'Alles gelesen.',
  alle: 'Noch keine Mitteilungen.',
  archiviert: 'Nichts archiviert.',
}

// Dealer Principal: neue Leads der Sales Professionals (notification-service, Event lead.captured).
// Gelesen/ungelesen, archivieren und Filter (#193).
export default function Mitteilungen() {
  const { mitteilungen, oeffneLead } = useShell()
  const { eintraege, archiviert, error, speicherFehler, loading, reload, alleGelesen, markieren, ungelesen } = mitteilungen
  const [filter, setFilter] = useState<Filter>('alle')
  const liste =
    filter === 'archiviert' ? archiviert : filter === 'ungelesen' ? eintraege?.filter((m) => m.ungelesen) : eintraege

  return (
    <Card
      title="Mitteilungen"
      sub={
        eintraege
          ? `${eintraege.length} Mitteilungen${ungelesen > 0 ? `, ${ungelesen} neu` : ''} · neue Leads aus dem Vertrieb`
          : 'Neue Leads aus dem Vertrieb'
      }
      actions={
        <>
          <button type="button" className="btn sm" onClick={alleGelesen} disabled={ungelesen === 0}>
            Alle gelesen
          </button>
          <button type="button" className="btn sm" onClick={reload}>
            Aktualisieren
          </button>
        </>
      }
    >
      <Loading error={error} loading={loading && !eintraege} />
      {speicherFehler && (
        <p className="hint crit" role="alert">
          Änderung nicht gespeichert: {speicherFehler}
        </p>
      )}
      <div className="seg mitteilungen-filter" role="group" aria-label="Mitteilungen filtern">
        <button type="button" className={filter === 'ungelesen' ? 'on' : ''} onClick={() => setFilter('ungelesen')}>
          Ungelesen ({ungelesen})
        </button>
        <button type="button" className={filter === 'alle' ? 'on' : ''} onClick={() => setFilter('alle')}>
          Alle ({eintraege?.length ?? 0})
        </button>
        <button type="button" className={filter === 'archiviert' ? 'on' : ''} onClick={() => setFilter('archiviert')}>
          Archiviert ({archiviert.length})
        </button>
      </div>
      {liste && (
        <MitteilungsListe
          eintraege={liste}
          onOeffneLead={oeffneLead}
          onMarkieren={markieren}
          mitAktionen
          leerText={LEER[filter]}
        />
      )}
    </Card>
  )
}
