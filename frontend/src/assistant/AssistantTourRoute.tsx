import { useState } from 'react'
import { TourRoute } from '../tour/TourRoute'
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

  return (
    <div className="assistant-tour-route">
      <button
        type="button"
        className="btn primary"
        aria-expanded={expanded}
        onClick={() => setExpanded((value) => !value)}
      >
        {expanded ? 'Tourenroute ausblenden' : 'Tourenroute anzeigen'}
      </button>

      {expanded && (
        <div className="assistant-tour-map">
          <strong>{ansicht.titel}</strong>

          <TourRoute ansicht={ansicht} basis={basis} />

          <small className="map-assistant-note">
            Routenvorschau für die ausgewählten Kunden.
            Die Tour wird dadurch nicht gespeichert oder verändert.
          </small>
        </div>
      )}
    </div>
  )
}
