import { useState } from 'react'
import MitteilungsListe from '../mitteilungen/MitteilungsListe'
import { ARTEN, REIHENFOLGE, type Art } from '../mitteilungen/arten'
import { untertitel } from '../mitteilungen/darstellung'
import { useShell } from '../shell/shellContext'
import { Card, Loading } from '../ui/components'

type Filter = 'ungelesen' | 'alle' | 'archiviert'

const LEER: Record<Filter, string> = {
  ungelesen: 'Alles gelesen.',
  alle: 'Noch keine Mitteilungen.',
  archiviert: 'Nichts archiviert.',
}

// Alle Mitteilungen (#191): je Art ein Abschnitt in der Reihenfolge der Glocke (mitteilungen/arten.ts), darüber der
// Filter nach Status (#193). Sales sehen die Hinweise der Woche, Dealer Principals zusätzlich die neuen Leads.
export default function Mitteilungen() {
  const { mitteilungen, oeffneLead, zeigeAufKarte } = useShell()
  const { eintraege, archiviert, error, speicherFehler, loading, reload, alleGelesen, markieren, ungelesen } = mitteilungen
  const [filter, setFilter] = useState<Filter>('alle')
  const [artFilter, setArtFilter] = useState<Art | 'alle'>('alle')
  const nachStatus =
    filter === 'archiviert' ? archiviert : filter === 'ungelesen' ? eintraege?.filter((m) => m.ungelesen) : eintraege
  const liste = artFilter === 'alle' ? nachStatus : nachStatus?.filter((m) => m.art === artFilter)
  // Filter nach Art aus der Arten-Tabelle (#191), nur Arten, die es für diesen Nutzer gibt (Sales: keine neuen Leads)
  const vorhanden = REIHENFOLGE.filter((art) => [...(eintraege ?? []), ...archiviert].some((m) => m.art === art))

  return (
    <Card
      title="Alle Mitteilungen"
      sub={
        eintraege
          ? `${eintraege.length} Mitteilungen${ungelesen > 0 ? `, ${ungelesen} neu` : ''}`
          : 'Leads und Hinweise der Woche'
      }
      actions={
        <>
          <button type="button" className="btn sm" onClick={() => alleGelesen()} disabled={ungelesen === 0}>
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
      <div className="mitteilungen-filterzeile">
      <div className="seg mitteilungen-filter" role="group" aria-label="Mitteilungen filtern">
        <button type="button" className={filter === 'alle' ? 'on' : ''} onClick={() => setFilter('alle')}>
          Alle ({eintraege?.length ?? 0})
        </button>
        <button type="button" className={filter === 'ungelesen' ? 'on' : ''} onClick={() => setFilter('ungelesen')}>
          Ungelesen ({ungelesen})
        </button>
        <button type="button" className={filter === 'archiviert' ? 'on' : ''} onClick={() => setFilter('archiviert')}>
          Archiviert ({archiviert.length})
        </button>
      </div>
      {vorhanden.length > 1 && (
        <div className="seg mitteilungen-filter" role="group" aria-label="Nach Art filtern">
          <button type="button" className={artFilter === 'alle' ? 'on' : ''} onClick={() => setArtFilter('alle')}>
            Alle Arten
          </button>
          {vorhanden.map((art) => (
            <button
              key={art}
              type="button"
              className={artFilter === art ? 'on' : ''}
              onClick={() => setArtFilter(art)}
            >
              {ARTEN[art].abschnitt}
            </button>
          ))}
        </div>
      )}
      </div>
      {liste && liste.length === 0 && <p className="empty">{LEER[filter]}</p>}
      {liste &&
        liste.length > 0 &&
        REIHENFOLGE.map((art) => {
          const teil = liste.filter((m) => m.art === art)
          if (teil.length === 0) return null
          return (
            <section key={art} className="mitteilungen-abschnitt">
              <h3>
                {ARTEN[art].abschnitt}
                {untertitel(teil) && <span className="xs muted"> · {untertitel(teil)}</span>}
              </h3>
              <MitteilungsListe
                eintraege={teil}
                onOeffneLead={oeffneLead}
                onZeigeAufKarte={zeigeAufKarte}
                onMarkieren={markieren}
                mitAktionen
              />
            </section>
          )
        })}
    </Card>
  )
}
