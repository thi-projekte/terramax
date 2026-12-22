# Eine Karte für die ganze App (#194)

TerraMax hat genau eine Marktkarte. Sie liegt im App-Rahmen (`Kartenbereich.tsx`), wird beim ersten Aufruf aufgebaut und
bleibt danach eingehängt. Früher hatte jede von sechs Ansichten ihre eigene Karte.

## Aufbau

| Rolle | Reiter neben der Karte (Adresse) | ersetzt |
|---|---|---|
| Sales Professional | Mein Gebiet (`#/cockpit`), Leads & Kunden (`#/leads`), Mitteilungen (`#/mitteilungen`), Nur Karte (`#/karte`) | Cockpit, Marktkarte, Leads- und Mitteilungsseite |
| Dealer Principal | Lagebild (`#/lagebild`), Erreichbarkeit & Standorte (`#/erreichbarkeit`), Mitteilungen (`#/mitteilungen`), Nur Karte (`#/strategie`) | Lagebild, Strategische Karte, Erreichbarkeit, Standortsimulation, Mitteilungsseite |

- In der Seitenleiste gibt es je Rolle einen Eintrag „Karte“. Er führt zu dem Bereich zurück, der zuletzt offen war.
- Öffnet ein Dealer Principal einen Lead (z. B. aus einer Mitteilung, #192), kommt der Reiter „Leads & Kunden“ dazu, solange
  er offen ist.
- Alle alten Adressen gelten weiter, `#/standort` führt zu „Erreichbarkeit & Standorte“. Kartenlinks (`?mapConfig=…`) aus
  dem MCP-Server funktionieren wie bisher.
- Besuchstour, Protokolle und die übrigen Seiten liegen über der Karte: Sie ist dort nur ausgeblendet. Die kleine Karte der
  Tourroute (`tour/TourRoute.tsx`) ist weiterhin eine eigene.

## Was erhalten bleibt

Ausschnitt, Ebenen, Analyse, Popups, Teststandort und die Regionen des KI-Assistenten bleiben beim Wechsel der Bereiche
erhalten. Beim Wechsel auf eine Seite ohne Karte bleibt alles außer den Regionen des Assistenten.

Der Startzustand hängt von der Rolle ab (Vorlage „Mein Gebiet“ bzw. „Lagebild“, `kartenmenue/menuState.ts`). Wer beide Rollen
hat und nichts verstellt hat, bekommt beim Umschalten den Startzustand der anderen Rolle; eigene Einstellungen bleiben.

## Einen Bereich ergänzen

1. Eintrag in `shell/navigation.ts` mit `reiter` (Name des Reiters), ohne eigenen Menüeintrag zusätzlich `nurReiter: true`.
2. Komponente in `shell/ViewOutlet.tsx` eintragen. Sie enthält nur den Inhalt daneben, keine Karte.
3. Soll der Bereich etwas auf der Karte auslösen: `useKartenAktionen()` aus `kartenWerkzeug.ts`.

Weil die Karte nicht neu aufgebaut wird, lädt sie die Leads selbst nach: beim Wechsel des Bereichs, nach der Schnellerfassung
und nach einer Änderung im Lead-Detail (`refreshLeadLayer` in `leadLayer.ts`).
