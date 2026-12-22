# Empfehlungen mit Konfidenz (#131)

> Mehrere Alternativen mit Wahrscheinlichkeit und „basierend auf …“. Empfehlungen mit niedriger Wahrscheinlichkeit
> unter „Mehr anzeigen“. (Stakeholder-Feedback vom 24.11.2026)

Empfehlungen in TerraMax nennen ihren Grund, worauf er sich stützt, und wie überzeugend er ist. Die Note vergibt ein
**zweites KI-Modell**, das die Empfehlung unabhängig prüft (LLM as a Judge, Ablauf im
[README des terramax-service](../../../terramax-service/README.md#empfehlungen-mit-konfidenz-131)). Schwache
Empfehlungen werden aussortiert, damit niemand mit unnötigen Vorschlägen genervt wird.

```
Folgetermin am 02.12.2026: Angebot für das Mähwerk schicken
Hof Huber · Hausruckviertel · Quelle: Besuchsprotokoll
──────────────────────────────────────────────
Basierend auf: Besuchsprotokoll vom 04.11.2026 · Folgetermin: 02.12.2026
Konfidenz: ▮▮▮ hoch  Note 10/10
✦ KI-Bewertung  Konkreter, im Protokoll vereinbarter Termin in dieser Woche.
```

| Note | Stufe | Wo |
|---|---|---|
| 7 bis 10 | hoch | sichtbar (Plan, Glocke) |
| 4 bis 6 | mittel | unter „Mehr anzeigen“ |
| 1 bis 3 | niedrig | ausgeblendet, nur gezählt („1 Hinweis mit niedriger Konfidenz ausgeblendet“) |
| keine | unbekannt | sichtbar („Noch nicht unabhängig bewertet“), ohne Bewertung wird nichts aussortiert |

Die Schwellen legt der Service fest (`terramax.recommendations.plan-from` und `alternative-from`), das Frontend zeigt
nur an, was kommt.

## Wo

| Stelle | Datei | Daten |
|---|---|---|
| Glocke „Hinweise der Woche“ (#24) | `src/NotificationBell.tsx`, `src/alerts.ts` | `GET /alerts/weekly?deliveredOn=…`, erst beim Öffnen geladen |
| Besuchstour, Schritt „Plan prüfen“ | `src/tour/Schritte.tsx`, `PlanEmpfehlungen.tsx`, `usePlanEmpfehlungen.ts` | `GET /tours/{tourId}/recommendations`, `tourId` aus der Engine |

In der Glocke stehen höchstens drei Hinweise, die sichtbaren zuerst; mittlere füllen nur freie Plätze. Alle stehen in der
Ansicht „Alle Mitteilungen“, bei mehr als drei führt der Knopf „Alle … anzeigen“ dorthin. Jeder Hinweis ist kompakt
(Anlass, Kunde, Konfidenz als Balken); ein Klick klappt Quelle, „Basierend auf“, Note und KI-Bewertung auf, dazu zwei
Knöpfe, immer nur ein Hinweis zugleich:

- **Auf der Karte zeigen** (nur mit Koordinaten): schließt die Glocke, wechselt zur Marktkarte, die Karte fliegt zum
  Kunden und öffnet ein Popup mit Anlass und CRM-Link (`src/kartenFokus.ts`). Ein eigenes Popup, weil die Kunden der
  Karte aus dem CRM-Export kommen (andere IDs) und Leads dort noch fehlen (#126). Leads mit Adresse zeigt die Karte so
  trotzdem.
- **Im CRM öffnen** (nur mit `http`/`https`-Link): neuer Tab.

Im Besuchsplan stehen die Alternativen unter „Mehr anzeigen“ zur Einordnung; sie sind nicht auf der Tour. Übernehmen lassen sie sich noch nicht,
dafür müsste die process-engine beim Bestätigen auch neue Halte anlegen.

## Dateien

| Datei | Inhalt |
|---|---|
| `empfehlung.ts` | Typen wie im terramax-service, `tourEmpfehlungen()` |
| `EmpfehlungKonfidenz.tsx` | „Basierend auf“, Balken und Stufe wie bei #20, Note, Begründung der Note mit KI-Etikett (#27) |
| `empfehlung.css` | Ergänzungen zu `Konfidenz.css` |
| `../terramaxApi.ts` | `terramaxGet()` mit Token, Fehler als `TerraMaxError` |
| `../kartenFokus.ts` | „Auf der Karte zeigen“: Flug zum Kunden und Popup; `AustriaMap` nimmt das Ziel als `fokus` |

Die Begründung der Note trägt „✦ KI-Bewertung“, weil sie ein Sprachmodell schreibt. Der Text der Hinweise und die
Begründungen der Standard-Regel im Besuchsplan sind regelbasiert und tragen kein KI-Etikett. Das Etikett steht vor der
Begründung, damit sein Tooltip auch auf schmalen Bildschirmen nicht über den Rand ragt.

## Fehlerfälle

- Service nicht erreichbar oder Fehler: Die Glocke zeigt die Meldung und „Erneut versuchen“. Der Besuchsplan
  funktioniert weiter wie bisher, nur ohne Begründung und Konfidenz, mit einem kurzen Hinweis.
- 403 (keine passende Rolle oder kein Händler im Token): „Hinweise gibt es für Sales Professionals und Dealer
  Principals eines Händlers.“
- Keine Hinweise: „Diese Woche gibt es keine Hinweise.“

## Konfiguration

`VITE_TERRAMAX_URL`, ohne Angabe `VITE_LOCATION_SERVICE_URL`, siehe [Frontend-README](../../README.md).

## Geprüft

Das Frontend hat kein Test-Setup. Geprüft wurden `npm run lint` und `npm run build` sowie lokal im Browser mit den
echten Komponenten und Antworten im Format des Service: bewertet, unbewertet, Fehler (403 und 503), keine Hinweise,
hell und dunkel, 1200 px und unter 600 px Breite (kein seitliches Scrollen). Aufklappen und „Auf der Karte zeigen“
wurden mit einer Testkarte ohne Mapbox-Kacheln geprüft (Flug, Zoom, Popup, ein Popup ersetzt das vorige; kein Karten-Knopf ohne
Koordinaten, kein CRM-Knopf bei `javascript:`-Links).
