package de.thi.terramax.ai;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class RecommendationJudgeProducerTest {

    private final NoRecommendationJudge off = new NoRecommendationJudge();
    private final LlmRecommendationJudge llm = new LlmRecommendationJudge((t, c, l, h, i) -> null);

    @Test
    void selectsByMode() {
        assertSame(off, RecommendationJudgeProducer.select("off", "gpt-4o-mini", "gpt-4o", () -> off, () -> llm));
        assertSame(llm, RecommendationJudgeProducer.select(" llm ", "gpt-4o-mini", "gpt-4o", () -> off, () -> llm));
    }

    @Test
    void sameModelForCreationAndJudgementIsRejected() {
        var error = assertThrows(IllegalStateException.class,
                () -> RecommendationJudgeProducer.select("llm", "gpt-4o", " GPT-4o ", () -> off, () -> llm));
        assertTrue(error.getMessage().contains("anderes Modell"));
    }

    @Test
    void sameModelDoesNotMatterWhenJudgeIsOff() {
        assertSame(off, RecommendationJudgeProducer.select("off", "gpt-4o", "gpt-4o", () -> off, () -> llm));
    }

    @Test
    void unknownModeIsRejected() {
        assertThrows(IllegalStateException.class,
                () -> RecommendationJudgeProducer.select("on", "gpt-4o-mini", "gpt-4o", () -> off, () -> llm));
    }
}
