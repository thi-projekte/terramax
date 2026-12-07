# TerraMax – Regionale Marktanalyse und Geodatenanreicherung

## 1. Zielsetzung

Die bisherige Marktanalyse auf Basis von Weizen- und
Sojaanbauflächen wurde zu einer umfassenden regionalen
Agrar- und Marktanalyse erweitert.

Ziel ist die Identifikation attraktiver Vertriebsregionen
und potenzieller Marktlücken für John Deere.

Die bestehende TerraMax-Servicearchitektur bleibt erhalten.

## 2. Erweiterung gegenüber dem bisherigen Stand

| Bisher | Erweiterung |
|---|---|
| Weizen und Soja | 221 Kulturarten |
| Kombinierte Anbaufläche | 20 Kulturkategorien |
| Flächenbasierte Bewertung | Mehrdimensionales Marktpotenzial |
| Keine regionale Betriebsstruktur | Geschätzte Betriebskennzahlen |
| Keine Maschinenstruktur | Synthetische Maschinenprofile |
| Keine Klimaanalyse | Klimadaten 2015–2024 |
| Keine Geländeanalyse | Höhenlage und Hangneigung |
| Allgemeine Empfehlungen | Dynamische kulturspezifische Empfehlungen |
| Einfaches H3-Popup | Regionales Marktprofil |
| Statische Bewertung | Dokumentiertes Bewertungsmodell |

## 3. Datenbestand

| Kennzahl | Umfang |
|---|---:|
| H3-Auflösung | 6 |
| H3-Zellen | 2.375 |
| Zellen mit Agrardaten | 2.313 |
| Kulturarten | 221 |
| Kulturkategorien | 20 |
| Erfasste Agrarfläche | ca. 2,99 Mio. ha |
| Kulturflächen-Datensätze | 71.082 |
| Klimadatensätze | 285.000 |
| Harmonisiertes Gemeinderaster | 2.092 Gemeinden |
| Synthetische Betriebsprofile | 101.322 |
| Modellierter Traktorenbestand | 251.664 |
| H3-Zellen mit Maschinenprofilen | 2.298 |

Die Zahlen beziehen sich auf den aktuell lokal validierten
Datenbestand.

## 4. Datenquellen

### INVEKOS Österreich 2024

Landwirtschaftliche Flächen und Kulturarten.

Verarbeitung:
- Geometrische Aufbereitung in QGIS.
- Verschneidung mit H3-Zellen.
- Aggregation der Kulturflächen.
- Klassifikation in 20 projektspezifische Kulturkategorien.

Die Kulturkategorien sind eine eigene analytische
Klassifikation und keine amtliche Gruppierung.

### GeDaBa

Kommunale landwirtschaftliche Kennzahlen:

- Landwirtschaftliche Hauptbetriebe.
- Landwirtschaftliche Betriebe.
- Bergbauernbetriebe.
- Rinderbetriebe.
- Großvieheinheiten.
- Bewässerbare Flächen.

Die Kennzahlen besitzen unterschiedliche Referenzjahre
(2020 beziehungsweise 2024).

### BEV

Gemeindegrenzen als räumliche Grundlage.

Gemeindestrukturen wurden harmonisiert und mit
landwirtschaftlichen Flächen sowie H3-Zellen verschnitten.

### Digitales Geländemodell

- Mittlere Höhenlage.
- Mittlere Hangneigung in Grad.

Räumliche Aggregation auf H3-Ebene.

Die genaue Produktbezeichnung, Herkunft und Lizenz des
verwendeten Geländemodells sind noch abschließend zu prüfen.

### GeoSphere Austria

SPARTACUS v3, monatliche Klimadaten 2015–2024.

- Temperatur.
- Niederschlag.
- Sonnenscheindauer.
- Kennzahlen der Vegetationsperiode.

Die Daten werden flächengewichtet aggregiert.

### Statistik Austria 2023

Statistische Referenzdaten:

- Landwirtschaftliche Betriebsgrößen.
- Traktorenbestand.
- Traktorenleistungsklassen.
- Gemeinsame Maschinennutzung.
- Externe Traktornutzung.
- Precision Farming.
- GPS, Robotik und variable Ausbringung.

### NVIDIA Data Designer und Python

Statistisch generierte Betriebsgrößen und synthetische
Maschinenprofile auf Grundlage amtlicher Referenzstatistiken.

### Händler-, Kunden- und Erreichbarkeitsdaten

Bestehende TerraMax-Datenquellen:

- OpenStreetMap.
- Unternehmenswebseiten.
- John-Deere-Beispielstandorte.
- CRM-Testkunden.
- Hinterlegte Vertriebsgebiete.
- Mapbox Isochrone API.

Test- und Beispieldaten sind entsprechend zu berücksichtigen.

## 5. Technische Architektur

Datenfluss:

    Amtliche Datenquellen
            |
            v
    QGIS / Python-Datenaufbereitung
            |
            v
    H3-Aggregation und regionale Integration
            |
            v
    Statistische synthetische Datengenerierung
            |
            v
    PostgreSQL / PostGIS
            |
            v
    Quarkus Geo-Service
            |
            v
    React / TypeScript / Mapbox

Die bestehende Authentifizierung über Keycloak
und die vorhandenen Rollen bleiben erhalten.

Die Datenaufbereitung erfolgt außerhalb des laufenden
Geo-Service. Der Service benötigt zur Laufzeit keine
Python- oder NVIDIA-Umgebung.

## 6. Regionale Datenintegration

Alle regionalen Informationen werden auf einem
gemeinsamen H3-Raster zusammengeführt.

Kommunale Betriebskennzahlen werden anteilig anhand
der erfassten landwirtschaftlichen Flächen verteilt.

Dadurch entstehen geschätzte regionale Betriebszahlen,
die auch Nachkommastellen enthalten können.

Nicht zuordenbare Gemeinden und fehlende Quelldaten
werden nicht automatisch als Nullwerte interpretiert.

Die geschätzten Betriebszahlen sind keine tatsächlich
erhobenen Betriebsstandorte.

## 7. Synthetische Datengenerierung

Die synthetische Modellierung umfasst:

1. Bestimmung regionaler Betriebsanzahlen.
2. Generierung statistischer Betriebsgrößen.
3. Regionale Kalibrierung der Betriebsgrößen.
4. Modellierung der Traktorenbestände.
5. Modellierung von Leistungsklassen und Technologien.
6. Aggregation der synthetischen Profile auf H3-Ebene.

NVIDIA Data Designer wird für die statistische
Stichprobengenerierung der Betriebsgrößen eingesetzt.

Die weitere Modellierung und regionale Kalibrierung
erfolgt mit Python.

Die nationalen Modellkennzahlen wurden mit den
amtlichen Referenzverteilungen verglichen.

Die Übereinstimmung aggregierter Kennzahlen ist keine
unabhängige Validierung individueller Betriebe.

Alle synthetischen Profile sind künstliche Datensätze.
Sie stellen keine realen Kunden, Maschinenbestände
oder Kaufabsichten dar.

## 8. Allgemeines Marktpotenzial

Bewertungsdimensionen:

| Dimension | Gewicht |
|---|---:|
| Gesamte erfasste Agrarfläche | 40 % |
| Geschätzte Hauptbetriebe | 35 % |
| Synthetischer Traktorenbestand | 25 % |

Normalisierung:

    N(x) = x / (x + 0,4 * P95)

P95 bezeichnet das 95. Perzentil der positiven
vorhandenen Werte der jeweiligen Kennzahl.

Allgemeiner Potenzialindex:

    S = 100 * (0,40 * A + 0,35 * B + 0,25 * M)

A, B und M sind die normalisierten Kennzahlen.

Fehlende Maschinendaten führen zu einer Neugewichtung
der verbleibenden Dimensionen.

Fehlende Agrar- oder notwendige Betriebsdaten verhindern
die allgemeine Bewertung.

Die Gewichtungen sind heuristische Modellannahmen.

## 9. Kulturbezogenes Marktpotenzial

Für die ausgewählte Kulturart oder Kulturkategorie
wird ein separater Potenzialindex berechnet.

| Dimension | Gewicht |
|---|---:|
| Absolute Kulturfläche | 70 % |
| Regionale Spezialisierung | 30 % |

Berechnung:

    K = 100 * (0,70 * N(F) + 0,30 * min(F/A, 1))

F = Anbaufläche der ausgewählten Kultur.

A = gesamte erfasste Agrarfläche der H3-Zelle.

P95 wird für jede ausgewählte Kultur separat bestimmt.

Das allgemeine Marktpotenzial bleibt unverändert.

Bei aktiver Kulturanalyse ändern sich:

- Kulturbezogener Potenzialindex.
- Top-10-Empfehlungen.
- Potenzielle Marktlücken.
- Hervorgehobene Empfehlungszellen.

Die Kartenfärbung der Kulturflächen zeigt weiterhin
die absoluten erfassten Hektarwerte.

Die Kulturindizes sind keine Absatzprognosen.
Werte unterschiedlicher Kulturen sind nicht unmittelbar
vergleichbar.

## 10. Vertriebspotenzial

Das Vertriebspotenzial berücksichtigt zusätzlich
die Luftlinienentfernung zum nächsten John-Deere-Händler.

| Entfernung | Faktor |
|---|---:|
| Bis 60 km | 1,0 |
| Über 60 bis 120 km | 0,5 |
| Über 120 km | 0,0 |
| Kein bekannter Händler | 0,0 |

    Vertriebspotenzial = Potenzialindex * Entfernungsfaktor

Bei aktiver Kulturanalyse wird der Kulturindex verwendet.

Die Haversine-Entfernung ist nicht mit der tatsächlichen
Fahrzeit gleichzusetzen.

## 11. Marktabdeckung und Empfehlungen

Die Marktabdeckung besteht aus drei binären Kriterien:

- Bekannter Kunde in der H3-Zelle.
- Hinterlegtes Vertriebsgebiet.
- Fahrzeitabdeckung beziehungsweise Entfernungsnäherung.

Die Summe liegt zwischen 0 und 3.

Top-10-Empfehlungen:

- Maximal ein Abdeckungspunkt.
- Positives gewichtetes Vertriebspotenzial.
- Absteigende Sortierung nach Vertriebspotenzial.
- Bei Gleichstand entscheidet die relevante Fläche.

Potenzielle Marktlücken:

- Mindestens 60 Punkte im aktiven Potenzialmodell.
- Kein bekannter Kunde.
- Maximal ein Abdeckungspunkt.

Die Marktlücken werden weiß dargestellt.

Die Top-10-Empfehlungen pulsieren bei aktiviertem
Marktlückenlayer schwarz.

Die Marktlücken verwenden aktuell eine
Entfernungsnäherung, während die Top-10-Berechnung
die geladenen Fahrzeitzonen berücksichtigt.

## 12. Geo-Service API

Bestehender Endpunkt:

    GET /api/geo/h3

Neue Endpunkte:

    GET /api/geo/h3/enriched

    GET /api/geo/h3/{h3Index}/details

    GET /api/geo/h3/crops

    GET /api/geo/h3/crop-areas?crop=...

Die Endpunkte stellen regionale Kennzahlen,
Kulturflächen und detaillierte Marktprofile bereit.

Zugriff erfolgt über die bestehenden Rollen
Sales Professional und Dealer Principal.

## 13. Datenbankmigrationen

Flyway erstellt beziehungsweise erweitert das Schema.

Die bestehenden Migrationen V1 und V2 bleiben erhalten.

Neue Migrationen V3 bis V17:

| Version | Funktion |
|---|---|
| V3 | Erweiterung Kulturtyp |
| V4 | Detaillierte Kulturflächen |
| V5 | Geländedaten |
| V6 | Korrektur Geländepixelanzahlen |
| V7 | Monatliche Klimadaten |
| V8 | Klimastatistik-Views |
| V9 | Kommunale Betriebsstatistiken |
| V10 | Gemeinde-H3-Gewichtungen |
| V11 | Regionale Betriebsschätzungen |
| V12 | Kulturklassifikation |
| V13 | Regionale Kulturkategorien |
| V14 | Statistische Referenzen und Modellparameter |
| V15 | Integrierte H3-Master-View |
| V16 | Synthetische Betriebsprofile |
| V17 | Regionale Maschinenkennzahlen |

## 14. Datenbereitstellung

Das komprimierte Datenpaket befindet sich lokal unter:

    geo-service/seed/terramax_enrichment.dump

Format: PostgreSQL Custom Dump.

Größe: ca. 21 MB.

Das Paket enthält ausschließlich Daten für die zwölf
neuen physischen Datentabellen.

Das ursprüngliche H3-Raster und die bisherigen
Weizen-/Sojadaten sind nicht Bestandteil des Pakets.

Der Dump wird bewusst nicht in Git eingecheckt.

Vor der Weitergabe müssen die Nutzungs- und
Weitergaberechte aller enthaltenen Quellen geprüft werden.

## 15. Import auf einer Zielumgebung

Voraussetzungen:

- PostgreSQL 16 mit PostGIS.
- Erfolgreiche Flyway-Migrationen bis V17.
- Vorhandenes, übereinstimmendes H3-Grundraster.
- Leere neue Datentabellen.
- Freigegebenes Datenpaket.
- Abgestimmte Bereitstellung mit dem Projektteam.

Importsyntax:

    ./geo-service/seed/import_enrichment.sh \
        CONTAINER DATENBANK BENUTZER PFAD_ZUM_DUMP

Das Skript prüft vorhandene Datensätze, verwendet
eine Transaktion und validiert die importierten Mengen.

Bestehende Daten werden nicht automatisch gelöscht.

Fehler führen zum Rollback.

Vor der Serverintegration ist zusätzlich die exakte
Übereinstimmung der H3-IDs zu überprüfen.

Das Skript wurde lokal erfolgreich getestet.
Eine Ausführung auf dem Projektserver steht noch aus.

## 16. Datenaufbereitung und Reproduzierbarkeit

Die Aufbereitungsskripte befinden sich unter:

    geo-service/scripts/

Die synthetische Datengenerierung befindet sich unter:

    geo-service/synthetic/

Diese Skripte dokumentieren den verwendeten lokalen
Entwicklungs- und Datenverarbeitungsprozess.

Ein Teil der Skripte benötigt die ursprünglichen
Eingabedaten, lokale Python-Umgebungen und Pfade.

Für NVIDIA Data Designer wurde Python 3.12 mit
data-designer 1.1.0 verwendet.

Die vollständige Regenerierung aus den Rohdaten
erfordert die entsprechenden freigegebenen Quelldateien.

## 17. Frontend

Wichtige neue Module:

| Datei | Aufgabe |
|---|---|
| regionalPotential.ts | Allgemeines Bewertungsmodell |
| cropPotential.ts | Kulturbezogenes Bewertungsmodell |
| contextualPotential.ts | Kontextabhängige Empfehlungen |
| cropAnalysisState.ts | Aktive Kulturanalyse |
| cropPotentialPopup.ts | Anzeige des Kulturpotenzials |
| enrichedGeoLayer.ts | Zugriff auf die neue Geo-API |
| RegionalAnalysis.tsx | Thematische Kartenlayer |
| regionalPopup.ts | Detailliertes regionales Marktprofil |
| Bewertungsmodell.tsx | Fachliche Modelldokumentation |

Die bestehenden Karten-, Händler-, Kunden- und
Vertriebsgebietsfunktionen wurden integriert.

## 18. Validierung

Lokal erfolgreich durchgeführt:

- Flyway: 17 Migrationen in neuer PostGIS-Testdatenbank.
- Backend: 20 Tests ohne Fehler.
- Neue Geo-API: 7 automatisierte API-Tests.
- Frontend: Lint ohne Warnungen und Fehler.
- Frontend: TypeScript- und Produktions-Build.
- Wiederherstellung des Datenpakets.
- Prüfsummenvergleich aller 14 relevanten Datentabellen.
- Schutz vor Überschreiben bestehender Daten.
- Rollback bei einem fehlerhaften Datenimport.
- Visuelle Prüfung der regionalen Marktanalyse.
- Visuelle Prüfung der dynamischen Kulturanalyse.

Die API-Tests prüfen insbesondere Erreichbarkeit,
Rollenberechtigungen und Fehlerbehandlung.

Eine empirische Validierung anhand realer
Verkaufszahlen liegt noch nicht vor.

Separate Failsafe-Integrationstests sind entsprechend
der bestehenden Projektkonfiguration deaktiviert.

## 19. Einschränkungen und offene Punkte

- Heuristische, nicht empirisch kalibrierte Gewichtungen.
- Räumlich geschätzte Betriebszahlen.
- Synthetische statt real erhobene Maschinenbestände.
- Keine kulturspezifischen Maschinenbestände.
- Teilweise Testkunden und Beispielstandorte.
- Unterschiedliche Referenzjahre der Datenquellen.
- Räumliche Abdeckungslücken einzelner Quelldaten.
- Abschließende Prüfung der Datenlizenzen.
- Prüfung des H3-Grundrasters auf dem Projektserver.
- Abgestimmte Migration und Datenbereitstellung.
- Bekannte Vite-Warnung zur JavaScript-Bundle-Größe.

Das Modell ist ein strategisches Analysewerkzeug
und keine validierte Absatz- oder Umsatzprognose.


## 20. John-Deere-Produktmodell

Die Produkterweiterung ergänzt die regionale Marktanalyse
um synthetische, baureihenspezifische Produktaffinitäten.

Der projektinterne Produktkatalog umfasst 14 Baureihen:

5E, 5EN, 5G, 5ML, 5M, 6M, 6R, 7R,
8R, 8RT, 8RX, 9R, 9RT und 9RX.

Die Zuordnungen erfolgen auf Baureihenebene.
Konkrete technische Eignung und regionale Verfügbarkeit
müssen separat anhand aktueller Herstellerinformationen
geprüft werden.

### 20.1 Synthetische Betriebsspezialisierung

Ausgangspunkt sind die bereits vorhandenen
101.322 synthetischen Betriebsprofile.

NVIDIA Data Designer erzeugt Zufallsstichproben.
Python verwendet diese zur Zuordnung einer Kulturkategorie
anhand der regionalen Kulturflächenanteile.

Die modellierte Spezialisierung ist keine tatsächliche
Klassifizierung landwirtschaftlicher Betriebe.
Flächenanteile entsprechen nicht automatisch Betriebsanteilen.

### 20.2 Kultur-Produkt-Regeln

Die Regeln befinden sich unter:

- geo-service/product-recommendation/john_deere_catalog.csv
- geo-service/product-recommendation/crop_product_rules.csv
- geo-service/product-recommendation/product_segment_rules.csv

Die Regeln berücksichtigen:

- Synthetische Kulturkategorie
- Modellierte Mindestbetriebsgröße
- Bevorzugte Betriebsgröße
- Modellierte Traktorenleistungsklassen

Die Regeln sind heuristische Projektannahmen
und keine verbindlichen Herstellervorgaben.

### 20.3 Produktaffinität

Die Produktaffinität eines zulässigen Kandidaten
wird anhand folgender Gewichtung berechnet:

    A = 100 * (0.50*C + 0.30*G + 0.20*L)

- C: Kulturbezogene Affinität zwischen 0 und 1
- G: Betriebsgrößenfit zwischen 0 und 1
- L: Anteil passender modellierter Leistungsklassen

Bei Betrieben ohne Traktoren wird die Leistungskomponente
weggelassen und die verbleibende Gewichtung renormalisiert.

Die primäre Baureihe wird mittels gewichteter
Zufallsstichprobe ausgewählt. Die Auswahlwahrscheinlichkeit
ist proportional zur dritten Potenz der Affinität.

Der beste verbleibende Kandidat bildet gegebenenfalls
die alternative Baureihe.

Ohne zulässigen Kandidaten erfolgt keine Produktzuordnung.

### 20.4 Ergebnis des Produktmodells

| Kennzahl | Anzahl |
|---|---:|
| Synthetische Betriebsprofile | 101322 |
| Modellierter Traktorenbestand | 251664 |
| Betriebe mit Produktzuordnung | 97272 |
| Betriebe ohne Produktzuordnung | 4050 |
| Empfehlungsabdeckung | 96,0 % |
| Produktbaureihen | 14 |
| H3-Zellen mit Produktaffinitäten | 2298 |
| Kultur-Produkt-Aggregate | 20940 |
| Regionale Produktaggregate | 8001 |

Modellversion: product_affinity_v1.

Die Empfehlungsabdeckung beschreibt den Anteil
synthetischer Profile mit zulässiger Produktzuordnung.
Sie ist kein Nachweis der Modellgenauigkeit.

### 20.5 Regionaler Produktpotenzialindex

Die primären Produktzuordnungen werden auf H3-Ebene
aggregiert.

    N(B) = B / (B + 0.4*P95)

    P = 100 * (0.70*N(B) + 0.30*A/100)

- B: Anzahl primär zugeordneter synthetischer Betriebe
- A: Durchschnittliche Produktaffinität zwischen 0 und 100
- P95: 95. Perzentil der positiven regionalen Betriebsanzahlen
  der ausgewählten Baureihe

Die Normalisierung erfolgt separat je Baureihe.
Werte unterschiedlicher Baureihen sind deshalb nicht
direkt vergleichbar.

Alternative Zuordnungen werden nicht zusätzlich gezählt.

Regionen ohne Zuordnung erhalten bei vorhandenen
Produktmodelldaten null Punkte. Regionen ohne
Modelldaten bleiben unbekannt.

Ein hoher Produktindex kann bei seltenen Baureihen
bereits durch wenige Betriebe entstehen.
Die absolute Betriebsanzahl wird deshalb zusätzlich angezeigt.

Das Produktmodell verändert derzeit nicht die allgemeinen
Top-10-Vertriebsempfehlungen oder White Spots.

## 21. Geschäftshypothesen und Vertriebsanalyse

Alle 33 auswählbaren Kennzahlen besitzen eine
Geschäftshypothese, eine mögliche Vertriebsmaßnahme
und eine Beschreibung der Einschränkungen.

Für alle 20 Kulturkategorien existieren spezifische
Geschäftshypothesen. Einzelne Kulturarten und
Produktbaureihen werden dynamisch berücksichtigt.

Die Umsetzung erfolgt in:

- frontend/src/businessHypotheses.ts
- frontend/src/BusinessHypothesisPanel.tsx
- frontend/src/businessAnalysisState.ts
- frontend/src/regionalBusinessAssessment.ts
- frontend/src/businessHypothesisPopup.ts

### 21.1 Allgemeine Geschäftshypothesen

Die allgemeine Geschäftshypothese beschreibt den
möglichen wirtschaftlichen Zusammenhang eines Datenlayers.

Beispiele:

- Obstbau: Zielgebiete für Spezialtraktoren untersuchen.
- Hangneigung: Fahrzeugkonfiguration und Geländeeignung prüfen.
- Betriebsanzahl: Außendienstaktivitäten regional priorisieren.
- GPS-Nutzung: Digitale Agrarlösungen untersuchen.
- Niederschlag: Bewirtschaftungsbedingungen berücksichtigen.

### 21.2 Individuelle regionale Vertriebsanalyse

Die regionale Geschäftsanalyse im Kartenpopup ergänzt
die allgemeine Geschäftshypothese um die konkreten
Kennzahlen der ausgewählten H3-Zelle.

Je nach aktivem Datenlayer werden berücksichtigt:

- Marktpotenzial und verfügbare Marktabdeckungsinformationen
- Händlerentfernung und bekannte Kunden
- Kulturpotenzial, Anbaufläche und Flächenanteil
- Produktaffinität und synthetische Betriebsanzahl
- Einordnung weiterer Kennzahlen anhand der Kartenlegende

Bei der Produktanalyse werden unter anderem die
heuristischen Schwellen von 5 und 15 Betrieben
sowie 80 Affinitätspunkten verwendet.

Fehlende Daten und fehlende Produktzuordnungen
werden gesondert behandelt.

Die Geschäftshypothesen sind keine empirisch
bestätigten Kausalzusammenhänge. Sie dienen als
Unterstützung für weitere Vertriebsanalysen.

Bodentypen und tatsächliche Dürreindizes sind
nicht Bestandteil des aktuellen Datenmodells.

## 22. Datenbankerweiterung V18

Flyway-Migration:

    V18__create_product_potential.sql

| Tabelle | Datensätze |
|---|---:|
| john_deere_products | 14 |
| synthetic_product_affinities | 101322 |
| h3_crop_product_affinities | 20940 |
| h3_product_potential | 8001 |

Die Tabellen referenzieren bestehende H3-Zellen,
synthetische Betriebsprofile und den Produktkatalog.

Die bestehenden Agrar-, Klima-, Gelände- und
Maschinentabellen bleiben unverändert.

## 23. Produkt-API

Implementierung:

    ProductGeoResource.java

| Endpunkt | Funktion |
|---|---|
| GET /api/geo/products | Produktkatalog |
| GET /api/geo/products/potential?series=5ML | Regionales Produktpotenzial |
| GET /api/geo/h3/{h3Index}/products | Regionale Produktaffinitäten |
| GET /api/geo/h3/{h3Index}/products?crop=orchard | Kulturbezogene Produktaffinitäten |

Die Endpunkte verwenden vorbereitete SQL-Anweisungen
und die bestehende Keycloak-Rollenprüfung.

Zulässige Fachrollen:

- sales_professional
- dealer_principal

## 24. Frontend-Erweiterung

Die regionale Marktanalyse enthält einen zusätzlichen
Themenbereich für John-Deere-Produktpotenziale.

Funktionen:

- Auswahl von 14 Baureihen
- Darstellung des Produktpotenzialindex
- Darstellung synthetisch zugeordneter Betriebsanzahlen
- Produktempfehlungen im Kartenpopup
- Regionale und kulturbezogene Produktaffinitäten
- Sortierung nach Affinität oder Zielgruppengröße
- Dynamische Geschäftshypothesen
- Individuelle regionale Vertriebsmaßnahmen
- Automatische Popup-Ausrichtung und Scrollsteuerung
- Erweiterte Bewertungsmodell-Seite

Die automatische Übernahme der Kultur in die
Produktempfehlungen unterstützt Kulturkategorien.
Einzelne Kulturarten werden nicht automatisch einer
Produktkategorie zugeordnet.

## 25. Aktuelles Datenpaket V18

Dieser Abschnitt ersetzt hinsichtlich Datenbereitstellung
und Import die früheren Angaben zur Version V17.

Das Standarddatenpaket befindet sich unter:

    geo-service/seed/terramax_enrichment.dump

Es umfasst 16 zusätzliche Datentabellen
und benötigt komprimiert rund 23 MB.

Voraussetzungen:

- PostgreSQL/PostGIS
- Erfolgreiche Flyway-Migrationen V1 bis V18
- Vollständige H3-Grunddaten
- Leere Erweiterungstabellen

Die ausführliche Importanleitung befindet sich unter:

    geo-service/seed/README.md

Die Dump-Datei wird nicht im Git-Repository gespeichert.

## 26. Validierung der Produkterweiterung

Bereits erfolgreich durchgeführt:

- Prüfung der synthetischen Kultur-Produkt-Zuordnungen
- Prüfung der Mindestbetriebsgrößen
- Prüfung der regionalen Aggregationen
- Flyway V18 auf lokaler Entwicklungsdatenbank
- Transaktionaler Produktdatenimport
- Frontend-Lint und Produktionsbuild
- Visuelle Prüfung ausgewählter Produkt- und Kulturanalysen
- Visuelle Prüfung unterschiedlicher Marktpotenzialentscheidungen
- Vollständiger Wiederherstellungstest des V18-Datenpakets
- Inhaltsvergleich von 17 Datenbanktabellen mittels Prüfsummen
- Keine Abweichungen zwischen Haupt- und Testdatenbank
- Erfolgreiche Abweisung eines erneuten Datenimports
- SHA256-Prüfung des Standarddatenpakets

Der Wiederherstellungstest verwendet eine separate
Testdatenbank mit kopierter Datenbankstruktur.

Noch ausstehend:

- Automatisierte Tests der neuen Produkt-API
- Vollständiger Neuaufbau über Flyway V1 bis V18
- Abschließende UI- und Integrationstests
- Prüfung der Datenintegrität nach abgewiesenem Doppelimport
- Prüfung der Nutzungs- und Weitergaberechte der Quelldaten

## 27. Grenzen des Produktmodells

Die synthetischen Betriebsprofile und Produktzuordnungen
stellen keine real identifizierten Kunden dar.

Die Modellwerte sind keine Verkaufswahrscheinlichkeiten,
Absatzprognosen oder verbindlichen technischen Empfehlungen.

Die Produktauswahl wurde nicht anhand realer
Verkaufsdaten validiert.

NVIDIA Data Designer unterstützt die synthetische
Stichprobengenerierung. Die eigentliche Zuordnungs-
und Bewertungslogik wird regelbasiert in Python umgesetzt.

Die generierten Daten sind als fester Modell-Snapshot
im Datenpaket enthalten. Eine erneute Generierung kann
aufgrund der Zufallsstichproben abweichende Ergebnisse liefern.
