package de.thi.terramax.ai;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

class RegionAssessorProducerTest {

    private final NoRegionAssessor off = new NoRegionAssessor();
    private final LlmRegionAssessor llm = new LlmRegionAssessor(facts -> null);

    @Test
    void selectsByMode() {
        assertSame(off, RegionAssessorProducer.select("off", () -> off, () -> llm));
        assertSame(llm, RegionAssessorProducer.select(" llm ", () -> off, () -> llm));
    }

    @Test
    void unknownModeIsRejected() {
        assertThrows(IllegalStateException.class, () -> RegionAssessorProducer.select("on", () -> off, () -> llm));
    }
}
