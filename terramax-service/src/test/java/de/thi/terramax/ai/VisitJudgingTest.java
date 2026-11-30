package de.thi.terramax.ai;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import de.thi.terramax.ai.RecommendationJudge.Item;
import de.thi.terramax.ai.VisitPrioritizer.Candidate;
import de.thi.terramax.ai.VisitPrioritizer.PrioritizedCustomer;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class VisitJudgingTest {

    private static final LocalDate TOUR_DATE = LocalDate.of(2026, 12, 1);

    @Test
    void itemShowsFactsAndRecommendation() {
        Item item = VisitJudging.item(new Candidate(42, "Marchfeld", "Ackerbau", null),
                new PrioritizedCustomer(42, 1, "Noch nie besucht", List.of("letzter Besuch: nie", "Segment: Ackerbau")),
                TOUR_DATE);

        assertEquals("42", item.id());
        assertEquals("Region: Marchfeld | Segment: Ackerbau | letzter Besuch: nie | Tourtag: 2026-12-01", item.facts());
        assertEquals("Noch nie besucht (Grundlage: letzter Besuch: nie; Segment: Ackerbau)", item.recommendation());
    }

    @Test
    void rankOfTheCreationIsNotShown() {
        Item item = VisitJudging.item(new Candidate(7, "Pinzgau", "Grünland", LocalDate.of(2025, 11, 20)),
                new PrioritizedCustomer(7, 7, "Über ein Jahr nicht besucht"), TOUR_DATE);

        assertFalse(item.facts().contains("Rang"), item.facts());
        assertFalse(item.recommendation().contains("Rang"), item.recommendation());
        assertFalse(item.recommendation().contains("7"), "weder Rang noch Anzahl: " + item.recommendation());
    }

    @Test
    void missingValuesAreNamed() {
        Item item = VisitJudging.item(new Candidate(3, null, " ", LocalDate.of(2026, 11, 1)),
                new PrioritizedCustomer(3, 2, " "), TOUR_DATE);

        assertEquals("Region: unbekannt | Segment: unbekannt | letzter Besuch: 2026-11-01 (30 Tage vor dem Tourtag) "
                + "| Tourtag: 2026-12-01", item.facts());
        assertEquals("keine Begründung (Grundlage: keine angegeben)", item.recommendation());
    }
}
