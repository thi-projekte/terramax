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
