import { useCallback, useEffect, useRef, useState } from 'react'
import { getTour } from '../api/terramaxApi'
import { submitProtocol, toVisitProtocol } from '../speech/tourProtocol'
import {
  abschliessen,
  aktuelleAufgabe,
  boolean,
  json,
  reihenfolgeAendern,
  string,
  tourAbbrechen,
  tourStarten,
  variablen,
  type Kunde,
  type Protokoll,
  type Task,
  type TourVariablen,
} from './engineApi'
import { TourAbbrechen, TourAbschliessen } from './Abschluss'
import {
  istBesuchsSchritt,
  nachHinten,
  offeneBesuche,
  schrittName,
  umsortierbar,
  vorziehen,
  zaehlen,
  zeigbar,
  type Ansicht,
} from './fortschritt'
import { vergessenAusser } from './gemerkt'
import { BesuchsUebersicht, SchrittNachlesen, TourStepper, type Abgeschlossen } from './Navigation'
import {
  BesuchDurchfuehren,
  BesuchVorbereiten,
  BesuchsplanPruefen,
  ProtokollPruefen,
  SprachnotizAufnehmen,
  TourStarten,
} from './Schritte'
import { halteAusPlan, halteAusTour, type Punkt, type RouteAnsicht } from './route'
import { ansichtAusVerlauf, useTourVerlauf } from './useTourVerlauf'
import './tour.css'

// Geführte Besuchstour (#29, Teil 3). Die Oberfläche fragt die Engine nach der offenen Aufgabe und zeigt den
// passenden Schritt. Der Zustand liegt in der Engine; wer die App schließt, landet beim nächsten Öffnen wieder hier.
//
// Navigation (#180): Über dem Schritt zeigt ein Stepper den Fortschritt des Besuchs. Erledigte Schritte und die
// Übersicht aller Besuche lassen sich öffnen, ohne den aktuellen Schritt zu verlassen: Er bleibt eingehängt (nur
// ausgeblendet), Eingaben bleiben also erhalten. Nach einem Besuch kommt die Übersicht statt des direkten Sprungs zum
// nächsten Kunden; dort und in "Besuch vorbereiten" lassen sich offene Besuche vorziehen oder verschieben.
// "Tour abbrechen" zeigt erst den Stand der Tour und fragt dann nach. Browser-Zurück: siehe useTourVerlauf.ts.

type Zustand = { task: Task; vars: TourVariablen } | null

const jetzt = () => new Date().toISOString()

/**
 * Kennung des Besuchs für den speech-service: "<tourId>:<kundeId>", wie beim Speichern des Protokolls, damit alle
 * Speech-Events eines Besuchs zusammengehören. Ohne tourId (Engine legt die Tour noch nicht in TerraMax an) die
 * Prozessinstanz.
 */
function visitId(tourId: number | undefined, task: Task, kunde: Kunde): string {
  return `${tourId ?? task.processInstanceId}:${kunde.kundeId}`
}

async function ladeZustand(): Promise<Zustand> {
  const task = await aktuelleAufgabe()
  return task ? { task, vars: await variablen(task.id) } : null
}

type Props = {
  /** Standort des Händlers: Start und Ende der Route */
  basis?: Punkt | null
  /** Route für die Karte: Entwurf beim Planen, laufende Tour, oder null ohne Tour */
  onRoute?: (ansicht: RouteAnsicht | null) => void
  /** Tour beendet (abgeschlossen, verworfen, abgebrochen): Historie neu laden */
  onTourEnde?: () => void
}

export default function Besuchstour({ basis = null, onRoute, onTourEnde }: Readonly<Props>) {
  const [zustand, setZustand] = useState<Zustand>(null)
  const [laden, setLaden] = useState(true)
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  const [hinweis, setHinweis] = useState<string | null>(null)
  // Entwurf aus "Besuchsplan prüfen" (noch nicht bestätigt) und Halte der Tour für die Übersicht am Ende
  const [entwurf, setEntwurf] = useState<{ taskId: string; ansicht: RouteAnsicht } | null>(null)
  const [abschlussRoute, setAbschlussRoute] = useState<{ taskId: string; ansicht: RouteAnsicht } | null>(null)
  // Übersicht oder erledigter Schritt, der statt des aktuellen Schritts zu sehen ist (null = aktueller Schritt)
  const [gewaehlteAnsicht, setAnsicht] = useState<Ansicht | null>(ansichtAusVerlauf)
  // Gerade beendeter Besuch; bis zum Klick auf "Nächster Besuch" zeigt die Tour die Übersicht
  const [abgeschlossen, setAbgeschlossen] = useState<Abgeschlossen | null>(null)
  // Tasks, deren Protokoll TerraMax schon hat
  const anTerraMaxUebergeben = useRef(new Set<string>())

  const aktualisieren = useCallback(async () => {
    const naechster = await ladeZustand()
    setZustand(naechster)
    setAnsicht(null)
    setAbgeschlossen(null)
    return naechster
  }, [])

  // Nach einer bestätigten Aktion des KI-Assistenten neu laden.
  useEffect(() => {
    const refresh = () => {
      void aktualisieren()
        .then(() => onTourEnde?.())
        .catch(() => {
          setFehler('Die Besuchstour konnte nicht neu geladen werden.')
        })
    }

    window.addEventListener('terramax-tour-changed', refresh)

    return () => {
      window.removeEventListener('terramax-tour-changed', refresh)
    }
  }, [aktualisieren, onTourEnde])

  // Beim Öffnen: laufende Tour aus der Engine laden (Tour-Status bleibt erhalten, auch nach Schließen der App)
  useEffect(() => {
    let aktiv = true
    ladeZustand()
      .then((geladen) => aktiv && setZustand(geladen))
      .catch((e: Error) => aktiv && setFehler(e.message))
      .finally(() => aktiv && setLaden(false))
    return () => {
      aktiv = false
    }
  }, [])

  const task = zustand?.task
  const vars = zustand?.vars ?? {}
  const plan = vars.besuchsplan ?? []
  const kunde = vars.kunde
  const aktuell = task?.taskDefinitionKey ?? 'start'
  const imBesuch = Boolean(task && kunde && istBesuchsSchritt(aktuell))
  const ansicht = gewaehlteAnsicht && imBesuch && zeigbar(gewaehlteAnsicht, aktuell) ? gewaehlteAnsicht : null
  const nachBesuch = imBesuch && abgeschlossen !== null && aktuell === 'Task_BesuchVorbereiten'
  // Was gerade zu sehen ist: Übersicht, erledigter Schritt oder der aktuelle Schritt (taskDefinitionKey)
  const bildschirm = ansicht ?? (nachBesuch ? 'uebersicht' : aktuell)
  const verlauf = useTourVerlauf(bildschirm, setAnsicht)

  // Gemerkte Eingaben abgeschlossener Schritte entfernen
  const aufgabeId = task?.id ?? null
  useEffect(() => {
    if (!laden) vergessenAusser(aufgabeId)
  }, [laden, aufgabeId])

  const oeffnen = (ziel: Ansicht) => {
    if (ziel !== bildschirm) verlauf.oeffnen(ziel)
  }

  const zumAktuellenSchritt = () => {
    setAbgeschlossen(null)
    if (ansicht !== null) verlauf.schliessen()
  }

  // Nach dem letzten Schritt eines Besuchs: Übersicht zeigen, wenn noch ein Besuch folgt (sonst kommt die Tourübersicht)
  const besuchBeendet = (naechste: Task | null, name: string, ergebnis: Abgeschlossen['ergebnis']) => {
    if (naechste?.taskDefinitionKey === 'Task_BesuchVorbereiten') setAbgeschlossen({ name, ergebnis })
  }

  // Führt eine Aktion aus und lädt danach den neuen Stand aus der Engine
  const ausfuehren = async (
    aktion: () => Promise<unknown>,
    nachher?: (task: Task | null, vars: TourVariablen) => void,
  ) => {
    setBusy(true)
    setFehler(null)
    setHinweis(null)
    try {
      await aktion()
      const naechster = await aktualisieren()
      verlauf.erledigt()
      if (!naechster) onTourEnde?.()
      nachher?.(naechster?.task ?? null, naechster?.vars ?? {})
    } catch (e) {
      setFehler((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const fertig = (task: Task, variables: Parameters<typeof abschliessen>[1] = {}, text?: string) =>
    ausfuehren(
      () => abschliessen(task.id, variables),
      (naechste) => {
        if (!naechste && text) setHinweis(text)
      },
    )

  // Offene Besuche neu ordnen (vorziehen, später besuchen); danach ist der erste davon dran
  const offene = offeneBesuche(plan, kunde?.kundeId)
  const umsortieren = (task: Task, reihenfolge: string[], text?: string) =>
    ausfuehren(
      () => reihenfolgeAendern(task.id, reihenfolge),
      (_, neu) => {
        // Lehnt TerraMax die Reihenfolge ab, bleibt im Modell der bisherige Besuch an der Reihe
        if (neu.kunde?.kundeId !== reihenfolge[0]) setFehler('Die Reihenfolge ließ sich nicht ändern, sie bleibt wie bisher.')
        else if (text) setHinweis(text)
      },
    )

  const abbrechen = (task: Task) =>
    ausfuehren(
      () => tourAbbrechen(task.processInstanceId),
      () =>
        setHinweis(
          zaehlen(plan).dokumentiert > 0
            ? 'Tour abgebrochen. Deine dokumentierten Besuche sind gespeichert.'
            : 'Tour abgebrochen.',
        ),
    )

  // Ist das Abbrechen auf halbem Weg gescheitert, kann die Engine schon weiter sein als die Anzeige: neu laden
  const abbruchVerlassen = () => {
    if (fehler) void ausfuehren(async () => undefined)
    else zumAktuellenSchritt()
  }

  // Bestätigtes Protokoll erst über den speech-service an TerraMax übergeben, dann den Task abschließen.
  // Scheitert danach nur die Engine, schickt ein erneuter Klick das Protokoll nicht noch einmal (TerraMax würde es
  // sonst doppelt speichern).
  const protokollBestaetigen = (task: Task, kunde: Kunde, vars: TourVariablen, protokoll: Protokoll) => {
    const kundeId = Number(kunde.kundeId)
    const anTerraMax = vars.tourId != null && Number.isInteger(kundeId)
    return ausfuehren(
      async () => {
        if (anTerraMax && !anTerraMaxUebergeben.current.has(task.id)) {
          await submitProtocol(vars.tourId!, kundeId, toVisitProtocol(protokoll), vars.transkript ?? null)
          anTerraMaxUebergeben.current.add(task.id)
        }
        await abschliessen(task.id, { protokoll: json(protokoll) })
      },
      (naechste) => {
        // Bis die Engine die Tour im terramax-service anlegt (#64), gibt es keine tourId
        if (!anTerraMax) setHinweis('Protokoll nur in der Tour gespeichert: Die Tour ist noch nicht in TerraMax angelegt.')
        besuchBeendet(naechste, kunde.name, 'dokumentiert')
      },
    )
  }

  const tourDatum = vars.tourDatum ? ` am ${vars.tourDatum.slice(8, 10)}.${vars.tourDatum.slice(5, 7)}.` : ''

  // "Tour abschließen" bekommt nur die Übersicht ohne Koordinaten; die Route dazu kommt aus TerraMax
  const abschlussTourId = task?.taskDefinitionKey === 'Task_TourAbschliessen' ? vars.tourId : undefined
  const abschlussTaskId = task?.id
  useEffect(() => {
    if (abschlussTourId == null || !abschlussTaskId) return
    let aktiv = true
    getTour(abschlussTourId)
      .then((tour) => {
        if (aktiv) {
          setAbschlussRoute({
            taskId: abschlussTaskId,
            ansicht: { art: 'laufend', titel: `Tour T-${tour.id}: Abschluss`, halte: halteAusTour(tour) },
          })
        }
      })
      .catch(() => undefined) // ohne Route geht der Abschluss trotzdem
    return () => {
      aktiv = false
    }
  }, [abschlussTourId, abschlussTaskId])

  // Route an die Tour-Ansicht melden
  let routenAnsicht: RouteAnsicht | null = null
  if (task?.taskDefinitionKey === 'Task_BesuchsplanPruefen') {
    routenAnsicht =
      entwurf?.taskId === task.id
        ? entwurf.ansicht
        : { art: 'entwurf', titel: `Entwurf${tourDatum}`, halte: halteAusPlan(plan) }
  } else if (task?.taskDefinitionKey === 'Task_TourAbschliessen') {
    routenAnsicht = abschlussRoute?.taskId === task.id ? abschlussRoute.ansicht : null
  } else if (task && plan.length > 0) {
    routenAnsicht = {
      art: 'laufend',
      titel: `Verbleibende Tour${tourDatum}`,
      halte: halteAusPlan(plan).filter(
        (halt) => halt.status === 'OFFEN',
      ),
      aktuellKundeId: kunde?.kundeId,
    }
  }
  useEffect(() => {
    if (!laden) onRoute?.(routenAnsicht)
    // routenAnsicht wird bei jedem Rendern neu gebaut; gemeldet wird nur, wenn sich der Inhalt ändert
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [laden, onRoute, JSON.stringify(routenAnsicht)])

  const planGeaendert = useCallback(
    (taskId: string, neuerPlan: Kunde[]) =>
      setEntwurf({ taskId, ansicht: { art: 'entwurf', titel: `Entwurf${tourDatum}`, halte: halteAusPlan(neuerPlan) } }),
    [tourDatum],
  )

  if (laden) return <section className="tour">Besuchstour wird geladen …</section>

  const nummer = kunde ? plan.findIndex((k) => k.kundeId === kunde.kundeId) + 1 : 0
  const weiterText =
    aktuell === 'Task_BesuchVorbereiten' && kunde
      ? `Nächster Besuch: ${kunde.name}`
      : `Weiter: ${schrittName(aktuell) ?? 'aktueller Schritt'}`

  return (
    <section className="tour">
      {task && (
        <header className="tour-header">
          <div className="tour-header-zeile">
            <h2>{task.taskDefinitionKey === 'Task_BesuchsplanPruefen' ? `Neue Tour${tourDatum}` : `Laufende Tour${tourDatum}`}</h2>
            {imBesuch && nummer > 0 && (
              <span className="tag info">
                Kunde {nummer} von {plan.length}
              </span>
            )}
          </div>
        </header>
      )}

      {fehler && (
        <p className="tour-error" role="alert">
          {fehler}
        </p>
      )}
      {hinweis && (
        <p className="tour-hint" role="status">
          {hinweis}
        </p>
      )}

      {imBesuch && task && (
        <TourStepper
          aktuell={task.taskDefinitionKey}
          bildschirm={bildschirm}
          plan={plan}
          onOeffnen={oeffnen}
          onAktuell={zumAktuellenSchritt}
        />
      )}

      {bildschirm === 'uebersicht' && (
        <BesuchsUebersicht
          plan={plan}
          kundeId={kunde?.kundeId}
          tourId={vars.tourId}
          abgeschlossen={nachBesuch ? abgeschlossen : null}
          weiterText={weiterText}
          onWeiter={zumAktuellenSchritt}
          onZuerst={
            task && umsortierbar(aktuell) ? (ziel) => umsortieren(task, vorziehen(offene, ziel.kundeId)) : undefined
          }
          busy={busy}
        />
      )}

      {ansicht === 'abbrechen' && task && kunde && (
        <TourAbbrechen
          plan={plan}
          kunde={kunde}
          tourId={vars.tourId}
          besuchLaeuft={aktuell !== 'Task_BesuchVorbereiten'}
          onZurueck={abbruchVerlassen}
          onBestaetigen={() => abbrechen(task)}
          busy={busy}
        />
      )}

      {ansicht && ansicht !== 'uebersicht' && ansicht !== 'abbrechen' && kunde && (
        <SchrittNachlesen
          schritt={ansicht}
          kunde={kunde}
          vars={vars}
          weiterText={weiterText}
          onWeiter={zumAktuellenSchritt}
        />
      )}

      {/* Der aktuelle Schritt bleibt eingehängt, während Übersicht oder Nachlesen zu sehen sind (Eingaben, Aufnahme) */}
      <div hidden={bildschirm !== aktuell}>
        {!task && (
          <TourStarten
            busy={busy}
            onSubmit={(tourDatum) =>
              ausfuehren(
                () => tourStarten(tourDatum),
                (naechste) => {
                  if (!naechste) setHinweis('Keine Tour möglich: Für diesen Tag kommen weniger als zwei Kunden in Frage.')
                },
              )
            }
          />
        )}

        {task?.taskDefinitionKey === 'Task_BesuchsplanPruefen' && (
          <BesuchsplanPruefen
            key={task.id}
            aufgabe={task.id}
            besuchsplan={plan}
            tourId={vars.tourId}
            basis={basis}
            onPlanChange={planGeaendert}
            busy={busy}
            onSubmit={(neuerPlan, bestaetigt) =>
              fertig(
                task,
                { besuchsplan: json(neuerPlan), planBestaetigt: boolean(bestaetigt) },
                bestaetigt ? undefined : 'Tour verworfen.',
              )
            }
          />
        )}

        {task?.taskDefinitionKey === 'Task_BesuchVorbereiten' && kunde && (
          <BesuchVorbereiten
            key={task.id}
            aufgabe={task.id}
            kunde={kunde}
            busy={busy}
            onBeginnen={() => fertig(task, { besuchUeberspringen: boolean(false), besuchBegonnenAm: string(jetzt()) })}
            onSpaeter={
              offene.length > 1
                ? () => umsortieren(task, nachHinten(offene), `${kunde.name} ist jetzt der letzte Besuch der Tour.`)
                : undefined
            }
            onUeberspringen={(grund) =>
              ausfuehren(
                () => abschliessen(task.id, { besuchUeberspringen: boolean(true), ueberspringenGrund: string(grund) }),
                (naechste) => besuchBeendet(naechste, kunde.name, 'uebersprungen'),
              )
            }
          />
        )}

        {task?.taskDefinitionKey === 'Task_BesuchDurchfuehren' && kunde && (
          <BesuchDurchfuehren
            key={task.id}
            kunde={kunde}
            begonnenAm={vars.besuchBegonnenAm}
            busy={busy}
            onSubmit={() => fertig(task, { besuchAbgeschlossenAm: string(jetzt()) })}
          />
        )}

        {task?.taskDefinitionKey === 'Task_SprachnotizAufnehmen' && kunde && (
          <SprachnotizAufnehmen
            key={task.id}
            visitId={visitId(vars.tourId, task, kunde)}
            kunde={kunde}
            busy={busy}
            onSubmit={(entwurf, transkript) =>
              fertig(task, {
                // Bewusst false: Bei true wartet das Modell auf die External Tasks "sprachnotiz-transkribieren" und
                // "protokollentwurf-erstellen", für die es keinen Worker gibt. Transkription und Entwurf erledigt die
                // SPA direkt beim speech-service; der Entwurf kommt als protokollEntwurf in den nächsten Schritt.
                sprachnotizVorhanden: boolean(false),
                ...(entwurf ? { protokollEntwurf: json(entwurf) } : {}),
                ...(transkript ? { transkript: string(transkript) } : {}),
              })
            }
          />
        )}

        {task?.taskDefinitionKey === 'Task_ProtokollPruefen' && kunde && (
          <ProtokollPruefen
            key={task.id}
            aufgabe={task.id}
            kunde={kunde}
            entwurf={vars.protokollEntwurf}
            transkript={vars.transkript}
            busy={busy}
            onSubmit={(protokoll) => protokollBestaetigen(task, kunde, vars, protokoll)}
          />
        )}

        {task?.taskDefinitionKey === 'Task_TourAbschliessen' && vars.touruebersicht && (
          <TourAbschliessen
            key={task.id}
            aufgabe={task.id}
            uebersicht={vars.touruebersicht}
            tourId={vars.tourId}
            busy={busy}
            onSubmit={() => fertig(task, {}, 'Tour abgeschlossen. Gute Fahrt!')}
          />
        )}
      </div>

      {imBesuch && ansicht !== 'abbrechen' && (
        <div className="tour-abort">
          <button type="button" disabled={busy} onClick={() => oeffnen('abbrechen')}>
            Tour abbrechen
          </button>
        </div>
      )}
    </section>
  )
}
