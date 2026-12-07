# TerraMax - Datenpaket V18

## Inhalt

Das Datenpaket enthält 16 zusätzliche Datentabellen
für die regionale Marktanalyse Österreichs.

Enthalten sind Agrar-, Gelände-, Klima-, Betriebs-,
Maschinen- und Produktdaten.

| Kennzahl | Anzahl |
|---|---:|
| H3-Grunddaten der Zielumgebung | 2375 |
| Agrardatensätze | 71082 |
| Monatliche Klimadatensätze | 285000 |
| Synthetische Betriebe | 101322 |
| Modellierte Traktoren | 251664 |
| John-Deere-Baureihen | 14 |
| Betriebe mit Produktzuordnung | 97272 |
| Kultur-Produkt-Aggregate | 20940 |
| Regionale Produktaggregate | 8001 |

Dateigröße: ungefähr 23 MB.

## Dateien

- terramax_enrichment.dump
- terramax_enrichment.sha256
- import_enrichment.sh

Die Dump-Datei ist über Git ausgeschlossen.

Sie muss separat über einen abgestimmten
und freigegebenen Team-Speicher bereitgestellt werden.

Vor der Weitergabe sind die Nutzungs- und
Weitergaberechte der Quelldaten zu prüfen.

## Voraussetzungen

1. Erfolgreiche Flyway-Migrationen V1 bis V18.
2. Laufende PostgreSQL/PostGIS-Datenbank.
3. Vollständige und identische H3-Grunddaten.
4. Leere Erweiterungstabellen.
5. Docker-Zugriff auf den Datenbankcontainer.

Das Importskript überschreibt keine vorhandenen Daten.

## Prüfsumme kontrollieren

    cd geo-service/seed
    shasum -a 256 -c terramax_enrichment.sha256

Erwartetes Ergebnis:

    terramax_enrichment.dump: OK

## Import

Aus dem Repository-Hauptverzeichnis:

    bash geo-service/seed/import_enrichment.sh CONTAINERNAME DATENBANKNAME DATENBANKBENUTZER geo-service/seed/terramax_enrichment.dump

Die Platzhalter müssen durch die Werte der
jeweiligen lokalen Zielumgebung ersetzt werden.

## Sicherheitsmechanismen

Das Importskript prüft:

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

Ein erneuter Import in bereits befüllte Tabellen
wird abgelehnt.

## Validierter Wiederherstellungstest

Das V18-Datenpaket wurde erfolgreich in einer
separaten Testdatenbank wiederhergestellt.

Ergebnis:

- 17 geprüfte Tabellen einschließlich H3-Grunddaten
- 17 identische Tabellen
- 0 Abweichungen
- Doppelimport erfolgreich verhindert
- SHA256-Prüfung bestanden

## Aktualisierung einer bestehenden V17-Datenbank

Dieses Datenpaket ist für eine leere,
vollständig migrierte Erweiterungsdatenbank vorgesehen.

Bei bereits vorhandenen V17-Erweiterungsdaten darf
der vollständige Import nicht erneut ausgeführt werden.

Eine Aktualisierung bestehender Datenbanken muss
separat abgestimmt und vorab gesichert werden.

## Reproduzierbarkeit

Die synthetischen Daten werden als validierter
Modell-Snapshot bereitgestellt.

Eine erneute Ausführung der Generierungsskripte
ist für die Verwendung nicht notwendig.

## Hinweis

Die Produktaffinitäten und synthetischen Betriebsprofile
stellen keine realen Kunden oder tatsächliche
Kaufabsichten dar.
