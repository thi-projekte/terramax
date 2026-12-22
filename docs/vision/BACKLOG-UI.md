# Backlog: Lücken zwischen neuer Oberfläche und Vision-Prototyp

Die Oberfläche im `frontend` folgt jetzt dem Aufbau von [`TerraMax_Interactive.html`](TerraMax_Interactive.html): Seitenleiste, Rollen-Ansichten, Design-Tokens.
Im ersten Schritt wurde **nur das Frontend** umgebaut. Bestehende Komponenten (Mapbox-Marktkarte, Besuchstour, Schnellerfassung) und vorhandene Endpunkte des terramax-service sind eingebunden.
Alles, was dafür noch Daten oder Endpunkte braucht, zeigt in der App den Platzhalter „Noch nicht verfügbar“ und steht hier.

Die Zeilenangaben beziehen sich auf `TerraMax_Interactive.html`.

## Was schon echte Daten nutzt

| Ansicht | Datenquelle |
|---|---|
| Cockpit: Offene Interessenten, Fällige Follow-ups, Geplante Besuche, Kunden je Region | `GET /leads`, `GET /tours`, `GET /tours/{id}/protocols`, `GET /customers` |
| Karte (eine Instanz für beide Rollen, [Aufbau](../../frontend/src/karte/README.md)) mit den Bereichen Mein Gebiet, Leads & Kunden, Lagebild, Erreichbarkeit & Standorte und Mitteilungen | `AustriaMap` (Mapbox, H3, Standorte, Isochronen, Simulation) |
| Leads: Interessenten und Kunden, Detailpanel mit Protokollen | `GET /leads`, `GET /customers`, `GET /customers/{id}/protocols` |
| Besuchstour: geführter Ablauf und Tourhistorie | CIB seven (`tour/Besuchstour.tsx`), `GET /tours` |
| Besuchstour: Tourroute (Karte mit nummerierten Halten, Ablauf mit Fahrzeit/Strecke je Etappe, Routenvorschlag, Umsortieren per Ziehen) | `GET /dealers/me` (Start/Ende), `GET /tours/{id}`, Mapbox Directions API; Reihenfolge speichert die Engine per `PATCH /tours/{id}` (`customerOrder`) |
| Protokolle: Liste, Detail, offene Follow-ups | `GET /tours` und `GET /tours/{id}/protocols` |
| „+ Interessent erfassen“ | bestehende Schnellerfassung (speech-service `POST /business-cards`, `POST /leads`) |
| Lead-Quellen: Leads je Messe/Quelle | `GET /leads` |
| Erreichbarkeit: Mein Händler | `GET /dealers/me` |

Seit #194 gibt es die eigenen Kartenseiten nicht mehr. In den Tabellen unten heißt „Cockpit“ jetzt „Mein Gebiet“, „Marktkarte“ und
„Strategische Karte“ heißen „Karte“, und die Standortsimulation gehört zum Bereich „Erreichbarkeit & Standorte“.

## Offene Punkte

### Backend: Daten und Endpunkte

| # | Funktion | Ansicht(en) | Prototyp | Was fehlt |
|---|---|---|---|---|
| B1 | Lead-Status-Workflow: Qualifiziert, Verloren, Konvertieren zum Kunden | Leads, Cockpit-KPI „Qualifiziert“, Lagebild | `drawerLead` (2300), `API` (1880) | Umgesetzt (`PUT /leads/{id}/status`, `PUT /leads/{id}` mit Follow-up). Offen: Kennzahlen im Lagebild. |
| B2 | Lead-Felder Bedarf, Modell, Interesse, Kaufzeitpunkt, Budget, Wettbewerber, Angebot, Follow-up, Zuständig | Leads-Tabelle und -Detail | `viewLeads` (4012) | Felder im Lead-Modell und in `LeadDto` |
| B3 | Region und H3-Zelle je Lead | Cockpit „Meine Regionen“, Lead-Quellen „Regionale Verteilung“ | `viewCockpit` (3954) | `LeadDto` hat nur Koordinaten. Region bzw. H3-Zelle serverseitig zuordnen. |
| B4 | Sammel-Endpunkt für Protokolle | Protokolle, Cockpit | `viewProtocols` (4143) | `GET /protocols`. Bisher fragt das Frontend jede Tour einzeln ab (N+1-Aufrufe). |
| B5 | Verkäufe und Umsatz (12 Monate), Neukunden aus Interessenten, „Verkauf bestätigen“ | Cockpit, Lagebild | `viewLagebild` (4207) | Verkaufs-Entität und Endpunkte |
| B6 | Aufgaben Dealer → Sales: zuweisen, annehmen, erledigen | Aufgaben, Vertriebssteuerung, Topbar „+ Aufgabe zuweisen“ | `viewTasks` (4175), `drawerTask` (2438) | Aufgaben-Entität und Endpunkte, Benachrichtigung über den notification-service |
| B7 | Nächste beste Aktionen und Strategische Empfehlungen mit Begründung, Priorität und Konfidenz | Cockpit, Lagebild | `nbaList` (3362) | Das `ai`-Paket (VisitPrioritizer) hat keine REST-Schnittstelle. |
| B8 | H3-Prioritätsscore je Zelle (S, V, B, G, C, PR), Top-10-Gebiete, White-Spot-Kategorien | Marktkarte, Strategische Karte, Bewertungsmodell | `top10Compact` (3368), `viewModell` (2637) | Scoring-Service und Endpunkt je Zelle, einstellbare Gewichte |
| B9 | Regionen-Tabelle mit Priorität, Regionenvergleich, Regionale Verantwortlichkeiten | Cockpit, Lagebild, Strategische Karte, Vertriebssteuerung | `viewStrategie` (4253), `viewSteuerung` (4370) | Regionen-Stammdaten mit Zuständigkeit, Kennzahlen je Region |
| B10 | Händlerzuordnung je Lead/Kunde (nächstgelegen, empfohlen, zugewiesen) und Erreichbarkeitsanteile (30/60/90 min) | Erreichbarkeit | `viewErreichbarkeit` (4328) | Zuordnung im Backend. Isochronen für 30 und 90 min, bisher nur 60 min im Frontend. |
| B11 | Standortszenarien speichern und vergleichen, Kandidaten-Bewertung | Standortsimulation | `viewStandort` (4271) | Szenario-Entität, Bewertung der Kandidaten |
| B12 | Lead-Quellen: Qualifizierungsrate, Konvertierung, Kosten, € je qualifiziertem Lead | Lead-Quellen | `viewQuellen` (4392) | braucht B1, B5 und Kosten je Messe |
| B13 | Vertriebsteam-Übersicht je Sales Professional | Vertriebssteuerung | `viewSteuerung` (4370) | Kennzahlen je Mitarbeiter (Leads, Besuche, Konvertierungen) |
| B14 | Benachrichtigungen und Ereignisprotokoll („Signale aus dem Vertrieb“, „Was zuletzt passiert ist“) | Topbar 🔔, Cockpit, Lagebild | `notifPanelHTML` (3903), `notifyRules` (3844) | Die Glocke zeigt noch Mock-Daten aus `alerts.ts`. Anbindung an den notification-service bzw. Kafka-Events fehlt. |
| B15 | Kundendaten: Flotte, letzter Besuch, Kunde seit, Servicebedarf, Umsatz | Leads → Kunden | `viewCustomers` (4043), `drawerCustomer` (2383) | Felder in `CustomerDto`. `lastVisit` gibt es bisher nur je Tourhalt. |
| B16 | Zeitreihen „Neue Interessenten“ und „Bestätigte Verkäufe“ je Monat | Lagebild | `barChart` (4192) | Aggregations-Endpunkt, braucht B5 |

### Frontend: ohne neue Endpunkte machbar

| # | Funktion | Ansicht(en) | Prototyp |
|---|---|---|---|
| ~~F1~~ | ~~Tourroute auf der Karte (nummerierte Halte, Linie)~~ – umgesetzt (`tour/TourRoute.tsx`) | Besuchstour | `viewTour` (4079) |
| F2 | Besuchsplan vorab bearbeiten: Reihenfolge, Halt entfernen, Kandidaten hinzufügen | Besuchstour | `viewTour` (4079). `PATCH /tours/{id}` und `DELETE /tours/{t}/stops/{c}` gibt es schon. |
| F3 | Speech-Review mit Feld-Herkunft („erkannt aus …“), 12-Schritte-Prozessleiste, neue Leads aus Kundenempfehlungen | Besuchstour → Protokoll prüfen | `speechPanel` (3617), `PROC_STEPS` (3399). Neue Leads brauchen zusätzlich Extraktion im speech-service. |
| F4 | Map-Card nach Prototyp: eigener Ebenen-Schalter (☰ Ebenen), Vollbild, Auto-Fokus, Popups mit Aktionen | alle Kartenansichten | `mapStage` (ca. 2791–3025). Bisher sitzen Legende und Ebenen in der `AustriaMap`. |
| F5 | Lead auf Karte zeigen, Klick auf Marker öffnet Lead-Detail | Marktkarte, Leads | Lead-Popup im Prototyp |
| F6 | Zähler-Badges in der Seitenleiste (Leads, Besuchstour, Aufgaben) | Seitenleiste | `NAV` (2587) |
| F7 | Dublettenprüfung beim Erfassen | Schnellerfassung | Lead-Modal, `#dupBox` |
| F8 | Demo-Modus (geführte Abläufe A/B) | Seitenleiste | `demoEnter` (5061) |
| F9 | Dark Mode | global | nur in `sales-mockup.html` und `dealer-principal-mockup.html` |
| F10 | Glocke und Einstellungen auf Deutsch übersetzen und im Stil des Prototyps (rechtes Panel `#evpanel`) | Topbar | `notifPanelHTML` (3903) |
| F11 | Code-Splitting: Bundle ist größer als 2 MB (Mapbox), Ansichten per `lazy()` laden | global | – |
