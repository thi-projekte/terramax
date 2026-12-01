package de.thi.terramax.ai;

import dev.langchain4j.exception.HttpException;
import dev.langchain4j.service.output.OutputParsingException;

/**
 * Meldungen für fehlgeschlagene LLM-Aufrufe, gemeinsam für Erstellung ({@link LlmVisitPrioritizer}) und Bewertung
 * ({@link LlmRecommendationJudge}).
 * <p>
 * Die Ursache wird bewusst nicht weitergegeben: Fehlertexte des Anbieters können Teile der Anfrage enthalten.
 */
final class LlmErrors {

    private LlmErrors() {
    }

    static String message(RuntimeException e) {
        for (Throwable t = e; t != null; t = t.getCause()) {
            if (t instanceof HttpException http) {
                return switch (http.statusCode()) {
                    case 401, 403 -> "LLM nicht konfiguriert (OPENAI_API_KEY prüfen)";
                    case 429 -> "LLM ausgelastet, bitte später erneut versuchen";
                    default -> "LLM antwortet mit Status " + http.statusCode();
                };
            }
            if (t instanceof OutputParsingException) {
                return "Antwort des LLM passt nicht zum Schema";
            }
        }
        return "LLM nicht erreichbar (" + e.getClass().getSimpleName() + ")";
    }

    /**
     * Eine Zeile ohne Blocktrenner ({@code ---}), damit Werte die Struktur des Prompts nicht verändern können.
     * {@code null} wird zu einem leeren Text.
     */
    static String oneLine(String value) {
        if (value == null) {
            return "";
        }
        return value.replace('\r', ' ').replace('\n', ' ').replace("---", "–").strip();
    }
}
