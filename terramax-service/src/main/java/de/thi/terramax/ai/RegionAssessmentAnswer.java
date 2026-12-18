package de.thi.terramax.ai;

import dev.langchain4j.model.output.structured.Description;
import java.util.List;

/**
 * Strukturierte Antwort des LLM zur Region. Die Beschreibungen gehen als JSON-Schema an OpenAI.
 */
public record RegionAssessmentAnswer(
        @Description("Vertriebspotenzial für Landtechnik in dieser Region") Stufe potentialLevel,
        @Description("Potenzialeinschätzung in höchstens zwei kurzen Sätzen auf Deutsch, mit den Fakten begründet") String potential,
        @Description("Überprüfbare Geschäftshypothese für genau diese Region, die mehrere Fakten verknüpft, höchstens zwei Sätze") String hypothesis,
        @Description("Konkrete nächste Vertriebsmaßnahme in höchstens zwei Sätzen") String action,
        @Description("Was die Aussage einschränkt: fehlende Angaben, Modell- oder Schätzwerte; höchstens zwei Sätze") String limitation,
        @Description("Bezeichnungen der Fakten (Text vor dem Doppelpunkt, genau so geschrieben), auf die sich die Einschätzung stützt, höchstens 6") List<String> basedOn,
        @Description("Wie belastbar die Einschätzung bei dieser Datenlage ist") Stufe confidence,
        @Description("Begründung der Konfidenz in einem kurzen Satz") String confidenceReason,
        @Description("Je ein Eintrag zu jedem Fakt \"Produkt John Deere ...\", in derselben Reihenfolge; leer, wenn es keine gibt") List<Product> products) {

    public enum Stufe {
        HOCH, MITTEL, NIEDRIG
    }

    public enum Anlass {
        ERSATZ, UPSELL, NEUKUNDEN
    }

    public record Product(
            @Description("Baureihe genau wie in der Bezeichnung nach \"Produkt John Deere \", z. B. 6M") String series,
            @Description("Anlass genau wie im Fakt \"Anlass ...\" der Baureihe: ERSATZ (vorhandene Maschinen ersetzen, auch anderer Marken), UPSELL (größere Maschine für bestehende Kunden), NEUKUNDEN (keine Kunden und keine vergleichbaren Maschinen)") Anlass occasion,
            @Description("Ein Satz, warum diese Baureihe passt. Baue auf Potenzial oder Hypothese auf, statt die Region erneut zu beschreiben") String reason,
            @Description("Was der Händler zuerst prüfen sollte, in einem kurzen Satz") String check) {
    }
}
