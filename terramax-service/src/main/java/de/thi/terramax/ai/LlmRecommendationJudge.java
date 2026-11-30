package de.thi.terramax.ai;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Typed;
import jakarta.inject.Inject;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Bewertung per OpenAI auf dem Modell {@value JudgeAssistant#MODEL}. Einschalten über {@code terramax.judge.mode=llm}
 * mit {@code OPENAI_API_KEY}.
 * <p>
 * Die Antwort wird geprüft: Unbekannte und doppelte IDs fallen weg, ebenso Noten außerhalb von 1 bis 10. Eine solche
 * Empfehlung gilt dann als nicht bewertet (Konfidenz „unbekannt“), statt dass eine Note erfunden oder zurechtgebogen
 * wird.
 */
@ApplicationScoped
@Typed(LlmRecommendationJudge.class)
public class LlmRecommendationJudge implements RecommendationJudge {

    /** Längere Begründungen werden gekürzt, damit sie in die Anzeige passen. */
    static final int MAX_REASON_LENGTH = 300;

    private final JudgeAssistant assistant;

    @Inject
    public LlmRecommendationJudge(JudgeAssistant assistant) {
        this.assistant = assistant;
    }

    @Override
    public List<Judgement> judge(Rubric rubric, List<Item> items) {
        if (items.isEmpty()) {
            return List.of();
        }
        JudgeVerdict verdict;
        try {
            verdict = assistant.judge(rubric.task(), rubric.criteria(), rubric.lowAnchor(), rubric.highAnchor(),
                    describe(items));
        } catch (RuntimeException e) {
            throw new JudgementException(LlmErrors.message(e));
        }
        if (verdict == null || verdict.ratings() == null) {
            throw new JudgementException("Leere Antwort des Bewerters");
        }

        Set<String> known = items.stream().map(Item::id).collect(Collectors.toSet());
        Set<String> seen = new HashSet<>();
        List<Judgement> result = new ArrayList<>();
        for (JudgeVerdict.Rating rating : verdict.ratings()) {
            if (rating == null || rating.id() == null || !isScore(rating.score())) {
                continue;
            }
            String id = rating.id().strip();
            if (known.contains(id) && seen.add(id)) {
                result.add(new Judgement(id, rating.score(), shorten(rating.reason())));
            }
        }
        return result;
    }

    static boolean isScore(int score) {
        return score >= MIN_SCORE && score <= MAX_SCORE;
    }

    /** Ein Block pro Empfehlung, jede Angabe in einer Zeile. */
    static String describe(List<Item> items) {
        return items.stream()
                .map(item -> "ID: " + LlmErrors.oneLine(item.id()) + "\nFakten: " + LlmErrors.oneLine(item.facts())
                        + "\nEmpfehlung: " + LlmErrors.oneLine(item.recommendation()))
                .collect(Collectors.joining("\n---\n"));
    }

    static String shorten(String reason) {
        if (reason == null) {
            return "";
        }
        String text = reason.strip();
        return text.length() <= MAX_REASON_LENGTH ? text : text.substring(0, MAX_REASON_LENGTH - 1).strip() + "…";
    }
}
