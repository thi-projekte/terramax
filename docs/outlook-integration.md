# TerraMax – Microsoft Outlook Integration

## Funktionen

- KI-generierte E-Mail-Entwürfe
- Manuelle Eingabe der Empfängeradresse
- E-Mail-Versand über Microsoft Graph
- Optionale PDF-Anhänge bis 2 MB
- Kundenbezogene E-Mail-Historie
- Prüfung eingegangener Kundenantworten
- Vorbereitung von Antwortentwürfen

## Microsoft Entra ID

Die Integration benötigt eine registrierte Anwendung
mit delegierten Microsoft-Graph-Berechtigungen:

- User.Read
- Mail.Send
- Mail.Read

Lokale Web-Redirect-URI:

http://localhost:8088/outlook/callback

## Umgebungsvariablen

Die folgenden Variablen müssen dem TerraMax-Backend
beim Start zur Verfügung stehen:

- OUTLOOK_CLIENT_ID
- OUTLOOK_CLIENT_SECRET
- OUTLOOK_REDIRECT_URI
- OUTLOOK_TENANT

Zugangsdaten dürfen nicht im Git-Repository
gespeichert werden.

## Datenbankmigrationen

- V11: Follow-up-Aufgaben
- V12: E-Mail-Historie
- V13: Zuordnung von Outlook-Kundenantworten

## Sicherheit und Einschränkungen

- Versand erst nach ausdrücklicher Benutzerbestätigung.
- Kundenbezogene Zugriffskontrolle.
- Microsoft Graph HTTP 202 bedeutet Annahme zum Versand,
  nicht bestätigte Zustellung.
- Outlook-Verbindungen werden im Arbeitsspeicher gehalten.
- Nach einem Backend-Neustart ist eine erneute
  Outlook-Verbindung erforderlich.
- Ältere E-Mails ohne Korrelationsreferenz können
  nicht zuverlässig zugeordnet werden.
- Die aktuelle Integration ist für die lokale
  Testumgebung und ein festgelegtes Testpostfach vorgesehen.
- Für den Produktivbetrieb sind weitere Anpassungen nötig.

## Qualitätssicherung

- Backend: 532 erfolgreiche Tests
- Frontend: 242 erfolgreiche Tests
- Beide Builds erfolgreich
- Frontend-Lint: 0 Fehler, 7 Warnungen
- Flyway-Migrationen V1 bis V13 erfolgreich

## Server-Deployment

Der Outlook-Prototyp unterstützt zwei Callback-Adressen:

- Lokal: http://localhost:8088/outlook/callback
- Server: https://terramax-service.winfprojekt.de/outlook/callback

Beide Adressen müssen in Microsoft Entra registriert sein.
Die Zugangsdaten werden ausschließlich über Portainer
als Umgebungsvariablen bereitgestellt.

Die HTTPS-Variante verwendet Secure-Cookies.
Die bestehende PKCE- und State-Prüfung bleibt erhalten.

Das festgelegte Testpostfach bleibt bestehen.
Nach einem Backend-Neustart ist eine erneute Verbindung nötig.
Die Integration bleibt ein Testpostfach-Prototyp,
keine produktive Mehrbenutzer-Mailintegration.

Aktuelle Datenbankmigrationen:
- V11: Protokoll-Follow-up-Status
- V12: Follow-up-Aufgaben
- V13: E-Mail-Historie
- V14: Outlook-Korrelation

Deployment-Stand: 580 erfolgreiche Backend-Tests.
Der vollständige Outlook-Test auf dem Server steht noch aus.
