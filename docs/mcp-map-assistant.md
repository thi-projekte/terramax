# TerraMax MCP-Server und KI-Marktassistent

Implementierung zu GitHub Issue #189.

## Ziel

Sales Professionals und Dealer Principals können regionale
Marktpotenziale mit natürlichsprachlichen Anfragen untersuchen
und passende Kartenansichten erstellen.

## Architektur

- React-/TypeScript-Frontend mit integriertem Chatfenster
- Quarkus-Backend mit LangChain4j und OpenAI
- MCP-Server mit HTTP-Transport
- Keycloak-Authentifizierung und rollenbasierter Zugriff
- Geo-Service als Quelle regionaler Analysedaten
- Wiederverwendung bestehender Kartenansichten

Der integrierte Chat nutzt dieselbe fachliche Logik wie
die MCP-Tools. Externe MCP-Clients können die Tools
unabhängig vom Frontend aufrufen.

## MCP-Tools

| Tool | Funktion |
| --- | --- |
| list_layers | Verfügbare Kartenebenen auflisten |
| list_filters | Kennzahlen, Kulturen und Baureihen auflisten |
| build_map_view | Kartenkonfiguration und Deep Link erzeugen |
| top_regions | H3-Zellen nach Produktpotenzial oder Betriebsanzahl sortieren |
| region_profile | Regionales H3-Marktprofil abrufen |
| save_view | Persönliche Kartenansicht speichern |
| list_views | Zugängliche Kartenansichten auflisten |

## Endpunkte

Lokale Entwicklungsumgebung:

- MCP: http://localhost:8088/mcp
- Marktassistent: POST /map-assistant
- Frontend: http://localhost:5173
- Geo-Service: http://localhost:8083

## Konfiguration

| Variable | Bedeutung |
| --- | --- |
| OPENAI_API_KEY | Serverseitiger OpenAI-Zugang |
| TERRAMAX_FRONTEND_URL | Basis-URL für Kartenlinks |
| TERRAMAX_GEO_URL | Basis-URL des Geo-Service |

Der API-Key wird lokal in terramax-service/.env hinterlegt.
Auf dem Server wird er über die Deployment-Umgebung gesetzt.

API-Keys dürfen niemals ins Repository oder Frontend gelangen.

Das Testprofil verwendet Platzhalterwerte für die
OpenAI-Modellkonfigurationen.

## Midsize-Traktoren

Die Produktgruppe Midsize umfasst die Baureihen:

- 5E
- 5G
- 5M
- 5ML
- 6M
- 6R

Für Wein- und Obstbau wird bevorzugt die 5G verwendet.
Für andere Kulturkategorien wird bevorzugt die 6M verwendet.

Die Auswahl berücksichtigt verfügbare Produktdaten.
Explizit angegebene Baureihen haben Vorrang.

Midsize stellt keinen aggregierten Produkt-Score dar.

## Beispielanfragen

- Welche Regionen bieten das größte Verkaufspotenzial
  für Midsize-Traktoren im Weinbau?
- Warum sind diese Regionen so hoch bewertet?
- Zeige mir diese Regionen auf der Karte.
- Und wie sieht das für Mais aus?
- Erstelle eine Karte für John Deere 6R im Kartoffelanbau.
- Zeige Midsize-Potenziale im Getreideanbau mit Wettbewerbern.

## Datenherkunft und Einschränkungen

Agrardaten: INVEKOS Österreich 2024.

Produktpotenziale, Betriebszuordnungen und Affinitätswerte:
synthetische Modelle aus NVIDIA Data Designer und Python.

Die Ergebnisse sind keine tatsächlichen Kaufabsichten
oder bestätigten Verkaufsprognosen.

Kulturfilter beschränken die ausgewählten H3-Zellen.
Sie verändern nicht den zugrunde liegenden Produkt-Score.

Produkt-Scores sind innerhalb derselben Baureihe vergleichbar.
Die Kartenansicht zeigt alle passenden Regionen und nicht
ausschließlich die Zellen einer Top-10-Rangliste.

Bei einem Fehler während der KI-Verarbeitung steht für
unterstützte Anfragen ein regelbasierter Fallback bereit.

## Sicherheit

- Authentifizierter Zugriff über Keycloak
- Zugriff für Sales Professional und Dealer Principal
- Bestehende Berechtigungen für gespeicherte Kartenansichten
- Keine gemeinsame serverseitige LLM-Gesprächshistorie
- Validierung von Kartenparametern
- Fehlerdiagnose ohne Ausgabe des API-Keys

## Qualitätssicherung

Lokal erfolgreich geprüft:

- 532 Backend-Tests
- 231 Frontend-Tests
- TypeScript-Kompilierung
- Vite-Produktionsbuild
- Authentifizierte MCP-Aufrufe über Claude Code
- OpenAI-Live-Anfragen im integrierten Chat
- Sales Professional und Dealer Principal
- Kartensteuerung und kontextbezogene Folgefragen
- Kombinierte Kultur- und Produktfilter
- Persönliche Kartenansichten

## Outlook: Empfängereingabe und Autorisierung

- Die manuelle Eingabe der Empfängeradresse ist bewusst vorgesehen,
  damit Sales Professionals auch alternative Ansprechpartner und
  E-Mail-Adressen verwenden können.
- Die Empfängeradresse wird nicht mit hinterlegten Kundenkontakten
  abgeglichen. Der Sales Professional muss die Adresse vor dem
  bestätigten Versand selbst prüfen.
- Die Händler-Kunden-Zuordnung wird serverseitig geprüft.
- Der Versandvorgang wird dem ausgewählten Kunden zugeordnet.
- Der Microsoft-Graph-Status 202 bestätigt die Annahme der
  Versandanforderung, nicht die tatsächliche Zustellung.
- Der OAuth-Autorisierungscode wird vorübergehend serverseitig
  gespeichert und nicht mehr als URL-Parameter weitergegeben.
- PKCE, State-Prüfung, Browser-Cookie und die einmalige Verarbeitung
  der Anmeldung bleiben erhalten.
- Die Outlook-Anbindung ist weiterhin als lokaler Prototyp
  konfiguriert. Für ein produktives Deployment ist eine separate
  OAuth-Konfiguration erforderlich.
