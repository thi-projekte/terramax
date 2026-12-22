package de.thi.terramax.mcp;

import io.vertx.core.json.JsonObject;

import java.util.Locale;
import java.util.regex.Pattern;

final class VisitResultsIntent {
    private static final Pattern TOUR_ID = Pattern.compile("\\btour(?:[- ]id)?\\s*[:#]?\\s*(\\d+)\\b");

    private VisitResultsIntent() {
    }

    static JsonObject parse(String message) {
        String input = message.toLowerCase(Locale.ROOT);
        if (!input.contains("besuchsergebnis") && !input.contains("besuchsstatus")
                && !(input.contains("ergebnis") && (input.contains("tour") || input.contains("besuch")))) {
            return null;
        }
        JsonObject intent = new JsonObject().put("action", "visit_results");
        var match = TOUR_ID.matcher(input);
        if (match.find()) {
            try {
                intent.put("tourId", Long.parseLong(match.group(1)));
            } catch (NumberFormatException e) {
                // Invalid ID must not select a different tour by default.
                intent.put("tourId", -1L);
            }
        }
        return intent;
    }
}
