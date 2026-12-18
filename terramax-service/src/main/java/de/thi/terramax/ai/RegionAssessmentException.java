package de.thi.terramax.ai;

/**
 * Für die Region kam keine verwertbare Einschätzung zustande. Die Meldung enthält nie Fehlertexte des LLM-Anbieters.
 */
public class RegionAssessmentException extends RuntimeException {

    public RegionAssessmentException(String message) {
        super(message);
    }
}
