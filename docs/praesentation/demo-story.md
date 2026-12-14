# Demo-Story „Vom weißen Fleck zum Auftrag“

**Entwurf zu #196** (Demo-Story für die Abschlusspräsentation), abgestimmt auf #195 (Präsentation mit Fokus auf Business Value).
Stand: 10.12.2026, geprüft gegen den Code auf `main` (Commit `364162c`) und die Versionen in `docker-compose.yml`. Auf dem Server ist die Story noch nicht durchgeklickt, siehe [Probedurchlauf](#9-probedurchlauf).

**Kennzeichnung** wie in [docs/user-research](../user-research/README.md):
- **[I]** belegt durch das Stakeholder-Interview
- **[P]** belegt durch die Projektbeschreibung
- **[A]** Annahme, noch zu prüfen
- **[X]** Wert, der im Probedurchlauf auf der Zielumgebung abgelesen und eingetragen wird

---

## Kernbotschaft

> TerraMax verbindet Strategie und Außendienst: Der Dealer Principal sieht, wo Markt liegt. Der Sales Professional bringt Signale von dort zurück. Zusammen wird aus einem weißen Fleck auf der Karte eine begründete Entscheidung.

Die Demo zeigt **keine Feature-Liste**, sondern **einen Arbeitstag** mit einem durchgehenden Faden. Ein Betrieb im Waldviertel ist anfangs nur ein weißer Fleck auf der Karte. Er taucht mitten in der Tour als Visitenkarte auf. Am Ende ist er das stärkste Argument für einen neuen Servicestützpunkt.

```mermaid
flowchart LR
  A["① Lage erfassen<br/>Dealer"] --> B["② Gebiet analysieren<br/>Dealer"]
  B --> C["③ Tour planen<br/>Sales"]
  C --> D["④ Besuch + Sprachnotiz<br/>Sales"]
  D --> E["⑤ Lead erfassen<br/>Sales"]
  E --> F["⑥ Dealer wird informiert<br/>Dealer"]
  F --> G["⑦ Ergebnis auf der Karte<br/>Dealer"]
  G -. nächste Woche .-> C
```

Die sieben Schritte entsprechen genau der Journey aus #195: „Lage erfassen → Gebiet analysieren → Tour planen → Besuche → Lead erfassen → Dealer wird informiert → Ergebnisse auf der Karte“.

---

## 1. Auf einen Blick

| Akt | Rolle | Dauer | Journey (#195) | Was das Publikum mitnimmt |
|---|---|---|---|---|
| Einstieg | – | 0:20 | – | Das Problem: Das CRM kennt nur bekannte Kunden |
| 1 „Wo liegt mein Markt?“ | Dealer | 2:00 | ① ② | Potenzial und Versorgungslücken werden sichtbar, mit Datenquelle |
| 2 „Ein Montag im Außendienst“ | Sales | 3:30 | ③ ④ | Tour in Sekunden geplant, Begründung je Kunde, Protokoll per Sprache |
| 3 „Der Lead, der sonst verloren ginge“ | Sales | 1:30 | ⑤ | Visitenkarte zu Lead in 30 Sekunden, nichts bleibt im Notizblock |
| 4 „Aus Signal wird Entscheidung“ | Dealer | 2:20 | ⑥ ⑦ | Der Dealer erfährt es sofort und prüft einen Standort mit Daten statt Bauchgefühl |
| Abschluss | – | 0:20 | – | Der Kreis schließt sich |
| **Summe** | | **10:00** | | |

**Kurzfassung (5 Minuten)**, falls die Zeit knapp wird: Schritte 1.2, 2.2, 2.4, 3.1, 4.1 und 4.3.

---

## 2. Personas und Ausgangslage

### Stefan Berger, Dealer Principal

Geschäftsführer eines John-Deere-Händlers [I]. Name und Details sind Annahmen [A], Persona aus [docs/user-research](../user-research/README.md).

- **Ziel:** Standort für eine neue Niederlassung festlegen, wenn John Deere es fordert oder die Werkstatt ausgelastet ist [I]
- **Servicestandard:** kein Kunde mehr als eine Stunde Fahrzeit vom Standort entfernt [I]
- **Pain Point:** Das CRM kennt nur bekannte Kunden. Unbekannte Betriebe und unerschlossene Gebiete bleiben unsichtbar [I]
- **Erwartung:** Entscheidungshilfe mit Begründung und Datenquelle statt eines weiteren KPI-Dashboards [I]

### Thomas Wallner, Sales Professional

Außendienst beim selben Händler. Name aus dem Vision-Prototyp ([docs/vision](../vision/)), Details [A]. Eine eigene Journey fehlt noch (#137).

- **Ziel:** mehr gute Besuche pro Woche, keine vergessenen Folgetermine [A]
- **Pain Points:**
  - abends Besuchsberichte tippen [A]
  - Visitenkarten im Handschuhfach [A]
  - Tourplanung nach Gefühl [A]

### Händler und Demo-Zugänge

| Story | Im System | Login |
|---|---|---|
| Händler von Stefan und Thomas | `D-100`, „Testhändler (fiktiv)“, St. Pölten (`test_dealers.geojson`) | – |
| Stefan Berger | Anzeigename „Dana Dealer“, Rolle `dealer_principal`, `dealer_id = D-100` | `dealer` |
| Thomas Wallner | Anzeigename „Sam Sales“, Rolle `sales_professional`, `dealer_id = D-100` | `sales` |

Optional: Damit Erzählung und Bildschirm übereinstimmen, die Anzeigenamen der beiden Demo-User im Server-Keycloak auf die Persona-Namen ändern (Vor- und Nachname) und den Händler umbenennen, z. B. „Landtechnik Traisental (fiktiv)“.

**Wichtig:** Jeder Demo-User hat genau eine Rolle. Der Rollenwechsel ist ein Wechsel des Browserfensters, siehe [Abschnitt 4](#4-rollen-technik-und-requisiten).

---

## 3. Drehbuch

Format je Schritt:
- **Klickpfad:** was angeklickt wird
- **Sprechtext:** was gesagt wird (frei sprechen, nicht ablesen)
- **Nutzen:** der Business Value für #195
- **Achtung:** Stolperfallen

### Einstieg (0:20)

**Sprechtext:**
> „Montag, halb acht in St. Pölten. Stefan Berger führt einen John-Deere-Händler. Sein CRM kennt jeden Kunden, den er schon hat. Wo die nächsten herkommen, weiß es nicht. Genau da setzt TerraMax an. Wir zeigen Ihnen einen Tag mit Stefan und seinem Außendienstler Thomas.“

### Akt 1: „Wo liegt mein Markt?“ (Dealer, 2:00)

**1.1 Lagebild (0:40)**
- **Klickpfad:** Fenster „Dealer“, Startansicht **Lagebild**. Auf der Karte unter **Marktabdeckung** die Ebenen **Kunden (CRM-Export)**, **Vertriebsgebiete** und **Potenzielle Marktlücken (ab 60 Punkten)** einschalten.
- **Sprechtext:**
  > „Das ist Stefans Startbild: ganz Österreich auf einem H3-Raster, darauf seine Kunden und seine Vertriebsgebiete. Die weißen Zellen sind wörtlich weiße Flecken: mindestens 60 Punkte Marktpotenzial, aber kein einziger Kunde und kaum Händlerabdeckung.“
- **Nutzen:** Der Markt außerhalb des CRM wird sichtbar. Das ist Stefans größter Pain Point [I].
- **Achtung:** Vier der sechs KPI-Kacheln zeigen „Noch nicht verfügbar“, rechts neben der Karte steht „Strategische Empfehlungen … folgen“. Vor der Demo ausblenden (Ticket N3) oder sofort auf die Karte zoomen.

**1.2 Fahrzeitabdeckung (0:40)**
- **Klickpfad:** Seitenleiste der Karte, **Fahrzeitabdeckung (60 Min.)** aufklappen, **Fahrzeitzonen auf Karte anzeigen** anhaken. Zum nordwestlichen Waldviertel (Gmünd, Waidhofen an der Thaya) zoomen.
- **Sprechtext:**
  > „Stefans Versprechen an seine Kunden: Die Werkstatt ist höchstens eine Stunde entfernt. TerraMax rechnet das nach. Hier oben im Waldviertel liegen [X] H3-Zellen mit [X] Hektar Agrarfläche außerhalb dieser Stunde. Unten sieht man, aus welchen Datenquellen das stammt und wie sicher die Aussage ist.“
- **Nutzen:** Eine strategische Frage wird zu einer Zahl mit Quelle (Konfidenz und Datenquellen, Story S3/S4).
- **Achtung:** Die Isochronen brauchen die Mapbox-API. Bei der Meldung „Fahrzeitzonen nicht verfügbar – API/Token prüfen“ greift [Plan B](#7-plan-b).

**1.3 Regionale Marktanalyse (0:40)**
- **Klickpfad:** In der Seitenleiste unter **Regionale Marktanalyse** den **Themenbereich** „Betriebsstruktur“ und die **Kennzahl** „Rinderbetriebe“ wählen. Alternativ „Produktpotenzial – John Deere“ mit einer passenden Baureihe wie 5M oder 6M. Die Geschäftshypothese unter dem Panel zeigen.
- **Sprechtext:**
  > „Was für Betriebe sind das? Viele Rinder- und Grünlandbetriebe. TerraMax formuliert daraus eine Hypothese: Chancen für Futter- und Hoftechnik. Und ganz wichtig: Darunter steht die Einschränkung, denn das sind Modelldaten, keine Kaufabsichten. Stefan bekommt eine Begründung, kein Orakel. Bevor er über einen Standort nachdenkt, will er Signale aus dem Feld. Die soll Thomas liefern.“
- **Nutzen:** Konkrete Vertriebsmaßnahme statt Bauchgefühl, mit transparenter Einschränkung.
- **Achtung:** Im Probedurchlauf prüfen, ob die gewählte Kennzahl im Waldviertel wirklich heraussticht. Wenn nicht, eine passende Kennzahl wählen und den Sprechtext anpassen.

**Rollenwechsel:** „Stefan gibt Thomas in der Montagsrunde den Auftrag: Augen offen halten im Waldviertel.“ Fenster „Sales“ in den Vordergrund holen.

### Akt 2: „Ein Montag im Außendienst“ (Sales, 3:30)

**2.1 Hinweise der Woche (0:45)**
- **Klickpfad:** Fenster „Sales“, Startansicht **Cockpit**. Oben auf die **Glocke** klicken, **Hinweise der Woche** öffnen und zwei Hinweise aufklappen:
  - Folgetermin bei Agrar Huber
  - neuer Lead Familie Wimmer von der Messe
  
  Bei Bedarf **Mehr anzeigen** öffnen.
- **Sprechtext:**
  > „Thomas startet den Tag mit höchstens fünf Hinweisen statt einer endlosen Liste. Hier: Diese Woche ist der Folgetermin bei Agrar Huber fällig, das Angebot muss raus. Und von der Messe am Wochenende gibt es einen neuen Lead, Familie Wimmer. Jeder Hinweis sagt, worauf er basiert und wie sicher er ist. Die Note vergibt ein zweites KI-Modell, schwache Hinweise landen unter ‚Mehr anzeigen‘.“
- **Nutzen:** Kein Folgetermin geht verloren, Priorisierung mit Begründung (#131).
- **Achtung:**
  - Die Liste wird **einmal pro Woche** erzeugt und dann eingefroren. Deshalb muss die Vorgeschichte geladen sein, **bevor** jemand die Glocke zum ersten Mal öffnet, siehe [Abschnitt 6](#6-vor-der-präsentation-zurücksetzen).
  - Ohne Judge auf dem Server steht dort „Noch nicht unabhängig bewertet“ (Entscheidung E1).

**2.2 Tour planen (1:15)**
- **Klickpfad:**
  1. **Besuchstour** öffnen, den heutigen **Tag der Tour** wählen, **Tour starten**.
  2. Im Schritt **Besuchsplan prüfen** bei einem Kunden die Begründung und Konfidenz zeigen, dazu **Mehr anzeigen** mit den Alternativen.
  3. Mit **✕** alle Kunden bis auf **Hof Gruber** entfernen.
  4. **+ Lead hinzufügen** wählen und **Familie Wimmer** hinzufügen.
  5. **Plan bestätigen**.
- **Sprechtext:**
  > „Für heute schlägt TerraMax fünf Betriebe vor, der Reihe nach ab dem Händler, immer zum nächstgelegenen. Zu jedem steht der Grund, hier ‚Noch nie besucht‘, und wie überzeugend dieser Grund ist. Thomas hat heute nur den Vormittag: Er nimmt Hof Gruber und hängt den neuen Messe-Lead direkt an. Ein Klick, der Plan steht.“
- **Nutzen:** Tourplanung in unter einer Minute statt manueller Auswahl [A: im Probedurchlauf mit „wie lange dauert das heute?“ vergleichen].
- **Achtung:** Es gibt keinen Zurück-Button (#180). Erst klicken, wenn der Plan stimmt.

**2.3 Besuch vorbereiten (0:30)**
- **Klickpfad:** Im Schritt **Besuch vorbereiten** kurz die Kundeninfos zeigen, dann **Besuch beginnen**.
- **Sprechtext:**
  > „Vor dem Hoftor: Wer ist das, wann war man zuletzt da? Dann geht's rein.“

**2.4 Sprachnotiz und Protokoll (1:00)**
- **Klickpfad:**
  1. **Besuch abschließen**, dann im Schritt **Sprachnotiz** **Aufnahme starten**.
  2. Den Text aus [Anhang A](#anhang-a-sprachnotiz-hof-gruber) sprechen, etwa 30 Sekunden.
  3. **Aufnahme beenden**, **Protokoll erstellen**, warten bis „KI erstellt den Entwurf …“ fertig ist.
  4. Im Protokoll die Felder Gesprächspartner, Ergebnis, Nächste Schritte und Follow-up zeigen, dann **Protokoll bestätigen**.
- **Sprechtext:**
  > „Zurück im Traktor spricht Thomas 30 Sekunden ins Handy, statt abends einen Bericht zu tippen. TerraMax macht daraus ein strukturiertes Protokoll: Gesprächspartner, Ergebnis, nächste Schritte, Follow-up-Termin. Weil das eine KI vorschlägt, ist es gekennzeichnet, und Thomas bestätigt es selbst.“
- **Nutzen:** etwa 1 bis 2 Minuten statt 10 bis 15 Minuten Nacharbeit je Besuch [A]. Der Follow-up taucht automatisch wieder in der Glocke auf.
- **Achtung:**
  - Mikrofonfreigabe im Browser vorher erteilen.
  - Die Aufnahme ist auf 2:00 begrenzt.
  - Plan B ist **Ohne Sprachnotiz weiter**: Das Protokoll aus Anhang A eintippen oder einfügen.

### Akt 3: „Der Lead, der sonst verloren ginge“ (Sales, 1:30)

**3.1 Visitenkarte erfassen (1:00)**
- **Klickpfad:**
  1. Oben **+ Interessent erfassen** wählen, dann **Foto aufnehmen / auswählen** und **Aus Galerie** die Datei `visitenkarte-hahn.jpg` wählen ([Anhang B](#anhang-b-requisite-visitenkarte)).
  2. Den KI-Entwurf prüfen. Quelle: „Empfehlung Hof Gruber“, Kommentar: „Werkstatt zu weit weg, sucht neuen Händler“.
  3. **Lead speichern**.
- **Sprechtext:**
  > „Beim Abschied gibt Herr Gruber Thomas die Visitenkarte seines Schwagers: Johann Hahn, Milchviehbetrieb bei Waidhofen an der Thaya. Der ärgert sich, weil seine Werkstatt über eine Stunde weg ist. Früher wäre die Karte im Handschuhfach gelandet. Jetzt: Foto, die KI liest Name und Adresse, Thomas prüft und speichert. 30 Sekunden.“
- **Nutzen:**
  - kein verlorener Lead
  - Erfassung in 30 Sekunden [A]
  - Der Lead ist sofort beim Händler und nicht erst im Wochenmeeting.
- **Achtung:**
  - **Nur dieser Weg** (über den speech-service) löst die Mitteilung an den Dealer aus (#190).
  - Die Adresse muss geokodierbar sein, sonst gibt es keinen Pin auf der Karte.

**3.2 Tour abschließen (0:30)**
- **Klickpfad:** Beim zweiten Stopp (Familie Wimmer) **Überspringen …** wählen. Grund: „Termin auf Donnerstag verschoben“. Dann **Besuch überspringen** und **Tour abschließen**.
- **Sprechtext:**
  > „Familie Wimmer hat kurzfristig abgesagt. Thomas überspringt den Besuch mit Grund, und TerraMax erinnert ihn nächste Woche daran. Die Tour ist zu.“
- **Nutzen:** Nichts versandet. Der übersprungene Besuch wird zum Hinweis der nächsten Woche.
- **Achtung:** Dieser Schritt verschafft der Mitteilung die nötige Zeit. Das Frontend fragt nur alle 60 Sekunden ab. Deshalb wird der Lead **vor** dem Tourabschluss erfasst.

### Akt 4: „Aus Signal wird Entscheidung“ (Dealer, 2:20)

**4.1 Signale aus dem Vertrieb (0:40)**
- **Klickpfad:** Fenster „Dealer“, **Lagebild**, Abschnitt **Signale aus dem Vertrieb** (Badge „1 neu“), dann **Alle Mitteilungen**.
- **Sprechtext:**
  > „Gleichzeitig im Büro: Stefan sieht sofort, dass Thomas einen neuen Interessenten erfasst hat, ohne Anruf und ohne Excel-Liste am Freitag. Und zwar genau aus der Gegend, die er heute Morgen auf der Karte hatte.“
- **Nutzen:** Transparenz über die Vertriebsaktivität am selben Tag.
- **Achtung:**
  - #190: Die Mitteilung kommt nicht immer an. Wenn sie fehlt, Seite neu laden, sonst Plan B.
  - #192: Der Dealer kann den Lead aus der Mitteilung noch nicht öffnen. Bis dahin direkt zu 4.2 wechseln.

**4.2 Der Lead auf der Karte (0:30)**
- **Klickpfad:** **Standortsimulation** öffnen. Auf der Karte die Ebene **Leads (offen, qualifiziert)** einschalten und zum Waldviertel zoomen.
- **Sprechtext:**
  > „Da ist er: der Pin von Johann Hahn, mitten in der Zone außerhalb der Stunde.“
- **Achtung:** Die Lead-Ebene (#169) ist auf `main`, aber **noch nicht auf dem Server** (Frontend 0.3.0). Ticket N2.

**4.3 Standort simulieren (1:10)**
- **Klickpfad:** **Fahrzeitabdeckung (60 Min.)** aufklappen und die Werte „H3-Zellen außerhalb“ und „Agrarfläche in diesen Zellen“ ansagen. Dann **Neuen Standort auf Karte setzen** wählen und in die Karte zwischen Zwettl und Waidhofen an der Thaya klicken. Die Zahlen in derselben Box aktualisieren sich. Ein Vorher/Nachher nebeneinander gibt es noch nicht, deshalb die Vorher-Werte vom Spickzettel ansagen.
- **Sprechtext:**
  > „Würde ein Servicestützpunkt hier oben etwas bringen? Ein Klick. Mit dem Teststandort fallen die Zellen außerhalb der Stunde von [X] auf [X], das sind [X] Hektar Agrarfläche, die wieder im Servicestandard liegen. Wie oben auf der Seite steht: eine Prüfempfehlung, keine Investitionsentscheidung. Aber Stefan geht jetzt mit Zahlen, Quellen und einem konkreten Interessenten zu John Deere statt mit einem Bauchgefühl.“
- **Nutzen:** Die Standortentscheidung (Stefans Kernziel [I]) bekommt eine nachvollziehbare Datenbasis.
- **Achtung:** Den Klickpunkt und die Werte vorab im Probedurchlauf festlegen, auf dem Spickzettel notieren und markieren.

### Abschluss (0:20)

**Sprechtext:**
> „Heute Morgen war das Waldviertel ein weißer Fleck. Thomas hat ein Signal von dort mitgebracht, mit Visitenkarte und Kontext, und Stefan hat daraus eine Standortfrage mit Zahlen gemacht. Strategie und Außendienst arbeiten auf derselben Karte. Das ist TerraMax.“

Zum Schluss den Journey-Kreis (Mermaid-Grafik oben) als Folie zeigen.

---

## 4. Rollen, Technik und Requisiten

**Wer zeigt was** (Vorschlag):

| Person | Aufgabe |
|---|---|
| A | Erzählerin bzw. Erzähler und Stimme von Stefan (Einstieg, Akt 1, Akt 4, Abschluss) |
| B | Stimme von Thomas (Akt 2 und 3), spricht die Sprachnotiz live ein |
| Driver | klickt die ganze Demo, damit niemand die Maus übergeben muss. Kann A oder B sein, wenn geübt |

**Setup auf einem Laptop:**
- Zwei Browser-Profile, farblich markiert: **Dealer** blau, **Sales** grün. Gewechselt wird mit Cmd+Tab bzw. Alt+Tab. Es wird kein HDMI-Kabel umgesteckt.
- Browser-Zoom 125 %, damit die Karte auf dem Beamer lesbar ist (Kartengröße siehe #184).
- In beiden Profilen ist die Mikrofonfreigabe für `terramax.winfprojekt.de` bereits erteilt.
- Benachrichtigungen des Betriebssystems sind aus (Fokus-Modus).
- Eingeloggt wird **vor** dem Vortrag. Session-Timeouts vorher prüfen.

**Requisiten:**
- `visitenkarte-hahn.jpg`: ein Foto der Visitenkarte liegt auf dem Laptop, die Karte ist zusätzlich ausgedruckt zum Hochhalten.
- Spickzettel mit den [X]-Werten und dem Klickpunkt für 4.3.

---

## 5. Demo-Daten

### Was die Story braucht

| Objekt | Daten | Zweck in der Story |
|---|---|---|
| Händler `D-100` | St. Pölten | Ausgangspunkt der Tour und der Fahrzeitabdeckung |
| **Hof Gruber** (heute MOCK-004) | Kunde, Tullnerfeld, Ackerbau, noch nie besucht | Stopp 1 mit Sprachnotiz, Quelle der Visitenkarte. Liegt am nächsten an St. Pölten und steht deshalb vorn in der Route |
| **Agrar Huber KG** (heute MOCK-001) | Kunde, Marchfeld, Ackerbau. Vorgeschichte: Protokoll vor 7 Tagen, Follow-up in der Demo-Woche („Angebot 6R schicken“) | Glocke: Folgetermin |
| 6 bis 10 weitere Kunden | Traisental, Wachau, Weinviertel, Mostviertel und Waldviertel, alle in Niederösterreich, noch nie besucht | realistischer Tourvorschlag, Alternativen und bis zu 3 Glocken-Hinweise „Noch nie besucht“. Die Glocke nimmt nie besuchte Kunden zuerst und sortiert nach Kunden-ID |
| **Familie Wimmer** | Lead, Erlauftal bei Wieselburg, Quelle „Wieselburger Messe“, vor 2 Tagen erfasst, nie besucht | Glocke: neuer Lead, Stopp 2 (wird übersprungen) |
| **Johann Hahn** | Lead, Waidhofen an der Thaya, entsteht live in Akt 3 | Mitteilung an den Dealer, Pin außerhalb der 60 Minuten |

Alle Namen sind fiktiv und als `mock` markiert. In der Präsentation einmal sagen: „Alle Betriebe sind fiktiv, die Marktdaten synthetisch bzw. modelliert.“ Die Methodik steht in der Ansicht **Bewertungsmodell**, falls jemand nachfragt.

### Was am aktuellen Seed nicht passt

1. **Kunden quer durch Österreich:**
   - Die 18 Testbetriebe von `D-100` (`mock_customers.geojson`) liegen bis zu 279 km Luftlinie von St. Pölten entfernt (Unterinntal).
   - Für einen einzelnen Händler in St. Pölten ist das unrealistisch.
   - Laut Code schlägt die **erste** Tour nach frischem Seed die Betriebe MOCK-001 bis MOCK-005 vor: alle nie besucht, bei Gleichstand nach Kunden-ID sortiert, alle in Niederösterreich.
   - Ab der **zweiten** Tour driftet der Vorschlag nach Oberösterreich und ins Burgenland.
   - **Lösung:** Koordinaten und Namen der Kunden auf das Händlergebiet umstellen (Tabelle oben). Die IDs `MOCK-xxx` bleiben, damit die CRM-Historie aus `synthetic_crm.json` weiter passt.
2. **Namen wie „Testbetrieb 04 (fiktiv)“:** Fürs Erzählen ungeeignet. Sprechende fiktive Namen vergeben.
3. **Keine Vorgeschichte:**
   - Nach frischem Seed gibt es keine Protokolle, Touren oder Leads.
   - Die Glocke zeigt dann nur „Noch nie besucht“.
   - Folgetermin, neuer Lead und „lange nicht besucht“ brauchen vorbereitete Daten **relativ zum Demo-Tag**.
4. **Die Lead-Erfassung in der Tour legt keinen Lead an:** „+ Lead hinzufügen“ wählt nur bestehende Leads aus. Neue Leads entstehen über **+ Interessent erfassen**.

---

## 6. Vor der Präsentation zurücksetzen

Ziel: Jeder Probedurchlauf und die echte Demo starten im **gleichen Zustand**. Vorschlag für ein Skript `scripts/demo-reset` (Ticket N1), die Reihenfolge ist wichtig:

1. **terramax-db, Daten von `D-100` leeren:**
   - Tabellen: `tour_customer`, `tour_employee`, `tour`, `visitor_protocol`, `visit_recommendation`, `weekly_alert`, `lead_note`, `customer_contact`, `crm_activity`, `crm_status`, `customer`
   - Danach den terramax-service neu starten. `SeedImporter` und `CrmSeedImporter` legen Kunden und CRM-Historie neu an.
2. **Vorgeschichte laden** mit Datumsangaben relativ zum Demo-Tag:
   - Protokoll bei Agrar Huber (vor 7 Tagen, Follow-up in der Demo-Woche)
   - Lead Familie Wimmer (vor 2 Tagen, Quelle Messe, mit Adresse, damit er einen Pin bekommt)
3. **process-engine:** Offene Besuchstour-Instanzen von `sales` beenden, damit keine angefangene Tour wieder aufgenommen wird.
4. **Mitteilungen:**
   - Der notification-service hält Mitteilungen nur im Speicher und liest das Kafka-Topic beim Start von vorn.
   - Das Topic `terramax.speech.events` leeren bzw. neu anlegen, dann den notification-service neu starten. Sonst tauchen alte „neuer Lead“-Mitteilungen wieder auf.
5. **Browser:**
   - In beiden Profilen die Website-Daten löschen (Zustelltag und „gelesen“-Zeitstempel im `localStorage`).
   - Danach neu einloggen.
6. **Erst jetzt** als `sales` die Glocke einmal öffnen. Damit werden die Hinweise der Woche erzeugt und gespeichert. Inhalt kontrollieren.

**Abnahme:** Das Skript läuft zweimal hintereinander fehlerfrei durch, und danach sehen Glocke, Tourvorschlag und Mitteilungen identisch aus.

---

## 7. Plan B

| Ausfall | Woran man es merkt | Ausweichen |
|---|---|---|
| Server oder Keycloak nicht erreichbar | Login-Seite lädt nicht, Fehler 5xx | Lokaler Stack (`docker compose`) auf dem Demo-Laptop mit denselben Demo-Daten. Letzter Ausweg: Video des Probedurchlaufs |
| OpenAI: Transkription oder KI-Entwurf | „Erneut versuchen“, der Entwurf bleibt leer | **Ohne Sprachnotiz weiter**, Protokolltext aus Anhang A einfügen. Sprechtext: „Hier würde die KI …“ |
| OpenAI: Visitenkarte | Der KI-Entwurf bleibt leer | Felder von Hand ausfüllen (Daten aus Anhang B) |
| Judge aus oder nicht erreichbar | „Noch nicht unabhängig bewertet“ | Ehrlich sagen und auf die #131-Folie mit Beispielnoten verweisen |
| Mapbox: Karte, Isochronen, Geokodierung | „Fahrzeitzonen nicht verfügbar – API/Token prüfen“, Lead ohne Pin | Screenshots von 1.2 und 4.3 aus dem Probedurchlauf, als Folie vorbereitet |
| Mitteilung fehlt (#190) | Kein Badge „neu“ nach dem Neuladen | Screenshot der Mitteilung. Sprechtext: „Hier kommt die Mitteilung an“ |
| Besuchstour hängt (Engine) | Ladeanzeige bleibt stehen | Seite neu laden. Falls nötig, die Tour abbrechen und Screenshots von 2.2 bis 2.4 zeigen |
| Zeit überzogen | Laut Zeitnahme mehr als 1 Minute hinter Plan | Auf die Kurzfassung springen (Abschnitt 1) |

**Pflicht:** Ein **Video** des letzten fehlerfreien Probedurchlaufs liegt lokal auf dem Laptop, nicht nur in der Cloud.

---

## 8. Kritische Tickets

### Blocker (müssen vor der Demo erledigt sein)

| # | Ticket | Warum Blocker |
|---|---|---|
| N1 | **Neu: Demo-Datensatz und Reset-Skript** (Abschnitte 5 und 6) | Ohne konsistente, zurücksetzbare Daten widerspricht sich die Story, und jede Probe verändert den nächsten Lauf |
| N2 | **Neu: Release vor der Demo:** Frontend taggen (enthält #169 Leads als Pins und #197), `docker-compose.yml` anpassen, in Portainer deployen. Danach **Code-Freeze** bis zur Präsentation | Schritt 4.2 braucht die Lead-Ebene, und laut `docker-compose.yml` läuft auf dem Server Frontend 0.3.0, also ohne sie. Keine Quarkus-4- und keine Postgres-Updates vor der Demo |
| #190 | Benachrichtigung an den Dealer bei Lead-Anlage kommt nur manchmal an | Das ist der Wendepunkt der Story (Akt 3 zu Akt 4) |
| E1 | **Entscheidung:** Judge auf dem Server einschalten (`TERRAMAX_JUDGE_MODE=llm`) | Ohne Judge fehlen in 2.1 und 2.2 die Noten. Die Kosten liegen bei Cent-Beträgen |

### Soll (deutlich besser mit)

| # | Ticket | Warum |
|---|---|---|
| N3 | **Neu: Platzhalter in den gezeigten Ansichten ausblenden oder füllen.** Betroffen: Lagebild mit 4 KPIs „Noch nicht verfügbar“ und „Strategische Empfehlungen folgen“, Cockpit mit „Nächste beste Aktionen folgen“ | Der erste Eindruck bei 1.1 und 2.1 |
| #192 | Der Dealer kann einen Lead aus der Mitteilung öffnen | Macht 4.1 zu einem echten Klick statt eines Umwegs |
| #184 | Karte größer, Vollbildmodus | Lesbarkeit auf dem Beamer, die Karte ist der Star der Demo |
| #181 | Dealer sieht abgeschlossene Touren | Optionaler Moment „Transparenz über Team-Aktivität“ in Akt 4 |

### Umschiffen (nicht in der Story, nicht zeigen)

| Ticket | Thema | Umgang |
|---|---|---|
| #180 | Navigation in der Besuchstour | Kein Zurück-Button: Der Driver klickt linear und sicher. Nicht blockierend |
| #194 | Eine zentrale Karte | Großer Umbau. Kommt er vor der Demo, wird der Klickpfad angepasst |
| #176, #177 | Tour-Layout, Routenplan | „Anfahrt“ ist Luftlinie, keine Route zeigen |
| #182, #183 | Tourhistorie, Protokolldetails | Nicht Teil der Story |
| #185, #186, #187, #188, #189 | Kartenebenen, LLM-Potenziale, Marktprofil, gespeicherte Ansichten, MCP | Nicht zeigen, höchstens als Ausblick in #195 |
| #191, #193 | Mitteilungen konsolidieren, gelesen/ungelesen | Nicht nötig |
| #165 | Lead-Export als CSV | Nur als API ohne Button, höchstens im Ausblick erwähnen |

---

## 9. Probedurchlauf

Ein Akzeptanzkriterium von #196 ist mindestens ein vollständiger Durchlauf **auf der Zielumgebung** (`terramax.winfprojekt.de`), nach N1, N2 und #190.

**Checkliste vor jedem Durchlauf:**
- [ ] Reset-Skript gelaufen (Abschnitt 6), Glocke kontrolliert
- [ ] Beide Profile eingeloggt, Zoom 125 %, Mikrofon freigegeben
- [ ] `visitenkarte-hahn.jpg` liegt bereit, Spickzettel mit [X]-Werten
- [ ] Plan-B-Folien und Video auf dem Laptop

**Zeitnahme:**

| Akt | Soll | Probe 1 | Probe 2 | Probleme |
|---|---|---|---|---|
| Einstieg | 0:20 | | | |
| 1 Markt | 2:00 | | | |
| 2 Montag | 3:30 | | | |
| 3 Lead | 1:30 | | | |
| 4 Entscheidung | 2:20 | | | |
| Abschluss | 0:20 | | | |
| **Summe** | **10:00** | | | |

Bei der letzten fehlerfreien Probe den Bildschirm aufnehmen. Das ist das Video für Plan B.

---

## 10. Offene Entscheidungen fürs Team

1. **Judge** auf dem Server einschalten (E1)? Wer setzt die Variable in Portainer?
2. **Dauer:** Wie lang ist die Präsentation insgesamt, und bleiben 10 Minuten für die Demo?
3. **Besetzung:** Wer ist A, wer B, wer Driver?
4. **Namen:** Demo-User und Händler auf Persona-Namen umbenennen oder „Dana Dealer“ und „Sam Sales“ lassen?
5. **Zielumgebung:** Server oder lokaler Stack als Plan A? Empfehlung: Server, mit dem lokalen Stack als Plan B.
6. **Stakeholder-Check:** Story kurz mit Yurii bzw. John Deere spiegeln. Ist die Standortfrage im Waldviertel plausibel?

---

## Abgleich mit den Akzeptanzkriterien von #196

| Kriterium | Wo | Stand |
|---|---|---|
| Demo-Story als Drehbuch dokumentiert (Schritte, Klickpfad, Sprechtext, Dauer) | Abschnitte 1 und 3 | Entwurf steht |
| Demo-Daten vorbereitet und vor der Präsentation zurücksetzbar | Abschnitte 5 und 6 | Konzept steht, Umsetzung offen (N1) |
| Beide Rollen und die gesamte Journey, mit Business Value je Schritt | Abschnitte 1 bis 3 | Entwurf steht |
| Liste der kritischen Tickets erstellt und priorisiert | Abschnitt 8 | Entwurf steht |
| Mindestens ein vollständiger Probedurchlauf auf der Zielumgebung | Abschnitt 9 | offen |

---

## Anhang A: Sprachnotiz Hof Gruber

Etwa 30 Sekunden, ruhig und deutlich sprechen. Das Datum vorab auf etwa 4 Wochen nach der Demo setzen.

> „Besuch bei Hof Gruber in Tulln, Gesprächspartner Herr Franz Gruber. Er will seinen alten Traktor ersetzen und interessiert sich für einen 6M mit Frontlader, Budget rund 120.000 Euro, Entscheidung bis Ende Februar. Nächster Schritt: Angebot für den 6M schicken und im Jänner eine Vorführung auf seinem Feld vereinbaren. Follow-up am [Datum]. Außerdem hat er mir die Visitenkarte seines Schwagers gegeben, Johann Hahn, Milchviehbetrieb bei Waidhofen an der Thaya. Der sucht einen neuen Händler, weil seine Werkstatt über eine Stunde entfernt ist.“

**Erwartetes Protokoll** (für Plan B zum Einfügen):
- **Gesprächspartner:** Franz Gruber
- **Ergebnis:** Interesse an 6M mit Frontlader als Ersatz für den alten Traktor, Budget ca. 120.000 €, Entscheidung bis Ende Februar
- **Nächste Schritte:** Angebot 6M schicken, Vorführung im Jänner vereinbaren; Kontakt zu Johann Hahn (Schwager, Waidhofen an der Thaya) aufnehmen
- **Follow-up:** [Datum]

## Anhang B: Requisite Visitenkarte

Ausgedruckt und als Foto `visitenkarte-hahn.jpg`. Deutlich als Demo kennzeichnen, die Adresse ist fiktiv:

```
Johann Hahn
Milchviehbetrieb Hahn
Feldweg 3 · 3830 Waidhofen an der Thaya
Tel. 0664 000 00 00 · johann.hahn@example.at
– Demo, fiktiv –
```

Die Telefonnummer ist ein Platzhalter, die E-Mail-Domain `example.at` ist reserviert. Vor der Demo prüfen, dass die Adresse geokodiert wird und der Pin außerhalb der 60-Minuten-Zone landet. Sonst einen anderen fiktiven Ort im nordwestlichen Waldviertel wählen.
