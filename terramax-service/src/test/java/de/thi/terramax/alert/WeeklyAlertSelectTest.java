package de.thi.terramax.alert;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import de.thi.terramax.ai.RecommendationJudge.Item;
import de.thi.terramax.ai.RecommendationJudge.Judgement;
import de.thi.terramax.alert.WeeklyAlertRules.Candidate;
import de.thi.terramax.alert.WeeklyAlertRules.CustomerInfo;
import de.thi.terramax.alert.WeeklyAlertService.Entry;
import de.thi.terramax.alert.WeeklyAlertService.Selection;
import de.thi.terramax.recommendation.ConfidenceLevel;
import de.thi.terramax.recommendation.RecommendationPolicy;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.LongStream;
import org.junit.jupiter.api.Test;

/** Aufteilung der Wochen-Hinweise nach Note: sichtbar, „Mehr anzeigen“, ausgeblendet. */
class WeeklyAlertSelectTest {

    private static final RecommendationPolicy POLICY = new RecommendationPolicy(7, 4);

    private static List<Candidate> candidates(int count) {
        return LongStream.rangeClosed(1, count)
                .mapToObj(id -> new Candidate(AlertKind.LONG_UNVISITED,
                        new CustomerInfo(id, "Mostviertel", "Ackerbau", false), "Noch nie besucht",
                        List.of("letzter Besuch: nie"), "Art: Lange nicht besucht | letzter Besuch: nie"))
                .toList();
    }

    private static Map<Long, Judgement> scores(long... idAndScore) {
        Map<Long, Judgement> result = new HashMap<>();
        for (int i = 0; i < idAndScore.length; i += 2) {
            result.put(idAndScore[i], new Judgement(String.valueOf(idAndScore[i]), (int) idAndScore[i + 1], "ok"));
        }
        return result;
    }

    private static List<Long> ids(List<Entry> entries) {
        return entries.stream().map(e -> e.candidate().customer().id()).toList();
    }

    @Test
    void scoresDecideWhereAnAlertGoes() {
        Selection s = WeeklyAlertService.select(candidates(4), scores(1, 9, 2, 5, 3, 2, 4, 7), POLICY, 5);

        assertEquals(List.of(1L, 4L), ids(s.shown()));
        assertEquals(List.of(2L), ids(s.more()));
        assertEquals(List.of(3L), ids(s.hidden()));
        assertEquals(ConfidenceLevel.HOCH, s.shown().get(0).level());
        assertEquals(ConfidenceLevel.MITTEL, s.more().get(0).level());
        assertEquals(ConfidenceLevel.NIEDRIG, s.hidden().get(0).level());
        assertEquals(List.of(1, 4), s.shown().stream().map(Entry::rank).toList(), "Rang laut Regeln bleibt");
    }

    @Test
    void withoutJudgeEverythingIsShownUpToTheLimit() {
        Selection s = WeeklyAlertService.select(candidates(7), Map.of(), POLICY, 5);

        assertEquals(List.of(1L, 2L, 3L, 4L, 5L), ids(s.shown()));
        assertEquals(List.of(6L, 7L), ids(s.more()), "Rest unter „Mehr anzeigen“, nichts ausgeblendet");
        assertTrue(s.hidden().isEmpty());
        assertTrue(s.shown().stream().allMatch(e -> e.level() == ConfidenceLevel.UNBEKANNT));
    }

    @Test
    void moreIsSortedBestFirstAndOverflowJoinsIt() {
        Selection s = WeeklyAlertService.select(candidates(5), scores(1, 8, 2, 8, 3, 4, 4, 6, 5, 9), POLICY, 2);

        assertEquals(List.of(1L, 2L), ids(s.shown()));
        assertEquals(List.of(5L, 4L, 3L), ids(s.more()), "9 (zu viele für sichtbar), dann 6, dann 4");
    }

    @Test
    void allHiddenLeavesNothingVisible() {
        Selection s = WeeklyAlertService.select(candidates(2), scores(1, 1, 2, 3), POLICY, 5);

        assertTrue(s.shown().isEmpty());
        assertTrue(s.more().isEmpty());
        assertEquals(2, s.hidden().size());
    }

    @Test
    void judgeSeesFactsAndReasonButNoName() {
        Candidate c = candidates(1).get(0);
        Item item = AlertJudging.item(c);

        assertEquals("1", item.id());
        assertEquals(c.facts(), item.facts());
        assertEquals("Noch nie besucht", item.recommendation());
        assertFalse(item.recommendation().contains("Rang"), "wie beim Besuchsplan ohne Rang");
    }

    @Test
    void rubricHasBothAnchorsAndTheWeeklyFocus() {
        assertTrue(AlertJudging.RUBRIC.task().contains("in dieser Woche"));
        assertTrue(AlertJudging.RUBRIC.criteria().contains("ist kein überzeugender Grund"));
        assertTrue(AlertJudging.RUBRIC.lowAnchor().contains("Von einem Kaufwunsch steht nichts in den Fakten"));
        assertTrue(AlertJudging.RUBRIC.highAnchor().contains("Art: Folgetermin"));
    }
}
