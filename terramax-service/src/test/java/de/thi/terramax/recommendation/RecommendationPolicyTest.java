package de.thi.terramax.recommendation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

class RecommendationPolicyTest {

    private final RecommendationPolicy policy = new RecommendationPolicy(7, 4);

    @Test
    void levelFollowsTheThresholds() {
        assertEquals(ConfidenceLevel.HOCH, policy.level(10));
        assertEquals(ConfidenceLevel.HOCH, policy.level(7));
        assertEquals(ConfidenceLevel.MITTEL, policy.level(6));
        assertEquals(ConfidenceLevel.MITTEL, policy.level(4));
        assertEquals(ConfidenceLevel.NIEDRIG, policy.level(3));
        assertEquals(ConfidenceLevel.NIEDRIG, policy.level(1));
        assertEquals(ConfidenceLevel.UNBEKANNT, policy.level(null));
    }

    @Test
    void placementMatchesTheLevel() {
        assertEquals(Placement.PLAN, policy.placement(8));
        assertEquals(Placement.ALTERNATIVE, policy.placement(5));
        assertEquals(Placement.HIDDEN, policy.placement(2));
    }

    @Test
    void withoutJudgementNothingIsFilteredOut() {
        assertEquals(Placement.PLAN, policy.placement(null));
    }

    @Test
    void levelsHaveTheValuesOfTheFrontend() {
        assertEquals("hoch", ConfidenceLevel.HOCH.value());
        assertEquals("mittel", ConfidenceLevel.MITTEL.value());
        assertEquals("niedrig", ConfidenceLevel.NIEDRIG.value());
        assertEquals("unbekannt", ConfidenceLevel.UNBEKANNT.value());
    }

    @Test
    void invalidThresholdsAreRejected() {
        assertThrows(IllegalStateException.class, () -> new RecommendationPolicy(5, 6));
        assertThrows(IllegalStateException.class, () -> new RecommendationPolicy(11, 4));
        assertThrows(IllegalStateException.class, () -> new RecommendationPolicy(7, 0));
    }

    @Test
    void equalThresholdsMeanNoAlternatives() {
        RecommendationPolicy strict = new RecommendationPolicy(6, 6);
        assertEquals(Placement.PLAN, strict.placement(6));
        assertEquals(Placement.HIDDEN, strict.placement(5));
    }
}
