package de.thi.terramax.alert;

import de.thi.terramax.ai.RecommendationJudge.Item;
import de.thi.terramax.ai.RecommendationJudge.Rubric;
import de.thi.terramax.alert.WeeklyAlertRules.Candidate;

/**
 * Was der Bewerter bei den Wochen-Hinweisen sieht: Maßstab mit je einem Beispiel für eine 1 und eine 10, je Hinweis die
 * Fakten (Art, Region, Segment, letzter Besuch, Grundlage) und den Hinweistext. Ohne Kundennamen; Freitexte aus
 * Protokoll und Schnellerfassung nur gekürzt. Wie beim Besuchsplan ohne Rang, damit jeder Hinweis für sich bewertet
 * wird.
 */
public final class AlertJudging {

    /** Maßstab für Wochen-Hinweise. */
    public static final Rubric RUBRIC = new Rubric(
            "Wöchentliche Hinweise für einen Außendienstmitarbeiter: worum er sich in dieser Woche kümmern sollte.",
            "Der Hinweis muss zu den Fakten passen und einen klaren Anlass nennen, warum gerade in dieser Woche "
                    + "gehandelt werden sollte. Vereinbarte Folgetermine, übersprungene Besuche und neue Leads sind "
                    + "in der Regel dringender als allgemeine Erinnerungen. Ein Hinweis, der genauso gut in jeder "
                    + "anderen Woche kommen könnte, ist kein überzeugender Grund für diese Woche.",
            "Fakten: Art: Lange nicht besucht | letzter Besuch vor 20 Tagen. Hinweis: „Diese Woche unbedingt "
                    + "anrufen, der Kunde will einen neuen Traktor kaufen.“ Von einem Kaufwunsch steht nichts in "
                    + "den Fakten, und der letzte Besuch ist erst kurz her.",
            "Fakten: Art: Folgetermin | Folgetermin: am Tag der Zustellung | Nächste Schritte: Angebot für das "
                    + "Mähwerk vorstellen. Hinweis: „Folgetermin am Tag der Zustellung: Angebot für das Mähwerk "
                    + "vorstellen.“ Konkret, durch die Fakten belegt und in dieser Woche zu erledigen.");

    private AlertJudging() {
    }

    public static Item item(Candidate candidate) {
        return new Item(String.valueOf(candidate.customer().id()), candidate.facts(), candidate.reason());
    }
}
