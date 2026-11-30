package de.thi.terramax.recommendation;

import de.thi.terramax.ai.RecommendationJudge;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;

/**
 * Was die Note des Bewerters (1 bis 10) bedeutet. Stufe und Filter hängen an denselben Schwellen, damit die Anzeige zur
 * Auswahl passt:
 * <table>
 * <caption>Standard</caption>
 * <tr>
 * <th>Note</th>
 * <th>Stufe</th>
 * <th>Wohin</th>
 * </tr>
 * <tr>
 * <td>ab 7 ({@code plan-from})</td>
 * <td>hoch</td>
 * <td>in den Plan</td>
 * </tr>
 * <tr>
 * <td>ab 4 ({@code alternative-from})</td>
 * <td>mittel</td>
 * <td>„Mehr anzeigen“</td>
 * </tr>
 * <tr>
 * <td>darunter</td>
 * <td>niedrig</td>
 * <td>ausgeblendet</td>
 * </tr>
 * <tr>
 * <td>keine Note</td>
 * <td>unbekannt</td>
 * <td>in den Plan (ohne Bewertung wird nichts aussortiert)</td>
 * </tr>
 * </table>
 * Konfiguration: {@code terramax.recommendations.plan-from} und {@code terramax.recommendations.alternative-from}.
 * Ungültige Werte (nicht {@code 1 <= alternative-from <= plan-from <= 10}) verhindern den Start.
 */
@ApplicationScoped
public class RecommendationPolicy {

    static final String PLAN_FROM = "terramax.recommendations.plan-from";
    static final String ALTERNATIVE_FROM = "terramax.recommendations.alternative-from";

    private final int planFrom;
    private final int alternativeFrom;

    @Inject
    public RecommendationPolicy(@ConfigProperty(name = PLAN_FROM, defaultValue = "7") int planFrom,
            @ConfigProperty(name = ALTERNATIVE_FROM, defaultValue = "4") int alternativeFrom) {
        if (alternativeFrom < RecommendationJudge.MIN_SCORE || alternativeFrom > planFrom
                || planFrom > RecommendationJudge.MAX_SCORE) {
            throw new IllegalStateException("Es muss gelten 1 <= " + ALTERNATIVE_FROM + " <= " + PLAN_FROM
                    + " <= 10, ist aber " + alternativeFrom + " und " + planFrom);
        }
        this.planFrom = planFrom;
        this.alternativeFrom = alternativeFrom;
    }

    /**
     * @param score
     *            Note des Bewerters, {@code null} ohne Bewertung
     */
    public ConfidenceLevel level(Integer score) {
        if (score == null) {
            return ConfidenceLevel.UNBEKANNT;
        }
        if (score >= planFrom) {
            return ConfidenceLevel.HOCH;
        }
        return score >= alternativeFrom ? ConfidenceLevel.MITTEL : ConfidenceLevel.NIEDRIG;
    }

    /**
     * @param score
     *            Note des Bewerters, {@code null} ohne Bewertung
     */
    public Placement placement(Integer score) {
        return switch (level(score)) {
            case HOCH, UNBEKANNT -> Placement.PLAN;
            case MITTEL -> Placement.ALTERNATIVE;
            case NIEDRIG -> Placement.HIDDEN;
        };
    }
}
