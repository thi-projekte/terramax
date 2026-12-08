package de.thi.terramax.speech;

import dev.langchain4j.model.output.structured.Description;

import java.time.LocalDate;
import java.util.List;

/**
 * Besuchsprotokoll mit festen Feldern. Die AI füllt es aus dem Transkript vor, der Sales Professional prüft und
 * bearbeitet es vor dem Speichern. Die Beschreibungen gehen als JSON-Schema an das LLM.
 */
public record VisitProtocol(
        @Description("Gesprächspartner beim Kunden mit Rolle, nur genannte Namen; nicht der Vertriebsmitarbeiter, nicht der Firmenname") String contactPerson,
        @Description("Besprochene Themen als kurze Stichpunkte, keine Ergebnisse und keine Aufgaben") List<String> topics,
        @Description("Ergebnis aus Sicht des Vertriebs in ein bis drei Sätzen, null wenn nicht genannt") String outcome,
        @Description("Vereinbarte offene Aufgaben, je eine als Handlung mit Termin, leer wenn keine") List<String> nextSteps,
        @Description("Datum des nächsten vereinbarten Kontakts im Format JJJJ-MM-TT laut Kalender, null wenn keins genannt") LocalDate followUpDate) {
}
