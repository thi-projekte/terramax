package de.thi.terramax.recommendation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import de.thi.terramax.TestData;
import de.thi.terramax.ai.JudgementException;
import de.thi.terramax.ai.LongestUnvisitedPrioritizer;
import de.thi.terramax.ai.PrioritizationException;
import de.thi.terramax.ai.RecommendationJudge;
import de.thi.terramax.ai.RecommendationJudge.Judgement;
import de.thi.terramax.ai.VisitPrioritizer;
import de.thi.terramax.ai.VisitPrioritizer.Candidate;
import de.thi.terramax.ai.VisitPrioritizer.PlanningConstraints;
import de.thi.terramax.ai.VisitPrioritizer.PrioritizedCustomer;
import de.thi.terramax.recommendation.VisitRecommender.VisitRecommendations;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.LocalDate;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Erstellen, Bewerten, Filtern und Speichern mit Datenbank, aber ohne LLM.
 */
@QuarkusTest
class VisitRecommenderTest {

    private static final LocalDate DATE = LocalDate.of(2026, 12, 1);
    private static final RecommendationPolicy POLICY = new RecommendationPolicy(7, 4);

    @Inject
    TestData testData;

    @Inject
    LongestUnvisitedPrioritizer stub;

    private TestData.Fixture f;

    @BeforeEach
    void setUp() {
        f = testData.reset();
    }

    private List<Candidate> candidates() {
        return List.of(new Candidate(f.huber(), "Hausruckviertel", "Ackerbau", LocalDate.of(2026, 9, 1)),
                new Candidate(f.maier(), "Hausruckviertel", "Ackerbau", null));
    }

    @Test
    void planIsSavedWithReasonsBasedOnAndScores() {
        RecommendationJudge judge = (rubric, items) -> items.stream()
                .map(i -> new Judgement(i.id(), i.id().equals(String.valueOf(f.maier())) ? 9 : 5, "Note")).toList();
        VisitRecommendations result = new VisitRecommender(stub, stub, judge, POLICY, 3).recommend(TestData.DEALER,
                candidates(), new PlanningConstraints(DATE, 2));

        // huber ist nur mittel, rückt aber nach, damit die Tour mindestens zwei Kunden hat
        assertEquals(List.of(new PrioritizedCustomer(f.maier(), 1, "Platzhalter: noch nie besucht",
                List.of("letzter Besuch: nie")),
                new PrioritizedCustomer(f.huber(), 2, "Platzhalter: am längsten nicht besucht",
                        List.of("letzter Besuch: 2026-09-01 (91 Tage vor dem Tourtag)"))),
                result.plan());

        List<VisitRecommendation> saved = VisitRecommendation.listByPlan(result.planId());
        assertEquals(2, saved.size());
        VisitRecommendation maier = saved.get(0);
        assertEquals(f.maier(), maier.customerId);
        assertEquals(TestData.DEALER, maier.dealerId);
        assertEquals(DATE, maier.tourDate);
        assertEquals(9, maier.score);
        assertEquals(ConfidenceLevel.HOCH, maier.confidence);
        assertEquals(Placement.PLAN, maier.placement);
        assertEquals(List.of("letzter Besuch: nie"), maier.basedOnList());
        assertEquals(ConfidenceLevel.MITTEL, saved.get(1).confidence);
        assertEquals(Placement.PLAN, saved.get(1).placement);
    }

    @Test
    void creatorAsksForAlternatives() {
        AtomicReference<PlanningConstraints> asked = new AtomicReference<>();
        VisitPrioritizer spy = (c, constraints) -> {
            asked.set(constraints);
            return stub.prioritize(c, constraints);
        };
        new VisitRecommender(spy, stub, (r, i) -> List.of(), POLICY, 3).recommend(TestData.DEALER, candidates(),
                new PlanningConstraints(DATE, 1));

        assertEquals(new PlanningConstraints(DATE, 1, 3), asked.get());
    }

    @Test
    void failedJudgementLeavesEverythingUnjudged() {
        RecommendationJudge failing = (rubric, items) -> {
            throw new JudgementException("LLM nicht erreichbar (Test)");
        };
        VisitRecommendations result = new VisitRecommender(stub, stub, failing, POLICY, 3).recommend(TestData.DEALER,
                candidates(), new PlanningConstraints(DATE, 2));

        assertEquals(2, result.plan().size());
        VisitRecommendation.listByPlan(result.planId()).forEach(r -> {
            assertNull(r.score);
            assertEquals(ConfidenceLevel.UNBEKANNT, r.confidence);
        });
    }

    @Test
    void failedCreationFallsBackToLongestUnvisited() {
        VisitPrioritizer failing = (c, constraints) -> {
            throw new PrioritizationException("LLM nicht erreichbar (Test)");
        };
        VisitRecommendations result = new VisitRecommender(failing, stub, (r, i) -> List.of(), POLICY, 3)
                .recommend(TestData.DEALER, candidates(), new PlanningConstraints(DATE, 2));

        assertEquals(List.of(f.maier(), f.huber()),
                result.plan().stream().map(PrioritizedCustomer::customerId).toList());
    }

    @Test
    void judgeSeesFactsAndRecommendationButNoNames() {
        AtomicReference<List<RecommendationJudge.Item>> seen = new AtomicReference<>();
        new VisitRecommender(stub, stub, (rubric, items) -> {
            seen.set(items);
            return List.of();
        }, POLICY, 3).recommend(TestData.DEALER, candidates(), new PlanningConstraints(DATE, 2));

        RecommendationJudge.Item maier = seen.get().get(0);
        assertEquals(String.valueOf(f.maier()), maier.id());
        assertTrue(maier.facts().contains("letzter Besuch: nie"));
        assertTrue(maier.recommendation().contains("Platzhalter: noch nie besucht"));
        assertTrue(maier.recommendation().contains("Grundlage: letzter Besuch: nie"));
        seen.get().forEach(i -> assertTrue(!(i.facts() + i.recommendation()).contains("Hof ")));
    }
}
