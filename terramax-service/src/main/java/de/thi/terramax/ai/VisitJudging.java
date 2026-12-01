package de.thi.terramax.ai;

import de.thi.terramax.ai.RecommendationJudge.Item;
import de.thi.terramax.ai.RecommendationJudge.Rubric;
import de.thi.terramax.ai.VisitPrioritizer.Candidate;
import de.thi.terramax.ai.VisitPrioritizer.PrioritizedCustomer;
import java.time.LocalDate;

/**
 * Was der Bewerter bei Empfehlungen für den Besuchsplan sieht: Maßstab mit Ankerbeispielen und je Kunde die Fakten und
 * die Empfehlung. Wie bei der Erstellung ohne Namen, Kontaktdaten oder Koordinaten.
 * <p>
 * Ohne den Rang der Erstellung: Jede Empfehlung wird für sich bewertet. Mit Rang hat der Bewerter im Test einen Kunden,
 * der über ein Jahr nicht besucht war, abgewertet, nur weil er auf dem letzten Platz stand (Positions-Bias). Die
 * Reihenfolge entsteht danach aus Note und Rang ({@code VisitRecommender}).
 */
public final class VisitJudging {

    /** Maßstab für die Auswahl der Kunden einer Besuchstour, mit je einem Beispiel für eine 1 und eine 10. */
    public static final Rubric RUBRIC = new Rubric(
            "Auswahl der Kunden, die ein Außendienstmitarbeiter am Tourtag besuchen soll.",
            "Die Begründung muss zu den Fakten passen und einen klaren Grund nennen, warum gerade dieser Kunde "
                    + "heute besucht werden sollte. Kunden, die lange oder noch nie besucht wurden, sind in der Regel "
                    + "wichtiger. Ein Kunde, der gerade erst besucht wurde, braucht einen besonderen Grund aus den "
                    + "Fakten. Dass ein Besuch möglich wäre oder nicht schadet, ist kein überzeugender Grund.",
            "Fakten: letzter Besuch vor 4 Tagen, Segment unbekannt. Empfehlung: „Unbedingt besuchen, der Kunde plant "
                    + "eine große Investition.“ Von einer Investition steht nichts in den Fakten, und der Kunde war "
                    + "gerade erst da.",
            "Fakten: noch nie besucht, Segment Ackerbau. Empfehlung: „Zuerst besuchen, weil der Kunde noch nie "
                    + "besucht wurde.“ (Grundlage: letzter Besuch: nie) Die Begründung ist konkret, stimmt mit den "
                    + "Fakten überein und passt zur Aufgabe.");

    private VisitJudging() {
    }

    public static Item item(Candidate candidate, PrioritizedCustomer recommendation, LocalDate tourDate) {
        String facts = "Region: " + orUnknown(candidate.region()) + " | Segment: " + orUnknown(candidate.segment())
                + " | " + LongestUnvisitedPrioritizer.lastVisit(candidate.lastVisit(), tourDate) + " | Tourtag: "
                + tourDate;
        String basedOn = recommendation.basedOn().isEmpty() ? "keine angegeben"
                : String.join("; ", recommendation.basedOn());
        String text = orNone(recommendation.reason()) + " (Grundlage: " + basedOn + ")";
        return new Item(String.valueOf(candidate.customerId()), facts, text);
    }

    private static String orUnknown(String value) {
        return value == null || value.isBlank() ? "unbekannt" : value;
    }

    private static String orNone(String value) {
        return value == null || value.isBlank() ? "keine Begründung" : value;
    }
}
