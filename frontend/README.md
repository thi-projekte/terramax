# TerraMax – Interaktive H3-Agrarmarktkarte

## Projektbeschreibung

Im Rahmen von GitHub-Ticket #17 wurde eine interaktive Agrarmarktkarte für Österreich entwickelt.

Die Anwendung visualisiert Weizen- und Sojabohnenflächen auf Basis offener Agrardaten in einem H3-Raster mit Auflösung 6.

## Funktionen

- Interaktive Karte mit Mapbox GL JS
- 3D-Globus mit automatischem Kameraflug nach Österreich (einmal je Browser-Sitzung, danach startet die Karte beim zuletzt genutzten Ausschnitt)
- H3-Raster für Österreich mit Auflösung 6
- Fünf Farbklassen zur Darstellung der Anbauflächen in Hektar
- Legende zur Erklärung der Farbklassen
- Anklickbare H3-Zellen mit Flächenwert, H3-ID und Datenquelle
- Kennzeichnung fehlender Flächenwerte als „unbekannt“

## Aufbau der Oberfläche

Die Oberfläche folgt dem Vision-Prototyp [`docs/vision/TerraMax_Interactive.html`](../docs/vision/TerraMax_Interactive.html).
Funktionen, die noch fehlen, stehen in [`docs/vision/BACKLOG-UI.md`](../docs/vision/BACKLOG-UI.md).

- **Rahmen:** `src/shell/`. Links die Seitenleiste mit den Bereichen, oben die Kopfzeile mit „+ Interessent erfassen“, Glocke und Einstellungen.
- **Rollen:** Welche Bereiche erscheinen, entscheiden die Keycloak-Rollen. `sales_professional` sieht „Vertrieb“, `dealer_principal` sieht „Marktentwicklung“. Wer beide Rollen hat, bekommt oben in der Seitenleiste einen Umschalter.
- **Navigation:** Die Ansicht steht im URL-Hash, z. B. `#/leads` oder `#/tour`. Die Liste der Ansichten steht in `src/shell/navigation.ts`.
- **Ansichten:** `src/views/`, eine Datei je Ansicht. Sie nutzen die bestehenden Komponenten `AustriaMap`, `tour/Besuchstour` und `lead/Schnellerfassung`.
- **Besuchstour:** `src/tour/`. Die Schritte gibt die Process Engine vor (BPMN „Besuchstour“). Darüber liegt eine Schritt-Navigation (#180): Stepper mit Fortschritt, Übersicht aller Besuche, erledigte Schritte zum Nachlesen und Browser-Zurück innerhalb der Tour (`useTourVerlauf.ts`). Offene Besuche lassen sich zwischen zwei Besuchen umsortieren („Später besuchen“, „Zuerst besuchen“ in der Übersicht). „Tour abbrechen“ zeigt erst den Stand der Tour; erst „Abbrechen bestätigen“ beendet sie und führt zurück zum Start. Vor „Tour abschließen“ lassen sich alle Protokolle öffnen und korrigieren (`Abschluss.tsx`, `PUT /protocols/{id}`). Eingaben eines offenen Schritts merkt sich der Tab im `sessionStorage` (`gemerkt.ts`).
- **Bausteine und Design-Tokens:** `src/ui/` (Card, Section, KpiCard, Drawer, Modal, ComingSoon) und `src/index.css`. Die Klassennamen entsprechen dem Prototyp.
- **Kartenmenü:** `src/kartenmenue/` (#185). Auf dem Desktop eine Icon-Leiste links an der Karte (Ebenen, Analyse, Empfehlungen, Fahrzeit), bis 640 px eine Tab-Leiste unter der Karte mit Bottom Sheet. Jede Ebene ist in `layerCatalog.ts` mit Beschreibung, Legende und Quelle hinterlegt. Der Zustand (`menuState.ts`, reine Funktionen) wird automatisch im `localStorage` unter `terramax.kartenmenue.v1` gemerkt und gilt für alle Kartenansichten; gespeichert werden nur Layer-Keys und Filterwerte. „Alle aus“ blendet alle Ebenen aus, das Preset „Standardansicht“ stellt den Standard wieder her. Der Kartenausschnitt (Zentrum, Zoom, Drehung, Neigung) steht getrennt unter `terramax.kartenmenue.kamera.v1` (`kamera.ts`), das Intro-Flag in `sessionStorage`; ein Fokus aus der Glocke hat Vorrang.
- **terramax-service:** `src/api/terramaxApi.ts` (`terramaxFetch` mit Keycloak-Token, Basis-URL `VITE_LOCATION_SERVICE_URL`) und der Hook `useApi`.

## Verwendete Technologien

- React und TypeScript
- Vite
- Mapbox GL JS
- H3
- QGIS zur Geodatenverarbeitung

## Installation und Start

Voraussetzung: Node.js und npm sind installiert.

**1. Repository klonen und Frontend-Ordner öffnen**

```bash
git clone https://github.com/thi-projekte/terramax.git
cd terramax/frontend
```

Hinweis: Solange der Pull Request nicht in `main` übernommen wurde, muss der Branch `feature/17-h3-market-map` ausgewählt werden.

**2. Abhängigkeiten installieren**

```bash
npm install
```

**3. Mapbox-Token konfigurieren**

Im Ordner `frontend` eine Datei namens `.env` erstellen:

```env
VITE_MAPBOX_TOKEN=DEIN_MAPBOX_ACCESS_TOKEN
```

Ein gültiger Mapbox-Access-Token wird benötigt. Die `.env`-Datei wird nicht auf GitHub hochgeladen.

**Optional: Adresse des location-service**

Die Händlerstandorte (Wettbewerber, Mehrmarken/unbekannt, John Deere) lädt die Karte vom
`location-service` über `GET /locations` mit dem Keycloak-Token des angemeldeten Nutzers.

```env
VITE_LOCATION_SERVICE_URL=http://localhost:8088
```

Ohne die Variable wird `http://localhost:8088` verwendet. Lokale Werte gehören in `.env.local`
(wird nicht eingecheckt). Ist der Service nicht erreichbar oder lehnt er den Token ab (401),
lädt die Karte trotzdem; in der Legende erscheint dann „Standorte konnten nicht geladen werden“,
die Ursache steht in der Browser-Konsole. Der `location-service` muss den Frontend-Origin in
`CORS_ORIGINS` erlauben (Standard `http://localhost:5173`).

**4. Entwicklungsserver starten**

```bash
npm run dev
```

Anschließend die im Terminal angezeigte lokale Adresse öffnen, normalerweise `http://localhost:5173/`.

**5. Tests**

```bash
npm test                # Vitest (jsdom), Unit- und Komponententests
npm run test:coverage   # mit Coverage-Bericht in coverage/ (text und lcov)
```

Für `src/kartenmenue/` gilt eine Mindest-Coverage von 80 % (Lines, Branches, Functions, Statements), sonst schlägt der Lauf fehl.
Mapbox GL wird in den Tests nicht geladen (`src/test/setup.ts`), Karten sind Fake-Objekte (`src/test/fakeMap.ts`).
SonarQube Cloud nutzt die Automatic Analysis und liest den Coverage-Bericht nicht ein; die Schwelle sichert der CI-Schritt ab.
Die Logik der Besuchstour-Navigation (Fortschritt, „einen Schritt zurück“, Reihenfolge) prüft `src/tour/fortschritt.test.ts`, die Abläufe beim Abbrechen und Umsortieren `src/tour/Besuchstour.test.tsx` gegen eine nachgebaute Engine.

## Datengrundlage und Berechnung

- **Quelle:** INVEKOS Österreich 2024
- **Kulturarten:** Winter- und Sommerweizen einschließlich Durumweizen sowie Sojabohnen
- **Geografisches Gebiet:** Österreich
- **H3-Auflösung:** 6
- **Verarbeitung:** QGIS

Die landwirtschaftlichen Polygone wurden nach Kulturarten gefiltert, geometrisch verarbeitet und mit dem H3-Raster verschnitten. Anschließend wurden die Flächen in Hektar berechnet und nach H3-Zelle aggregiert.

Die aufbereiteten Daten liegen im Verzeichnis `frontend/public/` als GeoJSON- und CSV-Dateien vor.

## Einschränkungen

Die Karte stellt derzeit ausschließlich Weizen- und Sojabohnenflächen dar, nicht die gesamte landwirtschaftliche Ackerfläche Österreichs.

Zellen ohne zugeordneten Flächenwert werden als „unbekannt“ angezeigt. Diese Darstellung darf nicht automatisch als 0 ha interpretiert werden.

Die Auswertung ist vorläufig und dient als MVP für die geografische Visualisierung landwirtschaftlicher Marktpotenziale.

## GitHub

- **Ticket:** #17
- **Pull Request:** #30
- **Branch:** `feature/17-h3-market-map`

**Optional: Adresse des terramax-service (Glocke, Besuchsplan)**

Die Hinweise der Glocke (`GET /alerts/weekly`) und Begründung und Konfidenz im Besuchsplan
(`GET /tours/{id}/recommendations`, beides #131) kommen aus dem `terramax-service`, mit dem
Keycloak-Token des angemeldeten Nutzers.

```env
VITE_TERRAMAX_URL=http://localhost:8088
```

Ohne die Variable gilt `VITE_LOCATION_SERVICE_URL` (die Standorte liegen ebenfalls im
`terramax-service`), sonst `http://localhost:8088`. Ist der Service nicht erreichbar, zeigt die
Glocke „Hinweise konnten nicht geladen werden“ mit „Erneut versuchen“, und der Besuchsplan
funktioniert wie bisher, nur ohne Begründung und Konfidenz. Der `terramax-service` muss den
Frontend-Origin in `CORS_ORIGINS` erlauben.

## Deployment

Das Image `ghcr.io/thi-projekte/terramax-frontend` wird bei jedem Push auf `main` (Tags `main`,
`sha-<commit>`) und bei jedem Git-Tag `frontend-*` gebaut (`.github/workflows/frontend.yml`). Da Vite `VITE_*` beim Build ins JS schreibt, werden die
URLs als Build-Args übergeben. Sie kommen aus den GitHub-Repository-Variablen
(Settings → Secrets and variables → Actions → Variables):

| Variable | Standard, wenn nicht gesetzt |
|---|---|
| `VITE_MAPBOX_TOKEN` | – (Pflicht) |
| `VITE_KEYCLOAK_URL` | `https://terramax-keycloak.winfprojekt.de` |
| `VITE_API_URL` | `http://localhost:8080` |
| `VITE_LOCATION_SERVICE_URL` | `https://terramax-service.winfprojekt.de` |
| `VITE_TERRAMAX_URL` | Wert von `VITE_LOCATION_SERVICE_URL` |
| `VITE_ENGINE_URL` | `https://terramax-engine.winfprojekt.de/engine-rest` |
| `VITE_NOTIFICATION_URL` | `https://terramax-notifications.winfprojekt.de` (Mitteilungen des Dealer Principal) |

Betrieb: Service `frontend` im gemeinsamen Stack `terramax` (`docker-compose.yml` im Repo-Root,
ohne `ports:`, Netzwerk `nginx-proxy-manager`); der Nginx Proxy Manager leitet die Subdomain auf
den Container `terramax-frontend-1`, Port 80.

### Neue Version veröffentlichen

Versionen folgen [SemVer](https://winfprojekt.de/docs/technik/semver). Der Git-Tag bestimmt die
Image-Version:

```sh
git checkout main && git pull
git tag frontend-0.2.0 && git push origin frontend-0.2.0   # erzeugt die Image-Tags 0.2.0, 0.2, latest, sha-<commit>
```

Danach in der Root-`docker-compose.yml` beim Service `frontend` die neue Version eintragen
(`terramax-frontend:0.2.0`), per PR mergen und in Portainer den Stack `terramax` neu deployen.
