import type { ComponentType } from 'react'
import type { ViewId } from './navigation'
import Cockpit from '../views/Cockpit'
import Marktkarte from '../views/Marktkarte'
import Leads from '../views/Leads'
import TourView from '../views/TourView'
import Protokolle from '../views/Protokolle'
import Aufgaben from '../views/Aufgaben'
import Lagebild from '../views/Lagebild'
import Strategie from '../views/Strategie'
import Erreichbarkeit from '../views/Erreichbarkeit'
import Standort from '../views/Standort'
import Steuerung from '../views/Steuerung'
import Touren from '../views/Touren'
import Quellen from '../views/Quellen'
import Mitteilungen from '../views/Mitteilungen'
import Bewertungsmodell from '../views/Bewertungsmodell'

const VIEWS: Record<ViewId, ComponentType> = {
  cockpit: Cockpit,
  karte: Marktkarte,
  leads: Leads,
  tour: TourView,
  protokolle: Protokolle,
  aufgaben: Aufgaben,
  lagebild: Lagebild,
  strategie: Strategie,
  erreichbarkeit: Erreichbarkeit,
  standort: Standort,
  steuerung: Steuerung,
  touren: Touren,
  quellen: Quellen,
  mitteilungen: Mitteilungen,
  modell: Bewertungsmodell,
}

export default function ViewOutlet({ view }: { view: ViewId }) {
  const View = VIEWS[view]
  // key: beim Wechsel neu aufbauen (z. B. eigene Mapbox-Instanz je Ansicht)
  return <View key={view} />
}
