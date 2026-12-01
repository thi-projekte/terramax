package de.thi.terramax.ai;

import java.util.List;

/**
 * Bewertet Empfehlungen unabhängig davon, wer sie erstellt hat (LLM as a Judge, #131).
 * <ul>
 * <li>Der Bewerter sieht nur die Fakten und die Empfehlung, nie Prompt oder Verlauf der Erstellung.</li>
 * <li>Note von {@value #MIN_SCORE} bis {@value #MAX_SCORE}. Was eine 1 und was eine 10 ist, legt die {@link Rubric} mit
 * je einem Ankerbeispiel fest.</li>
 * <li>Wofür die Note genutzt wird (Konfidenzstufe, ausblenden, „Mehr anzeigen“), entscheidet
 * {@code de.thi.terramax.recommendation.RecommendationPolicy}, nicht der Bewerter.</li>
 * </ul>
 * Implementierungen: {@link NoRecommendationJudge} (aus, Standard) und {@link LlmRecommendationJudge} (eigenes
 * OpenAI-Modell, nicht das der Erstellung). Auswahl über {@code terramax.judge.mode=off|llm}, siehe
 * {@link RecommendationJudgeProducer}.
 */
public interface RecommendationJudge {

    int MIN_SCORE = 1;
    int MAX_SCORE = 10;

    /**
     * @return höchstens eine Bewertung je Empfehlung. Empfehlungen ohne gültige Bewertung fehlen, z. B. wenn der
     *         Bewerter aus ist oder eine Note außerhalb von 1 bis 10 vergibt.
     *
     * @throws JudgementException
     *             wenn die Bewertung nicht möglich ist (z. B. LLM nicht erreichbar)
     */
    List<Judgement> judge(Rubric rubric, List<Item> items);

    /**
     * Maßstab für eine Art von Empfehlung, z. B. die Auswahl der Kunden für eine Besuchstour.
     *
     * @param task
     *            wofür die Empfehlungen gedacht sind
     * @param criteria
     *            worauf es bei der Bewertung ankommt
     * @param lowAnchor
     *            Beispiel für eine Empfehlung, die eine 1 bekommt
     * @param highAnchor
     *            Beispiel für eine Empfehlung, die eine 10 bekommt
     */
    record Rubric(String task, String criteria, String lowAnchor, String highAnchor) {

        public Rubric {
            requireText(task, "task");
            requireText(criteria, "criteria");
            requireText(lowAnchor, "lowAnchor");
            requireText(highAnchor, "highAnchor");
        }

        private static void requireText(String value, String name) {
            if (value == null || value.isBlank()) {
                throw new IllegalArgumentException(name + " fehlt");
            }
        }
    }

    /**
     * Eine Empfehlung, wie sie der Bewerter sieht. Bewusst ohne Namen und Kontaktdaten: Diese Daten gehen beim LLM an
     * einen externen Anbieter.
     *
     * @param id
     *            eindeutig innerhalb eines Aufrufs
     * @param facts
     *            die Daten, auf die sich die Empfehlung stützen darf
     * @param recommendation
     *            die Empfehlung mit Begründung und Grundlage
     */
    record Item(String id, String facts, String recommendation) {
    }

    /**
     * @param score
     *            ganze Zahl von {@value RecommendationJudge#MIN_SCORE} bis {@value RecommendationJudge#MAX_SCORE}
     * @param reason
     *            kurze Begründung der Note
     */
    record Judgement(String id, int score, String reason) {
    }
}
