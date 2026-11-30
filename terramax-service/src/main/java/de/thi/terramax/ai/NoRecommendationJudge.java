package de.thi.terramax.ai;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Typed;
import java.util.List;

/**
 * Bewertung ausgeschaltet ({@code terramax.judge.mode=off}, Standard): Keine Empfehlung bekommt eine Note. Die
 * Konfidenz ist dann „unbekannt“ und es wird nichts ausgeblendet, weil ohne Bewertung keine Grundlage dafür da ist.
 */
@ApplicationScoped
@Typed(NoRecommendationJudge.class)
public class NoRecommendationJudge implements RecommendationJudge {

    @Override
    public List<Judgement> judge(Rubric rubric, List<Item> items) {
        return List.of();
    }
}
