import AppShell from './shell/AppShell'

// Oberfläche nach dem Vision-Prototyp docs/vision/TerraMax_Interactive.html (Seitenleiste, Rollen-Ansichten).
export default function App() {
  return <AppShell />
import { useState } from 'react'
import keycloak from './keycloak'
import { loadDeliveryDay, saveDeliveryDay } from './settings'
import NotificationBell from './NotificationBell'
import SettingsMenu from './SettingsMenu'
import ProfileMenu from './ProfileMenu'
import RoleSections from './RoleSections'
import AustriaMap from './AustriaMap'
import Besuchstour from './tour/Besuchstour'
import Schnellerfassung from './lead/Schnellerfassung'
import type { KartenFokus } from './kartenFokus'
import './AppTabs.css'

type Tab = 'karte' | 'tour' | 'erfassung'

// Reiter oben: Marktkarte und Besuchstour liegen nicht untereinander, man sieht immer nur einen Bereich.
// Der gewählte Reiter steht im URL-Hash (#karte / #tour / #erfassung), damit er nach dem Neuladen erhalten bleibt.
// Erst nach dem Login abfragen (App wird erst nach keycloak.init gerendert, siehe main.tsx)
const darfTourSehen = () => keycloak.hasRealmRole('sales_professional')

function startTab(): Tab {
  const hash = window.location.hash.slice(1)
  if (hash === 'karte' || ((hash === 'tour' || hash === 'erfassung') && darfTourSehen())) return hash
  // Reine Sales Professionals starten in der Besuchstour, alle anderen auf der Karte
  return darfTourSehen() && !keycloak.hasRealmRole('dealer_principal') ? 'tour' : 'karte'
}

function App() {
    const username = keycloak.tokenParsed?.preferred_username ?? ''
    const [deliveryDay, setDeliveryDay] = useState(() => loadDeliveryDay(username))

    function changeDeliveryDay(day: number) {
        setDeliveryDay(day)
        saveDeliveryDay(username, day)
    }
  const darfTour = darfTourSehen()
  const [tab, setTab] = useState<Tab>(startTab)
  // „Auf der Karte zeigen“ aus der Glocke (#131): zur Marktkarte wechseln, die Karte fliegt zum Kunden.
  // Beim Verlassen der Karte vergessen, sonst flöge sie beim nächsten Öffnen der Karte wieder dorthin
  const [kartenFokus, setKartenFokus] = useState<KartenFokus | null>(null)

  const wechseln = (neu: Tab) => {
    setTab(neu)
    if (neu !== 'karte') setKartenFokus(null)
    window.history.replaceState(null, '', `#${neu}`)
  }

  const zeigeAufKarte = (ziel: Omit<KartenFokus, 'key'>) => {
    setKartenFokus({ ...ziel, key: Date.now() })
    wechseln('karte')
  }

  return (
 <main>
     <header className="top-bar">
         <h1>Terramax</h1>
         <div className="top-bar-actions">
             <NotificationBell deliveryDay={deliveryDay} onZeigeAufKarte={zeigeAufKarte} />
             <SettingsMenu deliveryDay={deliveryDay} onDeliveryDayChange={changeDeliveryDay} />
             <ProfileMenu username={username} onSignOut={() => keycloak.logout()} />
         </div>
     </header>

      <RoleSections />

      {darfTour && (
        <nav className="app-tabs" aria-label="Bereiche">
          <button type="button" aria-current={tab === 'karte'} onClick={() => wechseln('karte')}>
            Marktkarte
          </button>
          <button type="button" aria-current={tab === 'tour'} onClick={() => wechseln('tour')}>
            Besuchstour
          </button>
          <button type="button" aria-current={tab === 'erfassung'} onClick={() => wechseln('erfassung')}>
            Schnellerfassung
          </button>
        </nav>
      )}

      {tab === 'karte' && (
        <>
          <h2>Agricultural Market – Austria</h2>
          <AustriaMap fokus={kartenFokus} />
        </>
      )}

      {tab === 'tour' && darfTour && <Besuchstour />}
      {tab === 'erfassung' && darfTour && <Schnellerfassung />}
    </main>
  )
}
