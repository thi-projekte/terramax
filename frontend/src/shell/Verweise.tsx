import type { ReactNode } from 'react'
import type { CustomerStatus } from '../api/terramaxApi'
import { useShell } from './shellContext'

// Verweise zwischen den Ansichten der User Journey: Tour → Halt → Kunde/Lead → Protokoll (#181–#183).
// Ohne passende Rolle (z. B. reiner Dealer Principal ohne Leads-Ansicht) erscheint nur der Text.

function Verweis({ onOpen, title, children }: { onOpen?: () => void; title: string; children: ReactNode }) {
  if (!onOpen) return <span>{children}</span>
  return (
    <button
      type="button"
      className="linkbtn"
      title={title}
      onClick={(e) => {
        // Zeilen und Karten sind oft selbst anklickbar
        e.stopPropagation()
        onOpen()
      }}
    >
      {children}
    </button>
  )
}

/** Kunde oder Lead: öffnet „Leads & Kunden“ mit dem Detail. */
export function KundeVerweis({
  customerId,
  status,
  children,
}: {
  customerId: number
  status: CustomerStatus | null | undefined
  children: ReactNode
}) {
  const { oeffneKunde, oeffneLead } = useShell()
  const lead = status != null && status !== 'CUSTOMER'
  const open = lead ? oeffneLead : oeffneKunde
  return (
    <Verweis onOpen={open && (() => open(customerId))} title={lead ? 'Lead öffnen' : 'Kunden öffnen'}>
      {children}
    </Verweis>
  )
}

/** Tour T-…: öffnet die Tourdetails (Besuchstour bzw. „Touren“ im Dealer-Modus). */
export function TourVerweis({ tourId }: { tourId: number }) {
  const { oeffneTour } = useShell()
  return (
    <Verweis onOpen={() => oeffneTour(tourId)} title="Tourdetails öffnen">
      T-{tourId}
    </Verweis>
  )
}

/** Protokoll P-…: öffnet es in „Protokolle“. */
export function ProtokollVerweis({ protocolId }: { protocolId: number }) {
  const { oeffneProtokoll } = useShell()
  return (
    <Verweis onOpen={oeffneProtokoll && (() => oeffneProtokoll(protocolId))} title="Protokoll öffnen">
      P-{protocolId}
    </Verweis>
  )
}
