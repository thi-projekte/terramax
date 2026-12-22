package de.thi.terramax.mcp;

import io.vertx.core.json.JsonObject;
import java.util.regex.Pattern;

final class TourCancellationIntent {

    private static final Pattern CANCELLATION = Pattern.compile(
            "^(.+?)\\s+hat\\s+(?:(?:gerade|heute)\\s+)?abgesagt\\b.*$",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE | Pattern.DOTALL);

    private static final Pattern CUSTOMER_ID = Pattern.compile(
            "^(?:der\\s+kunde\\s+mit\\s+(?:der\\s+)?)?"
                    + "(?:kunden[-\\s]?id|kunde)\\s*[:#]?\\s*(\\d+)$",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    private TourCancellationIntent() {
    }

    static JsonObject parse(String message) {
        if (message == null) {
            return null;
        }

        var cancellation = CANCELLATION.matcher(message.strip());

        if (!cancellation.matches()) {
            return null;
        }

        String subject = cancellation.group(1).strip();

        JsonObject intent = new JsonObject()
                .put("action", "preview_cancellation");

        var id = CUSTOMER_ID.matcher(subject);

        if (id.matches()) {
            try {
                long customerId = Long.parseLong(id.group(1));

                if (customerId > 0) {
                    intent.put("customerId", customerId);
                }
            } catch (NumberFormatException ignored) {
                // Keine ungueltige ID uebernehmen.
            }

            return intent;
        }

        if (subject.matches("\\d+")) {
            // Nummer allein kann Kunden-ID oder Tourposition sein.
            return intent;
        }

        intent.put("customerName", subject);
        return intent;
    }
}
