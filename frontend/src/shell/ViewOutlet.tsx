import type { ComponentType } from 'react'
import type { ViewId } from './navigation'
import Cockpit from '../views/Cockpit'
import Leads from '../views/Leads'
import TourView from '../views/TourView'
import Protokolle from '../views/Protokolle'
import Aufgaben from '../views/Aufgaben'
import Lagebild from '../views/Lagebild'
import Erreichbarkeit from '../views/Erreichbarkeit'
import Steuerung from '../views/Steuerung'
import Touren from '../views/Touren'
import Quellen from '../views/Quellen'
import Mitteilungen from '../views/Mitteilungen'
import Bewertungsmodell from '../views/Bewertungsmodell'

/** `karte` und `strategie` sind die Karte ohne Bereich daneben und haben deshalb keinen eigenen Inhalt (#194) */
const VIEWS: Record<Exclude<ViewId, 'karte' | 'strategie'>, ComponentType> = {
  cockpit: Cockpit,
  leads: Leads,
  tour: TourView,
  protokolle: Protokolle,
  aufgaben: Aufgaben,
  lagebild: Lagebild,
  erreichbarkeit: Erreichbarkeit,
  steuerung: Steuerung,
  touren: Touren,
  quellen: Quellen,
  mitteilungen: Mitteilungen,
  modell: Bewertungsmodell,
}

export default function ViewOutlet({ view }: { view: ViewId }) {
  if (view === 'karte' || view === 'strategie') return null
  const View = VIEWS[view]
  // key: beim Wechsel neu aufbauen. Die Karte ist nicht betroffen, sie liegt daneben in karte/Kartenbereich.tsx
  return <View key={view} />
}
