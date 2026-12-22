# Abschlusspräsentation TerraMax: Ablauf und Drehbuch

Stand 22.12.2026. Aufbau nach Markus' Feedback und dem Tafelbild vom 15.12.: **1. Motivation**, **2. Demo im Rollenspiel**, **3. Use Case und Business Value**, dahinter als **Backup** Architektur und BPMN. Grundlage der Demo ist der Ablauf „Von der Messe zum Kunden“ ([docs/user-stories.html](../user-stories.html)), Grundlage der Slides ist Lukas' Foliensatz `docs/abschlusspraesentation.html` auf `main`.

**Zu den Bildern:** Sie sind bis auf die zwei in 6.1 vom 15.12., also vor dem neuen Kartenmenü und der neuen Handy-Ansicht, und werden nach dem Probedurchlauf erneuert. Alle Betriebe und Personen sind fiktiv.

**Kennzeichnung** wie in [docs/user-research](../user-research/README.md): **[I]** belegt durch das Stakeholder-Interview, **[P]** belegt durch die Projektbeschreibung, **[A]** Annahme, noch zu prüfen. **[M]** Vorgabe von Markus vom 15.12.

---

## Kernbotschaft

> Aus einer Visitenkarte wird ein Kunde, und aus einem Kunden wird eine Entscheidung. Landwirt, Sales und Dealer erleben dieselbe Geschichte, und TerraMax verliert dabei nichts.

Die Demo zeigt **keine Feature-Liste**, sondern **eine Geschichte mit drei Personen**. Johann Hahn, Landwirt im Waldviertel, gibt auf der Messe seine Visitenkarte ab. Am Ende hat er einen neuen Traktor, und der Dealer prüft mit Zahlen, ob dort oben ein Servicestützpunkt fehlt.

```mermaid
flowchart LR
  A["① Messe<br/>Landwirt + Sales"] --> B["② Bewerten<br/>Dealer"]
  B --> C["③ Tour planen<br/>Sales"]
  C --> D["④ Hofbesuch<br/>Landwirt + Sales"]
  D --> E["⑤ Sprachnotiz<br/>Sales"]
  E --> F["⑥ Entscheidung<br/>Landwirt + Dealer"]
  F --> G["⑦ Marktlücken<br/>Dealer"]
  G --> H["⑧ Frühstück<br/>alle drei"]
  H -. Folgetour .-> C
```

---

## 1. Auf einen Blick

| Teil | Was | Wie | Dauer |
|---|---|---|---|
| 1 | Motivation | Titel und 3 Slides | 3:30 |
| 2 | Demo | Rollenspiel mit drei Personas, Bühnenbild auf dem Beamer, dazwischen live in der App | 16:20 |
| 3 | Use Case und Business Value | 6 Slides | 6:00 |
| | Fragen | | 4:10 |
| | **Zusammen** | | **30:00** |
| 4, 5 | Backup: Architektur, BPMN-Modelle | nur bei Fragen | – |

Grundlage sind rund 30 Minuten insgesamt (Erion, 15.12.). Die Zeiten je Szene sind geschätzt.

**Die Slides dazu** sind ein Entwurf und liegen nicht auf `main`, sondern auf dem Branch [`docs/196-abschlusspraesentation`](https://github.com/thi-projekte/terramax/tree/docs/196-abschlusspraesentation/docs/praesentation): `abschlusspraesentation-rollenspiel.html`. In der Sprecheransicht fehlt dort noch der Auftritt des Kollegen (6.1), es gilt dieses Drehbuch. Zu jeder Szene gibt es ein Bühnenbild, das steht, während gesprochen wird. Zum Klicken wechselt die Person am Mac in die App und danach mit einem Klick zum nächsten Bild.

**Die Szenen in Teil 2:**

| Szene | Wer spielt | Schritt im Ablauf | Dauer | Was das Publikum mitnimmt |
|---|---|---|---|---|
| Einstieg | alle drei | – | 0:40 | Wer ist wer, und worum geht es |
| 1 „Auf der Messe“ | alle drei | 01, 02 | 2:30 | Visitenkarte zu Lead in 30 Sekunden |
| 2 „Lohnt sich das?“ | Dealer, Sales | 03, 04 | 2:45 | Die Glocke meldet den Lead, der Dealer bewertet ihn kurz |
| 3 „Die Tour“ | Sales, Dealer | 05 | 1:30 | Lead und Kunde in einer Route, mit echten Fahrzeiten |
| 4 „Am Hof“ | Landwirt, Sales | 06 | 1:20 | Die Person steht im Mittelpunkt, nicht das Programm |
| 5 „20 Sekunden statt Bericht“ | Sales, Landwirt | 07 | 1:50 | Protokoll per Sprache, der Mensch bestätigt |
| 6 „Die Entscheidung“ | Landwirt, Dealer, Kollege | 08, 09 | 1:20 | Aus dem Lead wird ein Kunde |
| 7 „Bester Boden, und wir sind nicht da“ | Dealer, Sales | 10 | 3:10 | Alles, was die Karte kann: Lücken, Wettbewerb, Fahrzeit, Teststandort |
| 8 „Frühstück am Hof“ | alle drei | 11 | 1:15 | Der Kunde bleibt, der Kreis beginnt von vorn |
| **Summe** | | | **16:20** | |

**Kurzfassung (rund 10 Minuten)**, falls die Zeit knapp wird: Szene 1, aus Szene 2 nur 2.1, 2.2 und 2.4, dann Szene 5, 6 und 7. In Teil 3 dann nur U1, U2 und U5.

### Was vorher vorbereitet werden muss

| Was | Wofür | Stand 22.12. |
|---|---|---|
| Fünf Leute festlegen: Landwirt, Sales, Dealer, Kollege (nur Szene 6) und eine Person, die klickt | alle Szenen | offen |
| Dialoge üben (frei sprechen, nicht ablesen) | alle Szenen | offen |
| Visitenkarte Johann Hahn (Anhang B) | Szene 1 | Bild `visitenkarte-hahn.jpg` ist fertig. Offen: ausdrucken, als Bild aufs Handy und den Laptop kopieren, Scan mit KI auf dem Server testen |
| Demo-Daten auf dem Server und Reset-Skript (D1). Beide Kundendateien gleich ändern (Abschnitt 5) | alle Szenen | offen, ohne D1 schlägt der Tourvorschlag in Szene 3 „Testbetrieb xx (fiktiv)“ vor |
| Neues Kartenmenü und Handy-Ansicht auf dem Server | alle Szenen | **erledigt**, seit 22.12. läuft dort Frontend 0.4.0. Offen: neue process-engine (D2) |
| Letztes gemeinsames Release, danach Freeze (D6) | alle Szenen | offen. Die Ansicht **Touren** für Szene 6 (#181, #182) liegt auf `main`, ist aber noch in keinem Release |
| Klickpfade im neuen Kartenmenü prüfen | Szene 2 und 7 | offen |
| Echtes Handy testen: anmelden, Kamera, Mikrofon, Bild auf den Beamer spiegeln (Abschnitt 4) | Szene 1, 4, 5, 8 | offen, bisher nur im Browser in Handygröße geprüft |
| Sprachnotiz üben, Follow-up-Datum einsetzen (Anhang A) | Szene 5 | offen |
| Spickzettel mit Kartenpunkten und Werten ausdrucken | Szene 2 und 7 | Werte stehen in 2.2 und 7.3, Ausdruck offen |
| Zwei Browser-Profile einrichten, anmelden, Mikrofon freigeben (Abschnitt 4) | alle Szenen | offen |
| Plan-B-Video auf dem Laptop (Abschnitt 7) | Notfall | Bildschirmfotos stecken schon in der Präsentation (Taste B), das Video ist offen |
| Slides mit Bühnenbildern, Motivation, Use Case, Aufwand, Backup | alle Teile | **erledigt** als Entwurf: `abschlusspraesentation-rollenspiel.html`. Offen: mit Lukas zusammenführen |
| Yuriis Funktion, Österreich-Gründe, Teamgröße und Stunden ergänzen | U1, U5 | offen |
| Zeiten messen: Bericht von Hand gegen Sprachnotiz | U3 | offen |
| Probedurchlauf auf dem Server (Abschnitt 9) | alle Szenen | offen |

### Was die App aus dem Ablauf schon kann

Nur zeigen, was geht. Den Rest sagen die Rollen mündlich oder er kommt als Ausblick.

| Schritt | Wer | In der App | So spielen wir es |
|---|---|---|---|
| 01 Messe besuchen | Landwirt | nicht nötig | Dialog mit gedruckter Visitenkarte |
| 02 Lead erfassen | Sales | geht, Scan mit KI noch nicht getestet | live, Szene 1 |
| 03 Lead auf der Karte bewerten | Dealer | geht | live, Szene 2 |
| 04 Qualifizieren | Dealer | geht | live, Szene 2 |
| 04 An Sales zuweisen | Dealer | **fehlt**, „+ Aufgabe zuweisen“ ist ausgegraut | Stefan fragt Thomas direkt |
| 04 KI-Empfehlung, welche Maschine passt | Dealer | **nur je Region**, aus Modelldaten, nicht je Betrieb und nicht von einer KI | Produktempfehlung der Region zeigen und auch so nennen |
| 05 Tour planen | Sales | geht | live, Szene 3 |
| 06 Hof besuchen | Sales, Landwirt | teilweise: Name, Ort, Status, letzter Besuch | am Handy, dann Dialog |
| 07 Sprachnotiz und Protokoll | Sales | geht, KI-Entwurf noch nicht getestet | live am Handy, Szene 5 |
| 08 Landwirt entscheidet | Landwirt | nicht nötig | Telefonat |
| 09 Kunde oder verloren, mit Grund | Dealer | geht | nur „Kunde“, Szene 6. „Verloren“ zeigen wir nicht [M] |
| 10 Abschlussquote je Messe und Region | Dealer | **fehlt** | nicht zeigen, Ausblick |
| 10 Reicht das Standortnetz? | Dealer | geht | live, Szene 7 |
| 11 Folgetour und Hinweise | Sales | geht | live, Szene 8 |
| 11 Feldtag, Gebiet anpassen | Dealer | **fehlt** | nicht zeigen |

---

## 2. Personas und Ausgangslage

### Johann Hahn, Landwirt

Milchviehbetrieb bei Waidhofen an der Thaya, rund 35 Kühe, viel Grünland. Frei erfunden [A].

- **Will:** einen Traktor mit Frontlader für den Stall
- **Sorge:** Die Werkstatt ist über eine Stunde entfernt. Wenn der Traktor steht, steht der Betrieb
- **Benutzt TerraMax nicht.** Er merkt nur, dass niemand ihn vergisst und keiner zweimal dasselbe fragt

### Thomas Wallner, Sales Professional

Außendienst bei einem John-Deere-Händler in St. Pölten. Name aus dem Vision-Prototyp ([docs/vision](../vision/)), Details [A].

- **Ziel:** mehr gute Besuche pro Woche, keine vergessenen Folgetermine [A]
- **Pain Points:** abends Besuchsberichte tippen, Visitenkarten in der Jackentasche, Tourplanung nach Gefühl [A]

### Stefan Berger, Dealer Principal

Geschäftsführer desselben Händlers [I]. Name und Details sind Annahmen [A], Persona aus [docs/user-research](../user-research/README.md).

- **Ziel:** Standort für eine neue Niederlassung festlegen, wenn John Deere es fordert oder die Werkstatt ausgelastet ist [I]
- **Servicestandard:** kein Kunde mehr als eine Stunde Fahrzeit vom Standort entfernt [I]
- **Pain Point:** Das CRM kennt nur bekannte Kunden [I]
- **Erwartung:** Entscheidungshilfe mit Begründung und Datenquelle statt eines weiteren KPI-Dashboards [I]

### Händler und Demo-Zugänge

| Story | Im System | Login |
|---|---|---|
| Händler von Stefan und Thomas | `D-100`, „Testhändler (fiktiv)“, St. Pölten (`test_dealers.geojson`) | – |
| Stefan Berger | Anzeigename „Dana Dealer“, Rolle `dealer_principal`, `dealer_id = D-100` | `dealer` |
| Thomas Wallner | Anzeigename „Sam Sales“, Rolle `sales_professional`, `dealer_id = D-100` | `sales` |
| Johann Hahn | kein Login, entsteht live als Lead | – |

Auf dem Bildschirm stehen „Dana Dealer“ und „Sam Sales“. Damit Rolle und Bildschirm übereinstimmen, die Anzeigenamen im Server-Keycloak ändern oder die Rollen im Spiel so nennen (Entscheidung in Abschnitt 10).

---

## Teil 1: Motivation (Slides, 3:30)

Drei kurze Slides, keine Technik. TerraMax ist nicht auf den ersten Blick zu verstehen. Deshalb weiß das Publikum danach, welches Problem wir lösen und wie man die Karte liest.

| Slide | Botschaft | Inhalt | Dauer |
|---|---|---|---|
| Titel | Begrüßung | Wer wir sind, was jetzt kommt | 0:15 |
| M1 | **Drei Welten, die zu wenig voneinander wissen** | John Deere – Händler – Landwirt. John Deere sieht kaum, was bei den Händlern passiert, der Händler kaum, was der Außendienst macht [M]. Das CRM kennt nur Betriebe, die schon Kunde sind [I] | 0:50 |
| M2 | **Vier Fragen, auf die heute niemand eine Antwort hat** | Wohin fahre ich morgen? Was wächst dort? Wen kennen wir noch nicht? Wo fehlt eine Werkstatt? [M] | 0:50 |
| M3 | **TerraMax: eine Karte für alle drei** | So liest man die Karte: ein Sechseck ist ein Stück Land von rund 36 km². Österreich besteht aus 2.375 davon | 1:35 |

> „John Deere baut die Maschinen, der Händler verkauft sie, der Landwirt braucht sie. Aber die drei wissen zu wenig voneinander. Wohin fahre ich morgen? Wen kenne ich noch gar nicht? TerraMax legt ganz Österreich in Sechsecke und sagt zu jedem: Was wächst hier, wer ist hier, und wie weit ist die nächste Werkstatt? Wie das im Alltag aussieht, zeigen Ihnen jetzt drei Personen.“

**Achtung:** Falls John Deere im Publikum sitzt: das Problem als gemeinsame Lücke erzählen, nicht als Vorwurf.

---

## 3. Teil 2: Demo im Rollenspiel (Drehbuch)

Format je Schritt:
- **Klickpfad:** was am Laptop oder Handy geklickt wird
- **Dialog:** was die Rollen sagen. „(zum Publikum)“ heißt: nach vorne sprechen
- **Nutzen:** Stichwort für Teil 3. Im Rollenspiel **nicht** aussprechen, dort spricht die Geschichte für sich
- **Achtung:** Stolperfallen

Ort und Zeit jeder Szene stehen auf dem Bühnenbild. So versteht das Publikum die Zeitsprünge, obwohl die App immer das heutige Datum zeigt.

### Einstieg (0:40)

**Dialog:**

> **Johann:** „Servus. Johann Hahn, Milchbauer im Waldviertel. Mein Traktor ist alt, und meine Werkstatt ist weit weg.“
>
> **Thomas:** „Thomas Wallner, Außendienst bei einem John-Deere-Händler in St. Pölten. Ich bin der, der zu den Höfen fährt.“
>
> **Stefan:** „Stefan Berger. Mir gehört der Betrieb. Ich muss entscheiden, wohin wir fahren und wo wir die nächste Werkstatt bauen.“
>
> **Johann:** „Und angefangen hat alles auf der Messe.“

### Szene 1: „Auf der Messe“ (alle drei, 2:30)

*Samstag, Wieselburger Messe. Johann bleibt am Stand stehen, Thomas spricht ihn an. Nach Johanns Abgang kommt Stefan mit zwei Kaffee dazu.*

**1.1 Visitenkarte erfassen**

**Dialog:**

> **Johann:** „Schöner Traktor. So einen mit Frontlader könnte ich für den Stall brauchen.“
>
> **Thomas:** „Grüß Gott! Was fahren Sie denn im Moment?“
>
> **Johann:** „Einen alten. Und wenn der steht, steht bei mir alles. Bis zur Werkstatt brauche ich über eine Stunde.“
>
> **Thomas:** „Wo ist denn Ihr Hof?“
>
> **Johann:** „Bei Waidhofen an der Thaya. Hier, meine Karte. Aber ganz ehrlich: Ich habe schon auf drei Messen Karten hergegeben. Gemeldet hat sich nie jemand.“
>
> **Thomas:** „Ich melde mich. Versprochen.“
>
> **Stefan (kommt mit Kaffee):** „Und, wie läuft es? Wieder die ganze Jackentasche voller Visitenkarten?“
>
> **Thomas:** „Nur eine. Und die ist gleich erfasst.“
>
> **Stefan:** „Jetzt, am Stand? Wie geht das denn?“
>
> **Thomas (nimmt das Handy):** „Schau her. Ich mache ein Foto. Die KI liest Name, Betrieb und Ort. Ich schaue drüber und schreibe dazu, was er sucht. Speichern.“
>
> **Stefan:** „Das war alles? Und was habe ich davon?“
>
> **Thomas:** „Das siehst du, sobald du wieder im Büro bist.“

- **Klickpfad** (am Handy, gespiegelt auf den Beamer):
  1. Oben auf das violette **+**. Bei **Messe / Veranstaltung** „Wieselburger Messe“ eintragen.
  2. **Visitenkarte scannen** und Johanns Karte fotografieren. Zur Sicherheit liegt `visitenkarte-hahn.jpg` in der Galerie ([Anhang B](#anhang-b-requisite-visitenkarte)).
  3. Den Entwurf prüfen. Kommentar: „Sucht Traktor mit Frontlader für den Stall. Aktuelle Werkstatt zu weit weg.“
  4. **Lead speichern**.
- **Nutzen:** Kein Kontakt geht verloren, Erfassung in 30 Sekunden [A]. Der Lead ist sofort beim Händler und nicht erst im Wochenmeeting.
- **Achtung:**
  - **Nur dieser Weg** (über den speech-service) löst die Mitteilung an den Dealer aus (#190).
  - **Keine Straße auf die Visitenkarte schreiben.** Mit „Feldweg 3“ landete der Pin im Test in Waidhofen in Bayern, weil die Adresssuche Österreich und Deutschland abdeckt und den ersten Treffer nimmt. Mit „3830 Waidhofen an der Thaya“ sitzt er richtig.
  - Nach dem Scan kontrollieren, ob „Wieselburger Messe“ noch im Feld steht.

![Interessent erfassen](bilder/1-1-lead.jpg)

*1.1 Johann Hahn als Interessent (hier von Hand ausgefüllt, in der Demo liest die KI die Visitenkarte).*

### Szene 2: „Lohnt sich das?“ (Dealer und Sales, 2:45)

*Montag früh, im Büro. Stefan setzt sich an den Schreibtisch. Fenster „Dealer“ nach vorne holen, es ist seit dem Start offen.*

**2.1 Die Glocke meldet sich (0:30)**

**Dialog:**

> **Stefan:** „So. Montag, Kaffee, und da leuchtet schon meine Glocke. Ein neuer Lead von der Messe: Johann Hahn, Milchviehbetrieb in Waidhofen.“
>
> **Stefan (ruft):** „Thomas, kommst du mal rein?“
>
> **Thomas (kommt ins Büro):** „Morgen! Ah, du hast den Hahn schon gefunden.“

- **Klickpfad:** Auf die **Glocke** klicken, den Eintrag unter **Neue Leads** zeigen. Noch nicht auf „Lead öffnen“ klicken.
- **Nutzen:** Der Dealer weiß sofort, was im Vertrieb passiert.
- **Achtung:**
  - #190 ist im Code behoben (PR 209): Neue Leads erscheinen live, ohne Neuladen. Das neue Frontend läuft auf dem Server. Ob dort auch der neue notification-service (0.1.2) läuft, ist **nicht geprüft**. Im Probedurchlauf testen.
  - Das Fenster muss vorher in der Ansicht **Dealer Principal** stehen.

![Signale aus dem Vertrieb](bilder/2-1-signale.jpg)

*2.1 Die Mitteilung im Lagebild, mit Name der Messe. Die Glocke zeigt dieselben Angaben, ein Bild davon fehlt noch.*

**2.2 Den Lead auf der Karte bewerten (1:05)**

**Dialog:**

> **Stefan:** „Der sitzt ja ganz oben im Waldviertel. Lohnt sich das überhaupt?“
>
> **Thomas:** „Frag nicht mich. Frag die Karte.“
>
> **Stefan:** „Also. Jedes Sechseck ist ein Stück Land, und die Farbe zeigt, wie viel Potenzial drinsteckt. Beim Hahn: 60 von 100, das ist hoch. Und wie viele Kunden haben wir dort? Keinen einzigen.“
>
> **Thomas:** „Und der nächste John-Deere-Händler?“
>
> **Stefan:** „68 Kilometer weg. Dann stimmt das mit seiner Werkstatt.“

- **Klickpfad:** **Strategische Karte**, im Kartenmenü **Ebenen** die Leads einschalten, unter **Analyse** das Marktpotenzial wählen. Zum Waldviertel zoomen, den Pin bei Waidhofen an der Thaya zeigen. Dann **neben** den Pin in dieselbe Zelle klicken.
- **Spickzettel** (Zelle `861e33ab7ffffff`):

| Wert | Anzeige auf dem Server |
|---|---|
| Marktpotenzial | 60,2 von 100, „Hohes Potenzial“ |
| Bekannte Kunden in der Zelle | keine |
| Agrarfläche | 2.128 ha |
| Nächster John-Deere-Händler | 68 km |
| Konfidenz | niedrig, Modell- und Testdaten |

- **Nutzen:** Der Dealer bewertet einen einzelnen Lead mit denselben Daten wie den ganzen Markt.
- **Achtung:** Hier nur kurz bewerten. Alles andere, was die Karte kann, kommt in Szene 7 [M]. Die Nachbarzelle hat 59,9 Punkte und heißt dort „Mittleres Potenzial“. Den Klick üben. Die Konfidenz „niedrig“ offen ansprechen, das passt zur Erwartung „Begründung statt Orakel“ [I].
- **Achtung, nächstes Release:** Die Werte im Spickzettel stammen vom 15.12. „Bekannte Kunden in der Zelle“ liest `kunden.geojson`. Seit Frontend 0.4.0 lässt sich das Marktraster ein- und ausblenden (#222), und ein Klick auf einen Pin öffnet nur noch dessen Fenster. Nach dem Datenumbau (D1) und dem letzten Release (D6) Klickpfad und Werte neu ablesen. Zur Entfernung: Die App zeigt 68 km, nachgerechnet sind es je nach Punkt 68 bis 69 km Luftlinie bis Herzogenburg. Immer den Wert vom Bildschirm sagen.

![Lead auf der Karte](bilder/2-2-pin.jpg) ![Marktpotenzial am Hof](bilder/2-2-potenzial.jpg)

*2.2 Links orange die Leads, oben Johann Hahn, unten Familie Wimmer (lokal). Rechts das Marktpotenzial in der Zelle von Hof Hahn (Server).*

**2.3 Welche Maschine passt? (0:35)**

**Dialog:**

> **Thomas:** „Und was nehme ich ihm mit? Den ganzen Katalog?“
>
> **Stefan:** „Für seine Gegend nennt das Modell den 5M. Grünland, Viehhaltung, da ist die Zielgruppe am größten. Das ist eine Schätzung für die Region, nicht für ihn persönlich.“
>
> **Thomas:** „Passt trotzdem. Er sucht einen für den Stall.“

- **Klickpfad:** **Regionales Marktprofil anzeigen**, **John-Deere-Produktempfehlungen** aufklappen, **Vertriebsstrategie** auf **Größte Zielgruppe** stellen.
- **Nutzen:** Der Außendienst fährt mit einer Idee los, nicht mit einem Katalog.
- **Achtung:**
  - Ohne die Umstellung auf „Größte Zielgruppe“ steht der 6R oben. Der ist für Ackerbau gedacht und passt nicht zur Geschichte.
  - Das ist **keine KI-Empfehlung für Johann Hahn**. Die Werte kommen aus einem synthetischen Modell für die Region. Nicht anders darstellen.
  - Seit 0.3.2 sieht das Marktprofil anders aus als auf dem Bild (#187). Klickpfad neu prüfen. Die Empfehlung muss sitzen, darauf baut die ganze Geschichte auf [M].

![Produktempfehlung](bilder/2-3-produkt.jpg)

*2.3 Der 5M mit der größten modellierten Zielgruppe: 19 synthetische Betriebe, 38,78 Prozent.*

**2.4 Qualifizieren und übergeben (0:35)**

**Dialog:**

> **Stefan:** „Gut, dann lohnt sich ein Besuch. Ich stelle ihn auf Qualifiziert. Fährst du hin?“
>
> **Thomas:** „Gleich morgen. Ich habe es ihm versprochen.“

- **Klickpfad:** **Glocke**, beim Lead **Lead öffnen**, dann **Qualifizieren**.
- **Nutzen:** Eine klare Entscheidung je Lead statt einer Liste, die niemand pflegt.
- **Achtung:**
  - „Lead öffnen“ stellt das Fenster auf die Ansicht **Sales Professional** um. Deshalb kommt dieser Schritt nach der Karte. Das Fenster bleibt danach so stehen. Vor Szene 6 wieder auf **Dealer Principal** umschalten.
  - Zuweisen geht in der App noch nicht, deshalb fragt Stefan direkt.
  - #192 ist noch offen. „Lead öffnen“ hat lokal funktioniert, auf dem Server im Probedurchlauf prüfen. Sonst den Lead über **Leads** öffnen.

![Qualifizierter Lead](bilder/2-4-qualifiziert.jpg)

*2.4 Johann Hahn ist jetzt „Qualifiziert“. Rechts Adresse, Messe und Kommentar.*

### Szene 3: „Die Tour“ (Sales und Dealer, 1:30)

*Dienstag, halb acht, vor dem Betrieb. Thomas will los, Stefan kommt gerade an. Fenster „Sales“ am Laptop, weil die Karte groß sein soll.*

**3.1 Tour auf der Karte planen**

**Dialog:**

> **Stefan:** „Morgen! Du fährst jetzt eineinhalb Stunden für einen einzigen Betrieb?“
>
> **Thomas:** „Sicher nicht. TerraMax schlägt mir für heute fünf Betriebe vor, jeden mit Begründung. Den Hahn nehme ich dazu.“
>
> **Stefan:** „Und die anderen?“
>
> **Thomas:** „Liegen heute in der falschen Richtung. Nur der Biohof Winkler liegt auf dem Weg, und dort war noch nie jemand von uns.“
>
> **Stefan:** „Und wie lange bist du unterwegs?“
>
> **Thomas:** „Zwei Höfe, dreieinhalb Stunden Fahrt. Schau auf die erste Strecke: eine Stunde neununddreißig bis zum Hahn. So lange fährt auch er, wenn er zu uns in die Werkstatt muss.“
>
> **Stefan:** „Das ist zu weit. Das merke ich mir. Fahr los!“

- **Klickpfad:**
  1. **Besuchstour** öffnen, den heutigen **Tag der Tour** wählen, **Tour starten**.
  2. **+ Lead hinzufügen**, bei **Milchviehbetrieb Hahn** auf **+**.
  3. Mit **✕** alle Kunden bis auf **Biohof Winkler** entfernen.
  4. Johann Hahn mit **↑** auf Platz 1 setzen.
  5. Die Route auf der Karte zeigen, dann **Plan und Route bestätigen**.
- **Nutzen:** Tourplanung in unter einer Minute statt manueller Auswahl [A: im Probedurchlauf mit „wie lange dauert das heute?“ vergleichen].
- **Achtung:**
  - Eine Tour braucht mindestens zwei Kunden. Deshalb zuerst den Lead hinzufügen, dann entfernen.
  - Während der Tour **keine** Reihenfolge mehr ändern, solange auf dem Server noch die process-engine 0.2.1 läuft (D2). Vor dem Bestätigen ist das kein Problem.
  - Ohne Judge auf dem Server steht bei den Vorschlägen „Noch nicht unabhängig bewertet“ (E1), so wie im Bild.

![Vorschlag](bilder/3-1-vorschlag.jpg) ![Plan mit zwei Höfen](bilder/3-1-plan.jpg)

![Route](bilder/3-1-route.jpg)

*3.1 Oben links der Vorschlag mit fünf Betrieben, rechts der fertige Plan. Unten die Route: 1 h 39 min bis Hof Hahn, insgesamt 3 h 29 min und 212 km.*

### Szene 4: „Am Hof“ (Landwirt und Sales, 1:20)

*Am selben Vormittag, bei Waidhofen an der Thaya. Johann und Thomas geben sich die Hand. Ab hier läuft alles am Handy, gespiegelt auf den Beamer.*

**4.1 Das Gespräch**

**Dialog:**

> **Johann:** „Sie sind ja wirklich gekommen!“
>
> **Thomas:** „Versprochen ist versprochen. Grüß Gott, Herr Hahn. Sie suchen etwas mit Frontlader für den Stall, oder?“
>
> **Johann:** „Dass Sie das noch wissen! Ja. 35 Kühe, viel Grünland, und der alte Traktor schafft das nicht mehr.“
>
> **Thomas:** „Dann würde ich mir den 5M anschauen, mit Frontlader.“
>
> **Johann:** „Rund 90.000 Euro hätte ich eingeplant. Aber eins muss klar sein: Wenn er steht, brauche ich schnell jemanden.“
>
> **Thomas:** „Das nehme ich mit. Sie bekommen ein Angebot, und wir machen eine Vorführung hier am Hof.“

- **Klickpfad** (Handy): Seite neu laden, die Tour vom Laptop läuft hier weiter. Vor dem Dialog **Besuch vorbereiten** kurz zeigen, dann **Besuch beginnen**. Danach nichts mehr anklicken.
- **Nutzen:** Der Landwirt muss nichts zweimal erzählen. Das ist der Nutzen, den er selbst spürt.
- **Achtung:** Beim Vorbereiten zeigt die App Name, Ort, Status und letzten Besuch. Der Kommentar von der Messe steht dort nicht, den sieht man nur beim Lead. Das Budget ist eine Annahme [A].

![Besuch vorbereiten](bilder/4-1-vorbereiten.jpg)

*4.1 Die Kurzinfo zum Hof in Handygröße, hier beim Nachlesen.*

### Szene 5: „20 Sekunden statt Bericht“ (Sales und Landwirt, 1:50)

*Direkt danach. Thomas sitzt auf einem Stuhl, das ist das Auto. Johann klopft an die Scheibe.*

**5.1 Sprachnotiz und Protokoll**

**Dialog:**

> **Johann (klopft):** „Ist noch was? Sie fahren ja gar nicht.“
>
> **Thomas:** „Gleich. Ich mache nur noch mein Protokoll.“
>
> **Johann:** „Jetzt? Im Auto?“
>
> **Thomas:** „Früher habe ich das abends am Küchentisch getippt. Da war die Hälfte schon vergessen. Jetzt rede ich einfach.“
>
> **Thomas:** *spricht die Sprachnotiz aus [Anhang A](#anhang-a-sprachnotiz-hof-hahn)*
>
> **Johann:** „Und das schreibt das Ding jetzt alles auf?“
>
> **Thomas:** „Es macht einen Entwurf: mit wem ich geredet habe, worüber, was als Nächstes kommt. Ich lese es durch. Erst wenn ich bestätige, wird gespeichert.“
>
> **Johann:** „Steht die Werkstatt auch drin?“
>
> **Thomas:** „Steht drin.“

- **Klickpfad:**
  1. **Besuch abschließen**, dann **Aufnahme starten**.
  2. Nach der Sprachnotiz **Aufnahme beenden**, **Protokoll erstellen** und warten, bis „KI erstellt den Entwurf …“ fertig ist.
  3. Die Felder zeigen, dann **Protokoll bestätigen**.
- **Nutzen:** etwa 1 bis 2 Minuten statt 10 bis 15 Minuten Nacharbeit je Besuch [A].
- **Achtung:**
  - Nach **Aufnahme starten** kann es ein paar Sekunden dauern: erst sprechen, wenn „Aufnahme läuft“ dasteht. Die Aufnahme ist auf 2:00 begrenzt.
  - Plan B ist **Ohne Sprachnotiz weiter**: Das Protokoll aus Anhang A einfügen. Dieser Weg ist am 15.12. lokal getestet.
  - Die Handy-Ansicht ist seit PR 215 sauber: Jeder Schritt passt auf einen Bildschirm (am 15.12. im Browser in Handygröße geprüft). Am 22.12. sind alle Sales-Seiten bei 394 px Breite nachgeprüft: Protokolle springen zu den Details, die Tourroute zeigt die ganze Route, die Tourhistorie zeigt die 5 neuesten Touren, Tippflächen sind mindestens 40 px groß (Branch `fix/196-handy-demo`). Sprachnotiz und Protokoll prüfen wurden dabei nicht getestet. Auf einem **echten** Handy hat es noch niemand getestet.
  - Klappt das Spiegeln nicht, denselben Schritt im Laptop-Fenster „Sales“ zeigen.

![Aufnahme läuft](bilder/5-1-aufnahme.jpg) ![Protokoll](bilder/5-1-protokoll.jpg)

*5.1 Links läuft die Aufnahme, rechts das Protokoll in Handygröße (hier von Hand ausgefüllt).*

### Szene 6: „Die Entscheidung“ (Landwirt, Dealer und Kollege, 1:20)

*Noch am selben Abend, Stefan sitzt im Büro. Solange das Bühnenbild steht, setzt sich der Kollege an den Mac und schaltet im Fenster „Dealer“ oben links auf „Dealer Principal“ um.*

**6.1 Die Tour ist schon da (0:20)**

**Dialog:**

> **Kollege (kommt ins Büro):** „Stefan, die Tour von Thomas ist schon drin, der Besuch beim Hahn ist dokumentiert.“
>
> **Stefan:** „Zeig mal.“
>
> **Kollege (klickt):** „5M mit Frontlader, Sorge ist die Werkstatt, Follow-up nächste Woche.“
>
> **Stefan:** „Gut, dann weiß ich Bescheid, wenn er anruft.“

- **Klickpfad (der Kollege klickt):**
  1. **Touren** öffnen, den Filter auf **Alle Status** stellen und Thomas' Tour von heute anklicken. Links steht die Liste, rechts die Route und die Halte.
  2. Rechts **nach unten scrollen**, die Tourdetails liegen unter der Route. Beim Halt **Milchviehbetrieb Hahn** auf „dokumentiert“, das Ergebnis und das Follow-up zeigen. Das ist die Sprachnotiz aus Szene 5.
- **Nutzen:** Der Dealer sieht ohne Nachfrage, was sein Verkäufer draußen gemacht hat (#181, #182).
- **Achtung:**
  - **Noch nicht auf dem Server.** Die Ansicht **Touren** kommt erst mit dem nächsten Release (D6). Der ganze Weg aus 6.1 und 6.2 ist am 22.12. lokal geklickt.
  - Ohne **Alle Status** fehlt die Tour in der Liste: Sie läuft noch, weil der Biohof Winkler offen ist. Deshalb auch nicht „beide Höfe“ sagen.
  - War **Touren** schon offen, einmal **Aktualisieren** drücken, sonst fehlt der Besuch.
  - **Ersatzweg**, falls **Touren** fehlt: Seite neu laden, unter **Leads** die Zeile **Milchviehbetrieb Hahn** anklicken und das Besuchsprotokoll dort zeigen. Ohne Neuladen fehlt es.

![Touren](bilder/6-1-touren.jpg) ![Tourdetails](bilder/6-1-tourprotokoll.jpg)

*6.1 Links die Liste mit der Route, rechts die Tourdetails nach dem Scrollen (lokal, noch mit Testdaten statt Biohof Winkler).*

**6.2 Aus dem Lead wird ein Kunde (1:00)**

*Das Telefon klingelt. Der Kollege geht, während des Gesprächs übernimmt Person D wieder den Mac.*

**Dialog:**

> **Johann (am Telefon):** „Herr Berger? Hahn hier. Ihr Herr Wallner war heute da.“
>
> **Stefan:** „Ich weiß, ich habe seine Tour und sein Protokoll vor mir. 5M mit Frontlader, und Ihre Sorge ist die Werkstatt.“
>
> **Johann:** „Das wissen Sie schon alles? Dann machen wir es kurz: Ich nehme ihn. Aber ich verlasse mich darauf, dass jemand kommt, wenn er steht.“
>
> **Stefan:** „Darauf können Sie sich verlassen. Willkommen bei uns, Herr Hahn.“
>
> **Stefan (legt auf, klickt):** „Und aus dem Lead wird ein Kunde.“

- **Klickpfad:** Nach dem Auflegen in den Tourdetails auf den Namen **Milchviehbetrieb Hahn** klicken, der Lead öffnet sich. Dann **Zum Kunden machen** und **Ja, zum Kunden machen**.
- **Nutzen:** Der Weg vom ersten Kontakt bis zum Abschluss ist lückenlos nachvollziehbar.
- **Achtung:**
  - Der Klick auf den Namen stellt das Fenster auf **Sales Professional** um. Vor Szene 7 wieder zurückschalten.
  - **Verloren …** weder zeigen noch erwähnen. Wir erzählen eine Erfolgsgeschichte [M].
  - Der Schritt lässt sich in der App **nicht rückgängig machen**. Für die nächste Probe braucht es den Reset (D1).
  - Danach **nicht** auf der Karte nach Johann suchen und **nicht** die Ansicht „Lead-Quellen“ öffnen, siehe [Abschnitt 8](#bekannte-fehler-und-umgang-in-der-demo).

![Bestätigung](bilder/6-1-bestaetigen.jpg) ![Kunde](bilder/6-1-kunde.jpg)

*6.2 Links die Rückfrage mit dem Protokoll darunter, rechts Johann Hahn als Kunde.*

### Szene 7: „Bester Boden, und wir sind nicht da“ (Dealer und Sales, 3:10)

*Spät am Abend. Stefan sitzt noch vor der Karte, Thomas kommt von der Tour zurück. Im Fenster „Dealer“ oben links auf „Dealer Principal“ umschalten, die Strategische Karte öffnen, Vollbild einschalten.*

Das ist die große Kartenszene: Hier kommt alles hinein, was die Karte außer der Lead-Bewertung noch kann [M].

**7.1 Wo ist noch ein Johann? (1:10)**

**Dialog:**

> **Thomas:** „Du bist noch da?“
>
> **Stefan:** „Der Hahn hat gekauft.“
>
> **Thomas:** „Was, heute noch?“
>
> **Stefan:** „Ja. Aber ich habe ihm etwas versprochen: Wenn der Traktor steht, kommt jemand. Wie viele Johanns gibt es da oben eigentlich noch?“
>
> **Thomas:** „Frag die Karte: Wo sind Marktlücken?“
>
> **Stefan:** „Alles Weiße: viel Potenzial, und fast keine Kunden von uns. Da oben haben wir den Biohof Winkler und seit heute den Hahn, sonst nichts. Bester Boden, an jeder Ecke ein Hof, der irgendwann einen Traktor braucht. Und wir sind so gut wie nicht da.“
>
> **Thomas:** „Und wer ist da?“
>
> **Stefan:** „Das zeigt mir die nächste Frage: Wo ist der Wettbewerb?“

- **Klickpfad:** Im Kartenmenü **Ebenen** die Frage **Wo sind Marktlücken?** anklicken, kurz wirken lassen, zum Waldviertel zoomen. Dann **Wo ist der Wettbewerb?**. Wenn Zeit ist: unter **Analyse** eine Kultur wählen.
- **Nutzen:** Der Markt wird sichtbar, den kein CRM kennt [I].
- **Achtung:** Neu in 0.3.2 und **noch nicht geklickt**. Vorher prüfen, ob im Waldviertel wirklich Marktlücken liegen, sonst eine andere Region zeigen. Ein Bild fehlt noch.
- **Achtung, neu auf dem Server:** Seit Frontend 0.4.0 blendet die Vorlage **Wo sind Marktlücken?** zusätzlich das Marktraster ein (#222). Den Klickpfad neu prüfen. Die Marktlücken hängen an den Kunden in `kunden.geojson`, nach dem Datenumbau (D1) also neu ansehen.

**7.2 Wo halten wir unser Versprechen nicht? (0:55)**

**Dialog:**

> **Thomas:** „Und unser Versprechen? Höchstens eine Stunde bis zur Werkstatt?“
>
> **Stefan:** „Rechnen wir es nach. Blau ist alles, was in einer Stunde erreichbar ist. Der Rest ist zu weit weg: 1.179 Sechsecke in ganz Österreich, rund 1,2 Millionen Hektar. Und ein Teil davon liegt genau beim Hahn.“

- **Klickpfad:** Im Kartenmenü **Fahrzeit** öffnen, **Fahrzeitzonen auf Karte anzeigen** und **Versorgungslücken** anhaken, zum Waldviertel zoomen.
- **Achtung, noch nicht auf dem Server:** Auf der Strategischen Karte gibt es **Fahrzeit** erst mit PR #232 und dem nächsten Release (D6). Fehlt der Knopf, vor 7.2 links **Standortsimulation** öffnen und wieder ins Vollbild gehen.
- **Achtung:** Die Zahlen gelten für **ganz Österreich** und alle 16 John-Deere-Standorte (Beispieldaten), nicht nur für Stefans Betrieb. Bei der Meldung „Fahrzeitzonen nicht verfügbar – API/Token prüfen“ greift [Plan B](#7-plan-b).

![Fahrzeitabdeckung](bilder/7-1-fahrzeit.jpg)

*7.2 Fahrzeitabdeckung: 1.179 Zellen und 1.232.453 ha außerhalb von 60 Minuten, im Norden das Waldviertel. Stand 15.12., vor der Demo neu ablesen (siehe 7.3). Das Menü sieht seit 0.3.2 anders aus.*

**7.3 Was wäre, wenn? (1:05)**

**Dialog:**

> **Thomas:** „Und wenn wir dort oben einen Stützpunkt hätten?“
>
> **Stefan:** „Probieren wir es. Ein Klick. 86 Sechsecke weniger, rund 111.000 Hektar mehr in Reichweite.“
>
> **Thomas:** „Dann bauen wir!“
>
> **Stefan:** „Langsam. Das ist ein Hinweis, was wir prüfen sollten, keine Entscheidung. Aber damit gehe ich zu John Deere. Mit Zahlen, nicht mit Bauchgefühl.“

- **Klickpfad:** **Neuen Standort auf Karte setzen**, dann in die Karte zwischen Zwettl und Waidhofen an der Thaya klicken. Die Zahlen in derselben Box aktualisieren sich.
- **Nutzen:** Stefans Kernziel, die Standortentscheidung [I], bekommt eine nachvollziehbare Datenbasis.
- **Spickzettel** (Teststandort 48.7750, 15.2202):

| Wert, ganz Österreich | vorher | mit Teststandort | Unterschied |
|---|---|---|---|
| H3-Zellen außerhalb von 60 Minuten | 1.179 | 1.093 | −86 |
| Agrarfläche in diesen Zellen | 1.232.453 ha | 1.121.441 ha | −111.012 ha |
| Kunden außerhalb | 3 | 2 | −1 |

- **Achtung:** Die Zahlen vor der Demo auf dem Server neu ablesen und im Dialog anpassen. Beim lokalen Test am 22.12. waren es 1.175 und 1.087 statt 1.179 und 1.093 Zellen.
- **Achtung:** Ein anderer Klickpunkt gibt andere Werte. Den Punkt üben und im Zweifel die Zahlen vom Bildschirm ablesen. „Kunden außerhalb“ nicht ansprechen: Johann Hahn ist darin nicht enthalten, die Zahl kommt aus einer festen Kundendatei.

![Vorher](bilder/7-2-vorher.jpg) ![Mit Teststandort](bilder/7-2-nachher.jpg)

*7.3 Links vorher, rechts mit Teststandort (roter Pin).*

### Szene 8: „Frühstück am Hof“ (alle drei, 1:15)

*Eine Woche später, früh am Morgen bei Johann. Thomas hat eine Tüte vom Bäcker dabei, Stefan steht am Rand.*

**8.1 Der Kreis beginnt von vorn**

**Dialog:**

> **Thomas:** „Guten Morgen, Herr Hahn! Ich habe Frühstück mitgebracht. Danke für Ihr Vertrauen.“
>
> **Johann:** „Da sagt noch einer, Verkäufer sieht man nach der Unterschrift nie wieder. Setzen Sie sich! Mein Nachbar hat übrigens schon gefragt, wer Sie sind.“
>
> **Thomas:** „Dann brauche ich seine Visitenkarte.“
>
> **Thomas (schaut aufs Handy):** „Und meine nächsten Wege kenne ich auch schon: Folgetermin bei Agrar Huber. Und Familie Wimmer von der Messe hat noch niemand besucht.“
>
> **Stefan (zum Publikum):** „Und ich rede mit John Deere über einen Stützpunkt im Waldviertel. Von der Messe zum Kunden, und vom Kunden zur Entscheidung.“

- **Klickpfad** (Handy): oben auf die **Glocke** tippen, **Hinweise der Woche** offen lassen. Danach auf die erste Slide von Teil 3 wechseln.
- **Nutzen:** Kein Folgetermin und kein Messekontakt geht verloren (#131).
- **Achtung:** Die Liste wird **einmal pro Woche** erzeugt und dann eingefroren. Die Vorgeschichte muss geladen sein, **bevor** jemand die Glocke zum ersten Mal öffnet, siehe [Abschnitt 6](#6-vor-der-präsentation-zurücksetzen).

![Hinweise der Woche](bilder/8-1-glocke.jpg)

*8.1 Folgetermin bei Agrar Huber und der zweite Messekontakt, Familie Wimmer.*

Danach geht es ohne Pause mit Teil 3 weiter.

---

## Teil 3: Use Case und Business Value (Slides, 6:00)

Direkt nach dem Rollenspiel. Alle legen die Rollen ab und sprechen als Projektteam. Die Demo hat überzeugt, jetzt zeigen wir, was dahintersteht: Auftrag, Nutzen, Features und Aufwand.

| Slide | Inhalt | Dauer |
|---|---|---|
| U1 | Use Case: für wen, welche Anforderungen, warum Österreich | 1:10 |
| U2 | Business Value je Rolle | 1:20 |
| U3 | Zwei Zahlen: Zeitersparnis und Reichweite | 1:00 |
| U4 | Was wir gebaut haben | 0:45 |
| U5 | Was es gekostet hätte | 1:15 |
| U6 | Nächste Schritte und Schluss | 0:30 |
| **Summe** | | **6:00** |

> „Das war die Geschichte. Jetzt legen wir die Rollen ab und zeigen Ihnen, was dahintersteckt.“

### U1 Use Case (1:10)

| Frage | Antwort |
|---|---|
| Für wen entwickelt? | John Deere, Ansprechpartner Yurii, Produktmanager. Genaue Funktion und Abteilung ergänzen [M] |
| Wer nutzt es? | Dealer Principal und Sales Professional beim Händler [I] |
| Welche Anforderungen? | Überblick über das eigene Gebiet, bestehende Daten anbinden, Planung unterstützen [I] |
| Welches Problem? | Das CRM kennt nur bekannte Kunden, die Ein-Stunden-Regel ist nur grob prüfbar [I] |
| Warum Österreich? | Ergebnis des Ländervergleichs mit fünf Kandidaten, Tschechien ist Zweitwahl (#14). Die zwei wichtigsten Gründe aus dem PDF in #14 ergänzen |

### U2 Business Value je Rolle (1:20)

| Rolle | Heute | Mit TerraMax | Beleg |
|---|---|---|---|
| Sales Professional | Bericht am Abend, Karten in der Tasche [A] | Sprachnotiz und Scan, der Mensch bestätigt | Szene 1 und 5 |
| Dealer Principal | Sieht nur bekannte Kunden [I] | 2.375 Zellen für ganz Österreich, neue Leads live in der Glocke | Szene 2 und 7 |
| John Deere | Standortfrage nach Erfahrung [I] | Ein Teststandort holt 111.012 von 1.232.453 ha in Reichweite, das sind 9 Prozent | Szene 7 |
| Landwirt | Erzählt alles zweimal [A] | Wird beraten von jemandem, der seinen Hof kennt | Szene 4 |

### U3 Zwei Zahlen (1:00)

**Reichweite:** Ein Teststandort holt 111.012 von 1.232.453 ha in die Ein-Stunden-Zone, also 9 Prozent (aus der App).

**Zeitersparnis im Außendienst.** Rechenmodell mit 10 Besuchen pro Woche und 44 Arbeitswochen, alles Annahmen [A]:

| | vorsichtig | mittel | hoch |
|---|---|---|---|
| Ersparnis je Besuchsbericht | 8 Min. | 10 Min. | 14 Min. |
| **pro Jahr und Person** | **59 Std.** | **73 Std.** | **103 Std.** |

Im Probedurchlauf dreimal stoppen: Bericht von Hand gegen Sprachnotiz. Die gemessenen Werte ersetzen dann die Annahmen.

### U4 Was wir gebaut haben (0:45)

| Bereich | Features |
|---|---|
| Marktkarte | Marktpotenzial, Marktlücken, Wettbewerb, Fahrzeitzonen, Standortsimulation, Marktprofil je Region |
| Leads | Visitenkarte scannen, qualifizieren, zum Kunden machen |
| Besuchstour | Tourvorschlag, Route mit Fahrzeiten, Sprachnotiz, Protokollentwurf |
| Mitteilungen | neue Leads live, Hinweise der Woche |
| Transparenz | Datenquelle und Konfidenz je Empfehlung |

### U5 Was es gekostet hätte (1:15)

Eine Ressourcen-Slide [M]: Wie lange hat es gedauert, was hätte es gekostet, welche Features sind entstanden? Das Vorhaben ist ein **klassisches Projektgeschäft**.

| Rechnung | Wert |
|---|---|
| Aufwand | 10 Personen × 100 Stunden = 1.000 Stunden = **125 Personentage** |
| Kosten bei 600 € Tagessatz | **75.000 €** |
| Kosten bei 800 € Tagessatz | **100.000 €** |
| Zum Vergleich am Markt [M] | rund 100.000 € für etwa 80 Personentage |
| Laufzeit bisher | gut 10 Wochen, 5. Oktober bis 15. Dezember |

**Vorher prüfen:**
- Teamgröße: Im Repo arbeiten 10 Studierende mit.
- Stunden: „knapp 100 Stunden“ pro Person stammt aus Markus' Feedback. Mit den ECTS im Modulhandbuch abgleichen.

**Nicht zeigen:** Marktgrößen wie TAM, SAM und SOM, Umsatzprognosen oder Finanzierung. Wir sind ein Projekt und kein Startup [M].

### U6 Nächste Schritte und Schluss (0:30)

Pilot mit einem Händler, Anbindung an das echte CRM, weitere Länder. Letzter Satz:

> „Von der Messe zum Kunden und vom Kunden zur Entscheidung. Das ist TerraMax. Vielen Dank.“

---

## Backup: nur zeigen, wenn jemand fragt

Punkt 4 und 5 von der Tafel. Die Slides liegen **hinter** der Schlussfolie.

### Backup 4: Architektur

Drei Technik-Slides von Lukas liegen im Backup: Systemarchitektur, Geodaten, Stack und Qualität.

| Baustein | Aufgabe | Nutzen der Trennung |
|---|---|---|
| Frontend (React, Mapbox) | eine Oberfläche für beide Rollen | gleiche Karte für Strategie und Außendienst |
| terramax-service | Kunden, Leads, Touren, Empfehlungen | fachlicher Kern |
| geo-service (PostGIS) | Marktdaten je Zelle | neue Datenquellen ohne Umbau der App |
| speech-service | Sprache, Protokoll, Visitenkarte | KI-Modell an einer Stelle austauschbar |
| process-engine (CIB Seven) | Ablauf der Besuchstour | Ablauf als Modell änderbar |
| notification-service (Kafka) | Mitteilungen | Sender und Empfänger unabhängig |
| Keycloak | Anmeldung und Rollen | Kunden und Leads sieht nur der eigene Händler |

### Backup 5: BPMN-Modell der Besuchstour

Drei Slides: eine vereinfachte Übersicht und das Original aus `docs/process/besuchstour.bpmn` in zwei Hälften.

- **Was man sieht:** 6 Aufgaben für den Außendienst, 6 automatische Schritte und eine Schleife, die jeden Kunden nacheinander abarbeitet.
- **Was man dazu sagt:** „Das ist keine Zeichnung, dieses Modell läuft. Der Stand der Tour liegt auf dem Server. Deshalb kann Thomas am Laptop planen und am Handy weitermachen.“
- **Wenn jemand nach Fehlern fragt:** Fällt die KI aus, führt das Modell zum Protokoll von Hand.

### Vertiefung: Wie entsteht der Score?

Der Score ist eine offene Formel, keine Blackbox:

| Schritt | Formel | Hof Hahn |
|---|---|---|
| Marktpotenzial | 40 % Agrarfläche + 35 % Hauptbetriebe + 25 % Traktoren (synthetisch) | **60,2** |
| Entfernungsfaktor | bis 60 km: 1,0 · bis 120 km: 0,5 · darüber: 0 | 68 km, also **0,5** |
| Vertriebspotenzial | Marktpotenzial × Faktor | 60,2 × 0,5 = **30,1** |

Die Gewichte sind Annahmen des Teams, und die 68 km sind Luftlinie. Quelle: `docs/architecture/terramax-geo-enrichment.md`.

### Vertiefung: KI mit Leitplanken

| Leitplanke | Technisch | Warum das dem Händler hilft |
|---|---|---|
| Feste Struktur | Sprache zu Text mit `gpt-transcribe`, dann `gpt-4.1-mini` mit striktem JSON-Schema (LangChain4j) | Das Protokoll hat immer dieselben Felder und lässt sich auswerten |
| Nichts erfinden | Der Prompt verbietet Ergänzungen, fehlende Angaben bleiben leer. Kalender und Wochentage rechnet unser Code, nicht die KI | Aus „nächsten Donnerstag“ wird ein echtes Datum |
| Mensch entscheidet | Der Entwurf wird erst nach **Protokoll bestätigen** gespeichert | Die Verantwortung bleibt beim Vertrieb |
| Datenschutz | Kein Chat-Gedächtnis zwischen Kunden, Anfragen an die KI werden nicht mitgeschrieben | Daten von Kunde A landen nicht bei Kunde B |
| Zweite Meinung | Ein anderes Modell (`gpt-4o`) benotet Empfehlungen von 1 bis 10. Unter 4 wird ausgeblendet (#131) | Weniger Hinweise, die nerven |

**Achtung:** Die zweite Meinung ist auf dem Server **aus** (E1). Den Tourvorschlag macht eine **feste Regel** (am längsten nicht besucht, dann Luftlinie), nicht die KI.

### Vertiefung: Was ist echt, was ist Modell?

| Echt (amtlich) | Modelliert oder geschätzt | Testdaten |
|---|---|---|
| Agrarflächen und Kulturen (INVEKOS 2024), Klima (GeoSphere), Gemeindegrenzen (BEV) | Betriebe je Zelle (aus Gemeindedaten verteilt), Traktoren und Produktempfehlungen (synthetisch) | Kunden, Leads, die 16 John-Deere-Standorte |

### Fragen, die kommen können

| Frage | Kurze Antwort |
|---|---|
| Warum H3 und nicht Postleitzahlen? | Die Zellen sind annähernd gleich groß und damit vergleichbar. Daten aus verschiedenen Quellen liegen auf demselben Raster |
| Was, wenn die KI falsch liegt? | Sie schreibt nur Entwürfe. Gespeichert wird erst nach Bestätigung |
| Wer hört die Sprachnotiz? | Sie geht zur Verarbeitung an OpenAI. Aufgenommen wird nur der Außendienst nach dem Besuch, nicht der Landwirt |
| Warum Kafka für eine Mitteilung? | Neue Empfänger kommen dazu, ohne den Sender zu ändern. Für den heutigen Umfang ist das bewusst mehr, als man bräuchte |
| Woher kommen die Gewichte im Score? | Annahmen des Teams. Sie müssen mit John Deere abgestimmt werden |
| Was kostet die KI je Besuch? | Noch nicht gemessen. Vor der Präsentation im OpenAI-Konto nachsehen |

---

## 4. Rollen, Technik und Requisiten

**Wer macht was:**

| Person | Rolle | Szenen |
|---|---|---|
| A | **Johann Hahn**, Landwirt | Einstieg, 1, 4, 5, 6, 8 |
| B | **Thomas Wallner**, Sales, spricht die Sprachnotiz live ein | Einstieg, 1, 2, 3, 4, 5, 7, 8 |
| C | **Stefan Berger**, Dealer | Einstieg, 1, 2, 3, 6, 7, 8 |
| D | klickt die ganze Demo außer 6.1, spricht nicht | alle |
| E | **Kollege** im Büro, bringt Stefan die Tour und klickt dabei selbst | 6.1 |

Sind nur drei Leute da, klickt A mit: In Szene 2, 3 und 7 hat Johann keinen Text. In den übrigen Szenen übernimmt dann C oder B.

**Die Präsentation bedienen** (`abschlusspraesentation-rollenspiel.html` vom Branch `docs/196-abschlusspraesentation`, in Chrome öffnen, läuft ohne Internet)

| Taste | Wirkung |
|---|---|
| Pfeil rechts / links | nächste / vorherige Folie |
| **S** | Sprecheransicht in eigenem Fenster: Dialoge, Klickpfade, Uhr mit Sollzeit |
| **B** | Plan B: Bildschirmfotos der aktuellen Szene, mit den Pfeilen weiter |
| **R** | Uhr auf null |
| **F** | Vollbild |

**So läuft eine Szene:**
1. Das Bühnenbild steht auf dem Beamer, die Rollen spielen davor.
2. Sobald jemand „Schau her“ oder „Frag die Karte“ sagt, wechselt Person D in die App. Der Dialog geht weiter.
3. Nach dem letzten Satz zurück zur Präsentation und einen Klick weiter. Das nächste Bühnenbild zeigt Ort und Zeit.

- Beamer **nicht** synchronisieren, sondern als zweiten Bildschirm einrichten. Dann bleibt die Sprecheransicht auf dem Mac.
- In Szene 1, 4, 5 und 8 kann das gespiegelte Handy **vor** dem Bühnenbild liegen, dann bleibt der Ort sichtbar. Dafür die Präsentation im normalen Fenster lassen und nicht mit **F** öffnen. In der Probe testen.
- Eigenes Foto statt Zeichnung: neben der Präsentation den Ordner `buehne` anlegen und das Bild dort ablegen, zum Beispiel `buehne/1-messe.jpg`. Es ersetzt die Zeichnung automatisch. Namen: `0-start`, `1-messe`, `2-buero`, `3-aufbruch`, `4-hof`, `5-auto`, `6-telefonat`, `7-nacht`, `8-fruehstueck`.

**Setup: ein Mac und ein Handy**
- Auf dem Mac zwei Browser-Profile, farblich markiert: **Dealer** blau, **Sales** grün. Dazu das gespiegelte Handy als drittes Fenster. Gewechselt wird mit Cmd+Tab.
- Was wo läuft:

| Szene | Gerät |
|---|---|
| 1 Messe | Handy (Thomas) |
| 2 Bewerten | Mac, Fenster „Dealer“ |
| 3 Tour planen | Mac, Fenster „Sales“ |
| 4 und 5 Hof, Sprachnotiz | Handy (Thomas) |
| 6 und 7 Entscheidung, Karte | Mac, Fenster „Dealer“ |
| 8 Frühstück | Handy (Thomas) |

- **Handy spiegeln** [M]: iPhone und Mac im selben WLAN, am iPhone **Bildschirmsynchronisierung** und den Mac wählen. Am Mac muss der AirPlay-Empfänger eingeschaltet sein. Hochschul-WLANs sperren das oft, deshalb als Ersatz ein **Kabel** mitnehmen: iPhone anschließen, QuickTime öffnen, „Neue Video-Aufnahme“, das iPhone als Kamera wählen.
- Auf dem Handy **Nicht stören** einschalten, sonst sieht das Publikum private Nachrichten.
- Das Dealer-Fenster vor der Demo oben links auf **Dealer Principal** stellen und die **Strategische Karte** öffnen. Die Glocke ist auch dort zu sehen, und niemand sieht die Platzhalter im Lagebild.
- Browser-Zoom 125 %, damit die Karte auf dem Beamer lesbar ist. Für Szene 7 gibt es den Vollbildmodus (#184).
- Kamera- und Mikrofonfreigabe für `terramax.winfprojekt.de` vorher erteilen, am **Handy und am Mac**. Benachrichtigungen des Betriebssystems ausschalten.
- Eingeloggt wird **vor** dem Vortrag. Session-Timeouts vorher prüfen.

**Requisiten:**
- zwei Kaffeebecher (Szene 1), ein Stuhl als Auto (Szene 5)
- gedruckte Visitenkarte für Johann, dazu `visitenkarte-hahn.jpg` auf Handy und Laptop
- Kabel vom Handy zum Mac
- das Demo-Handy für Thomas, ein Telefon für Johann (Szene 6), eine Tüte vom Bäcker (Szene 8)
- optional Kappe oder Arbeitsjacke für Johann, damit man die Rollen sofort erkennt
- Spickzettel mit den Werten aus 2.2 und 7.3

---

## 5. Demo-Daten

### Was die Story braucht

| Objekt | Daten | Zweck in der Story |
|---|---|---|
| Händler `D-100` | St. Pölten | Ausgangspunkt der Tour |
| **Johann Hahn** | Lead, Waidhofen an der Thaya, entsteht live in Szene 1 | Hauptfigur: Lead, qualifiziert, besucht, Kunde |
| **Biohof Winkler** (heute MOCK-005) | Kunde, Waldviertel, Grünland, noch nie besucht | zweiter Halt der Tour, liegt auf dem Weg |
| **Agrar Huber KG** (heute MOCK-001) | Kunde, Marchfeld. Vorgeschichte: Protokoll vor 7 Tagen, Follow-up in der Demo-Woche („Angebot 6R schicken“) | Glocke: Folgetermin |
| **Familie Wimmer** | Lead, Wieselburg, Quelle „Wieselburger Messe“, vor 2 Tagen erfasst, nie besucht | Glocke: zweiter Messekontakt |
| 6 bis 10 weitere Kunden | Traisental, Wachau, Weinviertel, Tullnerfeld, Mostviertel, alle in Niederösterreich, noch nie besucht. **Nicht im Waldviertel:** Dort bleiben nur Winkler und Hahn, sonst stimmt der Satz in 7.1 nicht. MOCK-006 liegt heute rund 19 km von Waidhofen und muss deshalb verlegt werden | realistischer Tourvorschlag |

Alle Namen sind fiktiv und als `mock` markiert. In der Präsentation einmal sagen: „Alle Betriebe sind fiktiv, die Marktdaten synthetisch bzw. modelliert.“ Die Methodik steht in der Ansicht **Bewertungsmodell**, falls jemand nachfragt.

Am 15.12. sind diese Daten lokal geladen und durchgespielt worden. Für den Server fehlt noch das Skript (D1).

### Was am aktuellen Seed nicht passt

1. **Kunden quer durch Österreich:** Die 18 Testbetriebe von `D-100` (`mock_customers.geojson`) liegen bis zu 279 km Luftlinie von St. Pölten entfernt. Lösung: Koordinaten und Namen auf das Händlergebiet umstellen. Die IDs `MOCK-xxx` bleiben, damit die CRM-Historie aus `synthetic_crm.json` weiter passt.
2. **Namen wie „Testbetrieb 04 (fiktiv)“:** Fürs Erzählen ungeeignet. Sprechende fiktive Namen vergeben.
3. **Keine Vorgeschichte:** Nach frischem Seed gibt es keine Protokolle, Touren oder Leads. Die Glocke zeigt dann nur „Noch nie besucht“. Folgetermin und Messe-Lead brauchen vorbereitete Daten **relativ zum Demo-Tag**.
4. **Die Kunden liegen in zwei Dateien**:

   | Datei | Wer liest sie | Was hängt daran |
   |---|---|---|
   | `terramax-service/src/main/resources/data/mock_customers.geojson` | Seed in die Datenbank (`SeedImporter`, über den Classpath) | Tourvorschlag, Leads, Glocke |
   | `frontend/public/kunden.geojson` | Frontend direkt (`AustriaMap.tsx`, `crmExport.ts`) | Kundenebene, Marktlücken, „Bekannte Kunden in der Zelle“, „Kunden außerhalb“ |

   - Beide Dateien müssen **gleich** geändert werden: dieselben IDs, Namen und Koordinaten.
   - Beide stecken fest im Image. Der Umbau braucht deshalb neue Releases von terramax-service **und** Frontend, das gehört zu D6.
   - Danach ändern sich Werte im Spickzettel: „Bekannte Kunden in der Zelle“ (2.2), die Marktlücken (7.1) und „Kunden außerhalb“ (7.3). Diese Werte nach dem Release neu vom Server ablesen.

---

## 6. Vor der Präsentation zurücksetzen

Ziel: Jeder Probedurchlauf und die echte Demo starten im **gleichen Zustand**. In dieser Story ist das noch wichtiger als vorher, weil Johann Hahn am Ende Kunde ist und sich das in der App nicht zurücknehmen lässt. Vorschlag für ein Skript `scripts/demo-reset` (D1 in Abschnitt 8), die Reihenfolge ist wichtig:

**Voraussetzung:** terramax-service und Frontend laufen schon mit den neuen Kundendateien (Abschnitt 5, Punkt 4). Das Skript setzt nur die Datenbank zurück und kann die Dateien im Image nicht ändern. Einen Ordner `scripts/` gibt es auf `main` noch nicht.

1. **terramax-db, Daten von `D-100` leeren:**
   - Tabellen: `tour_customer`, `tour_employee`, `tour`, `visitor_protocol`, `visit_recommendation`, `weekly_alert`, `lead_note`, `customer_contact`, `crm_activity`, `crm_status`, `customer`
   - Danach den terramax-service neu starten. `SeedImporter` und `CrmSeedImporter` legen Kunden und CRM-Historie neu an.
2. **Vorgeschichte laden** mit Datumsangaben relativ zum Demo-Tag:
   - Protokoll bei Agrar Huber (vor 7 Tagen, Follow-up in der Demo-Woche)
   - Lead Familie Wimmer (vor 2 Tagen, Quelle Messe, mit Adresse)
3. **process-engine:** Offene Besuchstour-Instanzen von `sales` beenden. Die Tour aus Szene 3 bleibt nach der Demo offen, weil der Biohof Winkler nicht mehr besucht wird.
4. **Mitteilungen:**
   - Der notification-service hält Mitteilungen nur im Speicher und liest das Kafka-Topic beim Start von vorn.
   - Das Topic `terramax.speech.events` leeren bzw. neu anlegen, dann den notification-service neu starten. Sonst tauchen alte Mitteilungen wieder auf.
5. **Browser:** In beiden Profilen die Website-Daten löschen (Zustelltag und „gelesen“-Zeitstempel im `localStorage`), danach neu einloggen.
6. **Erst jetzt** als `sales` die Glocke einmal öffnen. Damit werden die Hinweise der Woche erzeugt und gespeichert. Inhalt kontrollieren.

**Abnahme:** Das Skript läuft zweimal hintereinander fehlerfrei durch, und danach sehen Glocke, Tourvorschlag und Mitteilungen identisch aus.

---

## 7. Plan B

Der Vorteil am Rollenspiel: Fällt die Technik aus, spielen die Rollen weiter, und die Person am Mac drückt in der Präsentation **B**. Dann erscheinen die Bildschirmfotos der Szene.

| Ausfall | Woran man es merkt | Ausweichen |
|---|---|---|
| Server oder Keycloak nicht erreichbar | Login-Seite lädt nicht, Fehler 5xx | Lokaler Stack (`docker compose`) mit denselben Demo-Daten. Letzter Ausweg: Video des Probedurchlaufs |
| OpenAI: Visitenkarte | Der KI-Entwurf bleibt leer | Felder von Hand ausfüllen (Daten aus Anhang B) |
| OpenAI: Transkription oder Protokoll | „Erneut versuchen“, der Entwurf bleibt leer | **Ohne Sprachnotiz weiter**, Protokolltext aus Anhang A einfügen. Thomas: „Hier würde die KI …“ |
| Mitteilung fehlt | Keine Zahl an der Glocke | Einmal neu laden. Hilft das nicht, mit der Karte beginnen und den Lead in 2.4 über **Leads** öffnen |
| Handy lässt sich nicht spiegeln | Beamer bleibt schwarz | Kabel und QuickTime. Letzter Ausweg: dieselben Schritte im Laptop-Fenster „Sales“ |
| Mapbox: Karte, Fahrzeiten, Adresssuche | „Fahrzeitzonen nicht verfügbar – API/Token prüfen“, Lead ohne Pin | Bildschirmfotos der Szene zeigen (Taste **B**) |
| geo-service nicht erreichbar | „Fahrzeitzonen werden geladen …“ bleibt stehen, keine Zellen auf der Karte | Bildschirmfotos der Szene zeigen (Taste **B**) |
| Besuchstour hängt (Engine) | Ladeanzeige bleibt stehen | Seite neu laden. Falls nötig, mit Taste **B** die Bildschirmfotos zeigen und weiterspielen |
| Jemand vergisst den Text | Pause | Die Person am Laptop klickt weiter, der nächste Bildschirm gibt das Stichwort |
| Zeit überzogen | Laut Zeitnahme mehr als 1 Minute hinter Plan | Auf die Kurzfassung springen (Abschnitt 1) |

**Pflicht:** Ein **Video** des letzten fehlerfreien Probedurchlaufs liegt lokal auf dem Laptop, nicht nur in der Cloud.

---

## 8. Kritische Tickets

### Blocker (müssen vor der Demo erledigt sein)

| # | Ticket | Warum Blocker |
|---|---|---|
| D1 | **Demo-Datensatz und Reset-Skript** (Abschnitte 5 und 6): Seed **und** `kunden.geojson` gemeinsam umbauen, dazu `scripts/demo-reset` | Johann Hahn wird in jeder Probe zum Kunden. Ohne Reset ist die zweite Probe nicht mehr möglich. Ohne neue Daten schlägt Szene 3 auf dem Server „Testbetrieb xx (fiktiv)“ vor, Winkler und Huber fehlen |
| D2 | **process-engine veröffentlichen.** In `docker-compose.yml` steht noch 0.2.1, ohne „Reihenfolge ändern“ (#180) | Das Frontend bietet den Knopf „Später besuchen“ schon an, die alte Engine kennt ihn nicht. Bis dahin den Knopf in der Demo nicht benutzen |
| D4 | **Klickpfade der Karte neu durchgehen** (2.2, 2.3, 7.1 bis 7.3), dazu **Touren** in Szene 6, und Bilder erneuern | Seit 0.3.2 gibt es ein neues Kartenmenü (#185) und ein neues Marktprofil (#187). **Touren** ist ganz neu (#181, #182) |
| D5 | **Echtes Handy testen:** anmelden, Visitenkarte fotografieren, Sprachnotiz, spiegeln | Vier Szenen laufen am Handy, bisher wurde nur im Browser in Handygröße getestet |
| D6 | **Letztes gemeinsames Release, danach Code-Freeze:** terramax-service, Frontend und process-engine (D2) zusammen aus `main` veröffentlichen, mit den Demo-Daten aus D1. Versionen hier eintragen, ab dann nichts mehr deployen | Szene 6 braucht die Ansicht **Touren** (#181, #182). Sie liegt seit 22.12. auf `main`, fehlt aber in Frontend 0.4.0 und terramax-service 0.3.0. Frontend und terramax-service immer **zusammen** veröffentlichen, sonst passen Ansicht und Schnittstelle nicht zueinander. Ohne Freeze gilt kein Klickpfad sicher |

**Versionen für die Demo** (nach D6 eintragen): terramax-service: offen · Frontend: offen · process-engine: offen · notification-service 0.1.2 · speech-service 0.2.2 · geo-service 0.1.0. Freeze ab: offen.

### Soll (deutlich besser mit)

| # | Ticket | Warum |
|---|---|---|
| D3 | **Platzhalter in Lagebild und Cockpit ausblenden oder füllen:** „Noch nicht verfügbar“, „Empfehlungen folgen“ | Am Handy startet Thomas im Cockpit, dort stehen zwei leere Kacheln (Szene 1 und 8) |
| #192 | Klick auf eine Mitteilung führt zum richtigen Ziel | 2.4 braucht „Lead öffnen“. Geht auf `main` für den Dealer auch ohne den Fix, weil `dealer_principal` die Rolle `sales_professional` enthält. PR #216 ändert, in welcher Ansicht das Fenster danach steht. Wird er gemergt, 2.4 und 6.1 neu prüfen |
| E1 | **Entscheidung:** Judge auf dem Server einschalten (`TERRAMAX_JUDGE_MODE=llm`) | Ohne Judge fehlen in 3.1 und 8.1 die Noten. Die Kosten liegen bei Cent-Beträgen |

### Bekannte Fehler und Umgang in der Demo

| Fund | Wirkung | Umgang in der Demo |
|---|---|---|
| Nach **Zum Kunden machen** verschwindet der Betrieb von der Karte. Die App sagt dort „Er steht in der Kundenliste und auf der Karte“, die Kundenebene liest aber eine feste Datei (`kunden.geojson`) | Johann Hahn ist nach Szene 6 nicht mehr auf der Karte, also auch nicht in Szene 7 | Den Pin nur in Szene 2 zeigen, in Szene 7 nicht nach ihm suchen |
| **Lead-Quellen** zählt neue Kunden nicht. Die Liste enthält nur Leads, „Bereits Kunde“ bleibt 0, und die Messe hat nach dem Abschluss einen Lead weniger | Die Auswertung je Messe wirkt falsch | Ansicht nicht öffnen |
| Nach dem Abschluss heißt die alte Mitteilung „Neuer Lead: Kunde …“ mit Nummer statt Name | Unschön im Lagebild | In Szene 7 direkt auf die Strategische Karte gehen |
| Adresssuche bei Leads nimmt den ersten Treffer aus Österreich **und** Deutschland | Pin kann im falschen Land landen | Visitenkarte ohne Straße (Anhang B) |

### Umschiffen (nicht in der Story, nicht zeigen)

| Ticket | Thema | Umgang |
|---|---|---|
| #194 | Eine zentrale Karte | Großer Umbau in kleinen Schritten. Der erste (PR #232) bringt **Fahrzeit** auf die Strategische Karte, 7.2 und 7.3 brauchen ihn. Kommt mehr davon vor der Demo, wird der Klickpfad angepasst |
| #188, #189 | Gespeicherte Ansichten, KI-Assistent | Seit 22.12. auf dem Server, in der Story noch nicht eingeplant. Den Knopf **KI-Assistent** in der Demo nicht öffnen, das Fenster verdeckt die Karte |
| #186 | KI-Einschätzung je Region | Noch nicht gemergt, höchstens als Ausblick |
| #191, #193 | Mitteilungen konsolidieren, gelesen/ungelesen | Für die Story nicht nötig. Werden sie vor der Demo gemergt, sieht die Glocke anders aus: 2.1 und 8.1 neu prüfen |
| #165 | Lead-Export als CSV | Nur als API ohne Button, höchstens im Ausblick erwähnen |

---

## 9. Probedurchlauf

Mindestens ein vollständiger Durchlauf **auf der Zielumgebung** (`terramax.winfprojekt.de`), nach D1, D2, D4, D5 und D6, mit KI, Dialogen und Zeitnahme.

**Empfohlene Reihenfolge:** erst eine Leseprobe ohne App, dann mit App und Bildern, dann auf dem Server mit Zeitnahme.

**Checkliste vor jedem Durchlauf:**
- [ ] Versionen auf dem Server entsprechen dem Freeze (D6)
- [ ] Reset-Skript gelaufen (Abschnitt 6), Glocke kontrolliert
- [ ] Handy gespiegelt, angemeldet, „Nicht stören“ an, Kabel bereit
- [ ] Beide Profile eingeloggt, Dealer-Fenster auf „Dealer Principal“, Zoom 125 %, Mikrofon freigegeben
- [ ] Visitenkarte gedruckt und als Bild bereit, Handy, Telefon, Spickzettel
- [ ] Präsentation offen, Sprecheransicht (S) auf dem Mac, Uhr auf null (R)
- [ ] Plan-B-Video auf dem Laptop

**Zeitnahme:** Die Zeiten sind geschätzt und noch nicht gestoppt.

| Szene | Soll | Probe 1 | Probe 2 | Probleme |
|---|---|---|---|---|
| **Teil 1 Motivation** | 3:30 | | | |
| Einstieg | 0:40 | | | |
| 1 Messe | 2:30 | | | |
| 2 Bewerten | 2:45 | | | |
| 3 Tour | 1:30 | | | |
| 4 Am Hof | 1:20 | | | |
| 5 Sprachnotiz | 1:50 | | | |
| 6 Entscheidung | 1:20 | | | |
| 7 Karte | 3:10 | | | |
| 8 Frühstück | 1:15 | | | |
| **Summe Teil 2** | **16:20** | | | |
| **Teil 3 Use Case und Business Value** | 6:00 | | | |
| Fragen | 4:10 | | | |
| **Summe gesamt** | **30:00** | | | |

Bei der letzten fehlerfreien Probe den Bildschirm aufnehmen. Das ist das Video für Plan B.

---

## 10. Offene Entscheidungen fürs Team

1. **Besetzung:** Wer spielt Johann, Thomas, Stefan und den Kollegen, wer klickt?
2. **Dauer:** Sind es wirklich 30 Minuten, und gehören die Fragen dazu? Bei Markus bestätigen lassen
3. **Slides:** Welcher Foliensatz gilt, und wer spricht Motivation und Teil 3?
4. **Namen:** Demo-User im Keycloak auf die Persona-Namen ändern oder „Dana Dealer“ und „Sam Sales“ lassen?
5. **Judge** auf dem Server einschalten (E1)? Wer setzt die Variable in Portainer?
6. **Zielumgebung:** Server oder lokaler Stack als Plan A? Empfehlung: Server, mit dem lokalen Stack als Plan B.
7. **Stakeholder-Check:** Story kurz mit Yurii bzw. John Deere spiegeln. Sind Maschine (5M), Budget und die Standortfrage im Waldviertel plausibel?
8. **Freeze (D6):** Welche Versionen gelten für die Demo, wer veröffentlicht das letzte Release, und ab wann wird nichts mehr deployt?

---

## Anhang A: Sprachnotiz Hof Hahn

Etwa 20 bis 30 Sekunden, ruhig und deutlich sprechen. Das Datum vorab auf etwa eine Woche nach der Demo setzen.

> „Besuch beim Milchviehbetrieb Hahn in Waidhofen an der Thaya, Gesprächspartner Johann Hahn. Er will seinen alten Traktor ersetzen und interessiert sich für einen 5M mit Frontlader, für Stall und Grünland. Budget rund 90.000 Euro. Seine Sorge: Die Werkstatt ist über eine Stunde entfernt. Nächster Schritt: Angebot für den 5M schicken und eine Vorführung am Hof vereinbaren. Follow-up am [Datum].“

**Erwartetes Protokoll** (für Plan B zum Einfügen):
- **Gesprächspartner:** Johann Hahn
- **Themen:** Ersatz für den alten Traktor, 5M mit Frontlader, Weg zur Werkstatt
- **Ergebnis:** Will einen 5M mit Frontlader für Stall und Grünland, Budget ca. 90.000 €. Sorge: Werkstatt über eine Stunde entfernt
- **Nächste Schritte:** Angebot 5M mit Frontlader schicken, Vorführung am Hof vereinbaren, Service vor Ort klären
- **Follow-up:** [Datum]

## Anhang B: Requisite Visitenkarte

Die Datei `visitenkarte-hahn.jpg` liegt im selben Ordner wie dieses Dokument (`docs/praesentation/`). Vor der Demo ausdrucken (für Johann) und als Bild auf Handy und Laptop kopieren (Ersatz für das Foto). Die Karte ist als Demo gekennzeichnet und absichtlich ohne Straße, siehe 1.1.

![Visitenkarte Johann Hahn](visitenkarte-hahn.jpg)

Der Text zum Abtippen, falls der Scan ausfällt:

```
Johann Hahn
Milchviehbetrieb Hahn
3830 Waidhofen an der Thaya
Tel. 0664 000 00 00 · johann.hahn@example.at
– Demo, fiktiv –
```

Die Telefonnummer ist ein Platzhalter, die E-Mail-Domain `example.at` ist reserviert. Der Pin landet damit in Waidhofen an der Thaya (lokal geprüft am 15.12.).
