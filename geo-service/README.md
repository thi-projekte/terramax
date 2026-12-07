# TerraMax Geo-Service

Quarkus-Microservice zur regionalen Marktanalyse
landwirtschaftlicher Vertriebsgebiete in Österreich.

## Funktionen

- H3-basierte regionale Geodaten
- Agrar- und Kulturflächenanalyse
- Betriebsstruktur und Maschinenstruktur
- Klima-, Gelände- und Bewässerungsdaten
- Allgemeines und kulturbezogenes Marktpotenzial
- Synthetische John-Deere-Produktaffinitäten
- Baureihenspezifisches regionales Produktpotenzial
- Regionale Geschäftshypothesen und Vertriebsanalyse

## Technologie

- Java 25
- Quarkus
- PostgreSQL / PostGIS
- Flyway
- Keycloak / OpenID Connect
- H3-Raster, Auflösung 6
- NVIDIA Data Designer und Python

## Lokaler Entwicklungsbetrieb

Voraussetzungen:

- JDK 25
- Docker
- Konfigurierte Geo-Datenbank
- Gültige OIDC-Konfiguration

Im Verzeichnis geo-service starten:

    ./mvnw quarkus:dev

Der Geo-Service wird in der aktuellen lokalen
Projektkonfiguration über Port 8083 angesprochen.

Health-Check:

    curl http://localhost:8083/q/health

Datenbank- und OIDC-Zugangsdaten werden entsprechend
der Projektkonfiguration bereitgestellt.

Keine Passwörter oder Zugriffstokens in Git übernehmen.

## Geo-API

| Endpunkt | Beschreibung |
|---|---|
| GET /api/geo/h3 | Bestehende H3-Geodaten |
| GET /api/geo/h3/enriched | Erweiterte regionale Kennzahlen |
| GET /api/geo/h3/{h3Index}/details | Regionales Marktprofil |
| GET /api/geo/h3/crops | Verfügbare Kulturarten |
| GET /api/geo/h3/crop-areas?crop=... | Kulturflächen |
| GET /api/geo/products | Produktkatalog |
| GET /api/geo/products/potential?series=5ML | Produktpotenzial |
| GET /api/geo/h3/{h3Index}/products | Regionale Produktzuordnungen |
| GET /api/geo/h3/{h3Index}/products?crop=orchard | Kulturbezogene Produktzuordnungen |

Die erweiterten Geo- und Produktendpunkte sind
für folgende Fachrollen freigegeben:

- sales_professional
- dealer_principal

Ohne gültiges Bearer-Token erfolgt HTTP 401.
Bei fehlender erforderlicher Rolle erfolgt HTTP 403.

## Datenbankmigrationen

Flyway verwaltet die Datenbankstruktur.

Aktueller Entwicklungsstand: V18.

Die Erweiterungsdaten werden separat über ein
validiertes Datenpaket bereitgestellt.

Siehe [Datenimport](seed/README.md).

## Automatisierte Tests

Docker muss während der Tests verfügbar sein.

    ./mvnw -B verify -Dquarkus.test.profile=test -Dquarkus.datasource.devservices.enabled=true

Lokale Entwicklungs-Datenbanküberschreibungen müssen
vor isolierten Tests entfernt beziehungsweise deaktiviert werden.

Tests dürfen nicht gegen die produktive oder
gemeinsam genutzte Projektdatenbank ausgeführt werden.

## Architektur und Bewertungsmodelle

Die vollständige technische Dokumentation befindet sich unter:

[TerraMax - Regionale Marktanalyse und Geodatenanreicherung](../docs/architecture/terramax-geo-enrichment.md)

## Modellgrenzen

Synthetische Betriebs- und Produktdaten sind
keine tatsächlichen Kundendaten.

Die Bewertungsmodelle liefern relative Indikatoren
für die regionale Marktanalyse und keine Absatzprognosen.

Die Produktbaureihen sind projektinterne Kandidaten.
Ihre aktuelle regionale Verfügbarkeit und technische
Eignung müssen separat geprüft werden.

## Zusammenarbeit

Entwicklung auf Feature-Branches.
Übernahme nach main über Pull Request und Review.

Bezug: Ticket #17 und Ticket #129.


## Release und Versionierung

Der Geo-Service verwendet das Git-Tag-Schema geo-x.y.z
entsprechend der Versionierung der anderen TerraMax-Services.

Beispiel: geo-0.1.0

Ein entsprechender Git-Tag startet den GitHub-Actions-Workflow
und erzeugt versionierte Docker-Images in der GHCR.

Image:

    ghcr.io/thi-projekte/terramax-geo-service

Beispielhafte Image-Tags:

- 0.1.0: konkrete Release-Version
- 0.1: aktuelle Patch-Version innerhalb der Minor-Version
- latest: aktuelles veröffentlichtes Release
- main: aktueller Stand des Hauptbranches
- sha-<commit>: commitbezogene Version

Ein Release-Tag wird erst nach erfolgreichem Review
und abgestimmter Übernahme nach main erstellt.

Die Bereitstellung des Docker-Images enthält nicht
automatisch das separate Geo-Datenpaket.

Datenbankmigration und Datenimport müssen entsprechend
der Importanleitung durchgeführt werden.
