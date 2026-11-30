package de.thi.terramax.recommendation;

import static org.junit.jupiter.api.Assertions.assertEquals;

import de.thi.terramax.ai.RecommendationJudge.Judgement;
import de.thi.terramax.ai.VisitPrioritizer.PrioritizedCustomer;
import de.thi.terramax.recommendation.VisitRecommender.Entry;
import de.thi.terramax.recommendation.VisitRecommender.Selection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/**
 * Aufteilung in Plan, Alternativen und ausgeblendet (#131) ohne Quarkus.
 */
class VisitRecommenderSelectTest {

    private static final RecommendationPolicy POLICY = new RecommendationPolicy(7, 4);

    /** Kunden 1 bis n in dieser Reihenfolge, wie von der Erstellung geliefert. */
    private static List<PrioritizedCustomer> ranked(int n) {
        return java.util.stream.IntStream.rangeClosed(1, n)
                .mapToObj(i -> new PrioritizedCustomer(i, i, "Grund " + i, List.of("letzter Besuch: nie"))).toList();
    }

    private static Map<Long, Judgement> scores(int... idAndScore) {
        Map<Long, Judgement> map = new HashMap<>();
        for (int i = 0; i < idAndScore.length; i += 2) {
            map.put((long) idAndScore[i], new Judgement(String.valueOf(idAndScore[i]), idAndScore[i + 1], "ok"));
        }
        return map;
    }

    private static List<Long> ids(List<Entry> entries) {
        return entries.stream().map(e -> e.customer().customerId()).toList();
    }

    @Test
    void weakPicksAreReplacedByStrongAlternatives() {
        // 3 Kunden für die Tour, 2 Alternativen: Kunde 2 ist schwach (mittel), Kunde 3 sehr schwach (niedrig)
        Selection s = VisitRecommender.select(ranked(5), scores(1, 9, 2, 5, 3, 2, 4, 8, 5, 7), POLICY, 3);

        assertEquals(List.of(1L, 4L, 5L), ids(s.plan()));
        assertEquals(List.of(2L), ids(s.alternatives()));
        assertEquals(List.of(3L), ids(s.hidden()));
    }

    @Test
    void levelsAreSetFromTheScore() {
        Selection s = VisitRecommender.select(ranked(3), scores(1, 9, 2, 5, 3, 1), POLICY, 1);

        assertEquals(ConfidenceLevel.HOCH, s.plan().get(0).level());
        assertEquals(ConfidenceLevel.MITTEL, s.alternatives().get(0).level());
        assertEquals(ConfidenceLevel.NIEDRIG, s.hidden().get(0).level());
    }

    @Test
    void withoutJudgementThePlanIsTheFirstMaxCustomers() {
        Selection s = VisitRecommender.select(ranked(5), Map.of(), POLICY, 3);

        assertEquals(List.of(1L, 2L, 3L), ids(s.plan()));
        assertEquals(List.of(4L, 5L), ids(s.alternatives()));
        assertEquals(List.of(), ids(s.hidden()));
        s.plan().forEach(e -> assertEquals(ConfidenceLevel.UNBEKANNT, e.level()));
    }

    @Test
    void alternativesAreSortedByScoreThenRank() {
        // Plan ist mit 1 voll; 2 ohne Note, 3 und 4 mittel, 5 hoch aber über maxCustomers
        Selection s = VisitRecommender.select(ranked(5), scores(1, 10, 3, 4, 4, 6, 5, 8), POLICY, 1);

        assertEquals(List.of(1L), ids(s.plan()));
        assertEquals(List.of(5L, 4L, 3L, 2L), ids(s.alternatives()));
    }

    @Test
    void bestAlternativesFillThePlanUpToTwoSoATourStaysPossible() {
        Selection s = VisitRecommender.select(ranked(4), scores(1, 8, 2, 4, 3, 6, 4, 1), POLICY, 3);

        assertEquals(List.of(1L, 3L), ids(s.plan()), "Kunde 3 (6) rückt vor Kunde 2 (4) nach");
        assertEquals(List.of(2L), ids(s.alternatives()));
        assertEquals(List.of(4L), ids(s.hidden()), "ausgeblendete rücken nie nach");
    }

    @Test
    void hiddenNeverFillThePlan() {
        Selection s = VisitRecommender.select(ranked(3), scores(1, 2, 2, 3, 3, 1), POLICY, 3);

        assertEquals(List.of(), ids(s.plan()));
        assertEquals(List.of(1L, 2L, 3L), ids(s.hidden()));
    }

    @Test
    void planKeepsTheOrderOfCreation() {
        Selection s = VisitRecommender.select(ranked(4), scores(1, 7, 2, 2, 3, 2, 4, 10), POLICY, 2);

        assertEquals(List.of(1L, 4L), ids(s.plan()));
    }

    @Test
    void emptyInputGivesEmptySelection() {
        Selection s = VisitRecommender.select(List.of(), Map.of(), POLICY, 5);

        assertEquals(List.of(), s.plan());
        assertEquals(List.of(), s.alternatives());
        assertEquals(List.of(), s.hidden());
    }
}
