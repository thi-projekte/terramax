import { useState } from 'react'
import { TourRoute, TourRouteKarte } from '../tour/TourRoute'
import { getMyDealer } from '../api/terramaxApi'
import { useApi } from '../api/useApi'
import { basisVon } from '../tour/route'
import { assistantRoute } from './assistantRoute'
import '../tour/tour.css'

type Props = {
  action: string
  data: Record<string, unknown>
}

export default function AssistantTourRoute({
  action,
  data,
}: Readonly<Props>) {
  const [expanded, setExpanded] = useState(data.showRoute === true)

  const dealer = useApi(getMyDealer)

  const basis = action === 'plan_tour'
    ? basisVon(dealer.data)
    : null

  const ansicht = assistantRoute(action, data)

  if (!ansicht) return null

  const results = action === 'visit_results'
  const label = results ? 'Besuchsergebnisse' : 'Tourenroute'

  return (
    <div className="assistant-tour-route">
      <button
        type="button"
        className="btn primary"
        aria-expanded={expanded}
        onClick={() => setExpanded((value) => !value)}
      >
        {`${label} ${expanded ? 'ausblenden' : 'anzeigen'}`}
      </button>

      {expanded && (
        <div className="assistant-tour-map">
          <strong>{ansicht.titel}</strong>

          {results ? (
            <>
              {ansicht.halte.some((halt) => halt.latitude !== null && halt.longitude !== null) && (
                <TourRouteKarte ansicht={ansicht} basis={null} route={{ etappen: [], linie: [], strasse: false }} />
              )}
              <small className="map-assistant-note">
                Grün: dokumentiert · Gelb: übersprungen · übrige Halte: offen.
                Es werden gespeicherte Besuchsstatus, keine tatsächlich gefahrene Strecke angezeigt.
              </small>
              <ol className="route-ablauf">
                {ansicht.halte.map((halt) => (
                  <li key={halt.kundeId}>
                    <strong>{halt.name}</strong> — {halt.resultNote}
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <>
              <TourRoute ansicht={ansicht} basis={basis} />
              <small className="map-assistant-note">
                Routenvorschau für die ausgewählten Kunden.
                Die Tour wird dadurch nicht gespeichert oder verändert.
              </small>
            </>
          )}
        </div>
      )}
    </div>
  )
}
