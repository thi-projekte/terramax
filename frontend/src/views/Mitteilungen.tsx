import { useEffect } from 'react'
import MitteilungsListe from '../mitteilungen/MitteilungsListe'
import { useShell } from '../shell/shellContext'
import { Card, Loading } from '../ui/components'

// Dealer Principal: neue Leads der Sales Professionals (notification-service, Event lead.captured)
export default function Mitteilungen() {
  const { mitteilungen, oeffneLead } = useShell()
  const { eintraege, error, loading, reload, alleGelesen, ungelesen } = mitteilungen

  // Wer die Ansicht geöffnet hat, hat die Mitteilungen gesehen; die Markierung „neu“ bleibt bis zum Verlassen
  useEffect(() => () => alleGelesen(), [alleGelesen])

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
      {eintraege && <MitteilungsListe eintraege={eintraege} onOeffneLead={oeffneLead} />}
    </Card>
  )
}
