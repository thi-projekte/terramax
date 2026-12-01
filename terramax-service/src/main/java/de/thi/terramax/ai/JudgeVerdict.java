package de.thi.terramax.ai;

import dev.langchain4j.model.output.structured.Description;
import java.util.List;

/**
 * Strukturierte Antwort des Bewerters. Die Beschreibungen gehen als JSON-Schema an OpenAI.
 */
public record JudgeVerdict(
        @Description("Eine Bewertung je Empfehlung, jede ID aus der Eingabe genau einmal") List<Rating> ratings) {

    public record Rating(@Description("ID der Empfehlung aus der Eingabe") String id,
            @Description("Note als ganze Zahl von 1 bis 10") int score,
            @Description("Begründung der Note in einem kurzen Satz auf Deutsch") String reason) {
    }
}
