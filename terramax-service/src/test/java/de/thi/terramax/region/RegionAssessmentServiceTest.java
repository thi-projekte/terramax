package de.thi.terramax.region;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import de.thi.terramax.ai.RegionAssessor;
import de.thi.terramax.ai.RegionAssessor.Assessment;
import de.thi.terramax.ai.RegionAssessor.Level;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;

class RegionAssessmentServiceTest {

    private static final Assessment ASSESSMENT = new Assessment(Level.HOCH, "Hohes Potenzial.", "Hypothese.",
            "Aktion.", "Einschränkung.", List.of("Kultur Weinbau"), Level.HOCH, "Sehr sicher.",
            List.of(new RegionAssessor.ProductSuggestion("5GF", RegionAssessor.Occasion.NEUKUNDEN, "Passt.",
                    "Hangneigung prüfen.")));

    private final AtomicInteger calls = new AtomicInteger();
    private final MutableClock clock = new MutableClock();

    private RegionAssessmentService service(RegionAssessor assessor, int size) {
        return new RegionAssessmentService(assessor, new RegionAssessmentCache(clock, Duration.ofHours(24), size));
    }

    private RegionAssessor counting() {
        return facts -> {
            calls.incrementAndGet();
            return Optional.of(ASSESSMENT);
        };
    }

    @Test
    void basedOnCarriesTheValueAndConfidenceIsCappedByTheData() {
        RegionAssessmentDto dto = service(counting(), 10).assess(RegionFactSheetTest.full(), null).orElseThrow();

        assertEquals("hoch", dto.potentialLevel());
        assertEquals(List.of("Kultur Weinbau: 312,5 ha, 25,3 % der Agrarfläche"), dto.basedOn());
        assertEquals("mittel", dto.confidence().level());
        assertEquals(RegionAssessmentService.DATA_LIMITED, dto.confidence().reason());
        assertFalse(dto.cached());
        assertEquals(List.of(new RegionAssessmentDto.Product("5GF", "Neukunden", "Passt.", "Hangneigung prüfen.")),
                dto.products());
    }

    @Test
    void sameDataIsAnsweredFromTheCacheUntilItExpires() {
        RegionAssessmentService service = service(counting(), 10);

        service.assess(RegionFactSheetTest.full(), null);
        RegionAssessmentDto second = service.assess(RegionFactSheetTest.full(), null).orElseThrow();
        assertTrue(second.cached());
        assertEquals(1, calls.get());

        service.assess(RegionFactSheetTest.full(), new SalesContext(15, 1, 0, 0, 0, 0, 0));
        assertEquals(2, calls.get(), "Neue Kundenzahl ist ein neuer Datenstand");

        clock.advance(Duration.ofHours(25));
        assertFalse(service.assess(RegionFactSheetTest.full(), null).orElseThrow().cached());
        assertEquals(3, calls.get());
    }

    @Test
    void cacheKeepsOnlyTheNewestEntries() {
        RegionAssessmentService service = service(counting(), 1);
        RegionFacts other = new RegionFacts("871e15b2effffff", null, null, null, null, null, null, null);

        service.assess(RegionFactSheetTest.full(), null);
        service.assess(other, null);
        service.assess(RegionFactSheetTest.full(), null);
        assertEquals(3, calls.get());
    }

    @Test
    void offMeansNoAssessment() {
        assertTrue(service(facts -> Optional.empty(), 10).assess(RegionFactSheetTest.full(), null).isEmpty());
    }

    private static final class MutableClock extends Clock {
        private Instant now = Instant.parse("2026-12-15T10:00:00Z");

        void advance(Duration d) {
            now = now.plus(d);
        }

        @Override
        public ZoneOffset getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(java.time.ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }
}
