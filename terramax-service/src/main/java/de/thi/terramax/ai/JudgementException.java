package de.thi.terramax.ai;

/**
 * Die Bewertung der Empfehlungen ist fehlgeschlagen. Die Meldung enthält nie Kundendaten oder Fehlertexte des
 * LLM-Anbieters.
 */
public class JudgementException extends RuntimeException {

    public JudgementException(String message) {
        super(message);
    }
}
