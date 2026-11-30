package de.thi.terramax.ai;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Instance;
import jakarta.enterprise.inject.Produces;
import java.util.function.Supplier;
import org.eclipse.microprofile.config.inject.ConfigProperty;

/**
 * Wählt den {@link RecommendationJudge} über {@code terramax.judge.mode}: {@code off} (Standard) oder {@code llm}.
 * <p>
 * Bei {@code llm} müssen Erstellung und Bewertung verschiedene Modelle sein (Vorgabe zu #131: Ein Modell bewertet nicht
 * seine eigenen Empfehlungen). Sonst und bei einem unbekannten Modus gibt es beim ersten Zugriff eine
 * IllegalStateException.
 */
@ApplicationScoped
public class RecommendationJudgeProducer {

    static final String MODE_PROPERTY = "terramax.judge.mode";
    static final String CREATOR_MODEL_PROPERTY = "quarkus.langchain4j.openai.chat-model.model-name";
    static final String JUDGE_MODEL_PROPERTY = "quarkus.langchain4j.openai." + JudgeAssistant.MODEL
            + ".chat-model.model-name";

    @Produces
    @ApplicationScoped
    RecommendationJudge judge(@ConfigProperty(name = MODE_PROPERTY, defaultValue = "off") String mode,
            @ConfigProperty(name = CREATOR_MODEL_PROPERTY, defaultValue = "gpt-4o-mini") String creatorModel,
            @ConfigProperty(name = JUDGE_MODEL_PROPERTY, defaultValue = "gpt-4o-mini") String judgeModel,
            Instance<NoRecommendationJudge> off, Instance<LlmRecommendationJudge> llm) {
        return select(mode, creatorModel, judgeModel, off::get, llm::get);
    }

    static RecommendationJudge select(String mode, String creatorModel, String judgeModel,
            Supplier<? extends RecommendationJudge> off, Supplier<? extends RecommendationJudge> llm) {
        return switch (mode.strip()) {
            case "off" -> off.get();
            case "llm" -> {
                if (creatorModel.strip().equalsIgnoreCase(judgeModel.strip())) {
                    throw new IllegalStateException("Der Bewerter braucht ein anderes Modell als die Erstellung, "
                            + "beide sind " + judgeModel + " (" + JUDGE_MODEL_PROPERTY + " ändern)");
                }
                yield llm.get();
            }
            default -> throw new IllegalStateException(MODE_PROPERTY + " muss off oder llm sein, ist aber: " + mode);
        };
    }
}
