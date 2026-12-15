# TerraMax – Datenpaket V18

## 1. Überblick

Das Datenpaket enthält die H3-Grunddaten sowie
16 zusätzliche Datentabellen für die regionale
Marktanalyse Österreichs.

Enthalten sind Agrar-, Gelände-, Klima-, Betriebs-,
Maschinen- und Produktdaten.

| Kennzahl | Anzahl |
|---|---:|
| H3-Zellen (Auflösung 6) | 2375 |
| Ursprüngliche Agrardatensätze | 1230 |
| Erweiterte Agrardatensätze | 71082 |
| Monatliche Klimadatensätze | 285000 |
| Synthetische Betriebe | 101322 |
| Modellierte Traktoren | 251664 |
| John-Deere-Baureihen | 14 |
| Betriebe mit Produktzuordnung | 97272 |
| Kultur-Produkt-Aggregate | 20940 |
| Regionale Produktaggregate | 8001 |

Dateigröße: ungefähr 23 MB.

## 2. Download

Das Datenpaket wird intern über Microsoft Teams
bereitgestellt:

**TerraMax → Freigegeben → Geo-Daten → v18**

Dateiname: `TerraMax-Geo-Data-v18.zip`

Das Archiv enthält:

- terramax_base.dump
- terramax_base.sha256
- terramax_enrichment.dump
- terramax_enrichment.sha256
- import_enrichment.sh
- README.md

Die Dump-Dateien und umfangreichen Rohdaten sind
bewusst von Git ausgeschlossen.

Der Downloadlink befindet sich im TerraMax-Teams-Kanal.
Bei fehlendem Zugriff bitte das Projektteam kontaktieren.

Die Nutzungs- und Weitergaberechte der Quelldaten
sind zu beachten. Eine öffentliche Weitergabe ist
nicht Bestandteil dieser Bereitstellung.

## 3. Voraussetzungen

- Aktueller, mit V18 kompatibler Repository-Stand
- Docker Desktop bzw. Docker Engine
- PostgreSQL/PostGIS 16-3.4
- Java und Maven gemäß Geo-Service-Konfiguration
- Bash-kompatible Shell
- Erfolgreiche Flyway-Migrationen V1 bis V18
- Leere Tabellen für einen vollständigen Neuimport

Die folgende Anleitung beschreibt eine lokale
Neuinstallation, nicht den Produktionsserver.

Bestehende Datenbanken dürfen nicht gelöscht oder
überschrieben werden.

## 4. Datenpaket vorbereiten

Das ZIP-Archiv aus Teams herunterladen und entpacken.

Die beiden Dump-Dateien und die beiden
SHA256-Prüfsummendateien in folgendes Verzeichnis
des lokalen Repositorys kopieren:

    geo-service/seed/

Das Importskript ist bereits im Repository enthalten.

Prüfsummen kontrollieren:

    cd geo-service/seed
    shasum -a 256 -c terramax_base.sha256
    shasum -a 256 -c terramax_enrichment.sha256

Erwartetes Ergebnis:

    terramax_base.dump: OK
    terramax_enrichment.dump: OK

Unter Linux kann alternativ sha256sum verwendet werden.

Bei einer abweichenden Prüfsumme den Import abbrechen.

## 5. Lokale PostGIS-Datenbank starten

Falls bereits ein lokaler Geo-Datenbankcontainer
existiert, diesen weiterverwenden und nicht neu erstellen.

Vorhandene Container prüfen:

    docker ps -a

Für eine neue lokale Entwicklungsumgebung:

    export GEO_DB_PASSWORD='EIGENES_LOKALES_PASSWORT'

Den Platzhalter durch ein eigenes lokales Passwort
ersetzen. Keine produktiven Zugangsdaten verwenden.

    docker run -d \
      --name terramax-geo-db-local \
      --restart unless-stopped \
      -e POSTGRES_DB=terramax_geo \
      -e POSTGRES_USER=terramax_geo \
      -e POSTGRES_PASSWORD="$GEO_DB_PASSWORD" \
      -p 127.0.0.1:5433:5432 \
      -v terramax_geo_local_data:/var/lib/postgresql/data \
      postgis/postgis:16-3.4

Datenbankverfügbarkeit kontrollieren:

    docker exec terramax-geo-db-local \
      pg_isready -U terramax_geo -d terramax_geo

Der Port 5433 muss lokal verfügbar sein.

Bei einem bestehenden Container muss dessen Name
in den folgenden Befehlen entsprechend angepasst werden.

## 6. Flyway-Migrationen ausführen

Aus dem Repository-Hauptverzeichnis:

    cd geo-service
    ./mvnw quarkus:dev

Die Umgebungsvariable GEO_DB_PASSWORD muss in
derselben Terminal-Sitzung gesetzt sein.

Der Geo-Service verwendet lokal:

- Host: localhost
- Datenbankport: 5433
- Datenbank: terramax_geo
- Benutzer: terramax_geo
- HTTP-Port: 8083

Flyway führt die Datenbankmigrationen beim Start aus.

Die Anwendung verwendet standardmäßig die
konfigurierten Keycloak Dev Services. Bei Verwendung
eines anderen Keycloak-Servers muss die Konfiguration
mit dem Frontend abgestimmt werden.

Nach erfolgreichem Start die Migrationen in einem
weiteren Terminal kontrollieren:

    docker exec terramax-geo-db-local \
      psql -U terramax_geo -d terramax_geo \
      -c "SELECT version, success FROM flyway_schema_history ORDER BY installed_rank;"

Die Migrationen V1 bis V18 müssen erfolgreich sein.

Den Geo-Service vor dem Datenimport mit Ctrl+C stoppen.

## 7. H3-Grunddaten importieren

Aus dem Repository-Hauptverzeichnis:

Zunächst kontrollieren, ob beide Grunddatentabellen
leer sind:

    docker exec terramax-geo-db-local \
      psql -U terramax_geo -d terramax_geo \
      -c "SELECT (SELECT COUNT(*) FROM h3_cells) AS h3_cells, (SELECT COUNT(*) FROM h3_crop_areas) AS h3_crop_areas;"

Bei einer neuen Datenbank müssen beide Werte 0 sein.

Sind die vollständigen, identischen Grunddaten
bereits vorhanden, diesen Import überspringen.

Bei abweichenden oder teilweise vorhandenen Daten
den Import abbrechen und die Ursache klären.

Import der Grunddaten:

    docker exec -i terramax-geo-db-local \
      pg_restore \
      --data-only \
      --no-owner \
      --no-privileges \
      --single-transaction \
      --exit-on-error \
      -U terramax_geo \
      -d terramax_geo \
      < geo-service/seed/terramax_base.dump

Anschließend erneut die Tabellenanzahlen kontrollieren.

Erwartete Ergebnisse:

| Tabelle | Anzahl |
|---|---:|
| h3_cells | 2375 |
| h3_crop_areas | 1230 |

## 8. Erweiterte Geodaten importieren

Aus dem Repository-Hauptverzeichnis:

    bash geo-service/seed/import_enrichment.sh \
      terramax-geo-db-local \
      terramax_geo \
      terramax_geo \
      geo-service/seed/terramax_enrichment.dump

Der Import setzt vollständige und identische
H3-Grunddaten sowie leere Erweiterungstabellen voraus.

Erwartete Abschlussmeldung:

    === IMPORT ERFOLGREICH ABGESCHLOSSEN ===

## 9. Datenimport kontrollieren

    docker exec terramax-geo-db-local \
      psql -U terramax_geo -d terramax_geo \
      -c "SELECT
        (SELECT COUNT(*) FROM h3_cells) AS h3_cells,
        (SELECT COUNT(*) FROM h3_crop_details) AS crop_details,
        (SELECT COUNT(*) FROM h3_climate_monthly) AS climate,
        (SELECT COUNT(*) FROM synthetic_farm_profiles) AS farms,
        (SELECT SUM(tractor_count) FROM synthetic_farm_profiles) AS tractors,
        (SELECT COUNT(*) FROM h3_product_potential) AS product_aggregates;"

Erwartete Ergebnisse:

| Kennzahl | Anzahl |
|---|---:|
| h3_cells | 2375 |
| crop_details | 71082 |
| climate | 285000 |
| farms | 101322 |
| tractors | 251664 |
| product_aggregates | 8001 |

## 10. Anwendung starten

Geo-Service erneut starten:

    cd geo-service
    ./mvnw quarkus:dev

GEO_DB_PASSWORD muss weiterhin gesetzt sein.

Anschließend die übrigen benötigten TerraMax-Services
gemäß deren Dokumentation starten.

Frontend in einem separaten Terminal aus dem
Repository-Hauptverzeichnis starten:

    cd frontend
    npm ci
    npm run dev

Frontend: http://localhost:5173

Die erforderliche Mapbox- und Authentifizierungskonfiguration
muss ebenfalls vorhanden sein.

In der Marktkarte stehen anschließend bei erfolgreicher
Einrichtung die erweiterten regionalen Analysen,
Marktpotenziale und Produktempfehlungen zur Verfügung.

## 11. Sicherheitsmechanismen

Das Enrichment-Importskript prüft:

- Existenz des Datenpakets
- Vollständige Flyway-Migrationen
- Anzahl und Prüfsumme der H3-Grunddaten
- Leere Erweiterungstabellen
- Erwartete Datensatzanzahlen
- Traktorenbestand
- Produktzuordnungen und aggregierte Betriebssummen
- Konsistente H3-Zuordnungen

Der Import erfolgt innerhalb einer Datenbanktransaktion.

Bei Validierungsfehlern wird die Transaktion
nicht abgeschlossen.

Ein erneuter Import in bereits befüllte
Erweiterungstabellen wird abgelehnt.

## 12. Validierter Wiederherstellungstest

Das V18-Enrichment-Datenpaket wurde erfolgreich
in einer separaten Testdatenbank wiederhergestellt.

Ergebnis:

- 17 geprüfte Tabellen einschließlich H3-Grunddaten
- 17 identische Tabellen
- 0 Abweichungen
- Doppelimport erfolgreich verhindert
- SHA256-Prüfung bestanden

## 13. Aktualisierung bestehender Datenbanken

Dieses Datenpaket ist für eine leere,
vollständig migrierte Erweiterungsdatenbank vorgesehen.

Bei bereits vorhandenen V17- oder V18-Erweiterungsdaten
darf der vollständige Import nicht erneut ausgeführt werden.

Eine Aktualisierung bestehender Datenbanken muss
separat abgestimmt und vorab gesichert werden.

Bestehende Docker-Volumes dürfen nicht gelöscht werden.

## 14. Reproduzierbarkeit

Die synthetischen Daten werden als validierter
Modell-Snapshot bereitgestellt.

Eine erneute Ausführung der Generierungsskripte
oder ein Download sämtlicher Rohdaten ist für
die Verwendung nicht notwendig.

## 15. Hinweise zur Dateninterpretation

Die Produktaffinitäten und synthetischen Betriebsprofile
stellen keine realen Kunden oder tatsächliche
Kaufabsichten dar.

Die regionalen Potenziale sind modellbasierte
Entscheidungsunterstützung und keine validierten
Absatzprognosen.
