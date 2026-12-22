package de.thi.terramax.mcp;

import io.quarkiverse.mcp.server.ToolCallException;
import io.vertx.core.json.JsonArray;
import io.vertx.core.json.JsonObject;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.WebApplicationException;

import java.util.Set;

@ApplicationScoped
public class TourChat {

    private static final Set<String> ACTIONS = Set.of(
            "list_tours",
            "tour_details",
            "visit_results",
            "next_visit",
            "recommend_visits",
            "plan_tour",
            "preview_cancellation");

    @Inject
    TourTools tools;

    static boolean handles(String action) {
        return ACTIONS.contains(action);
    }

    public JsonObject execute(JsonObject intent, JsonObject context) {
        String action = intent.getString("action");

        Long tourId = number(intent.getValue("tourId"));

        if ("visit_results".equals(action) && intent.containsKey("tourId") && tourId == null) {
            return reply("tour_help", "Bitte gib eine gültige Tour-ID an.", new JsonObject());
        }
        if (tourId == null && !"visit_results".equals(action)) {
            tourId = number(context.getValue("tourId"));
        }

        try {
            return switch (action) {
                case "list_tours" -> listTours();
                case "tour_details" -> details(tourId);
                case "visit_results" -> visitResults(tourId);
                case "next_visit" -> nextVisit(tourId);
                case "recommend_visits" -> recommend(tourId);
                case "plan_tour" -> plan(intent);
                case "preview_cancellation" -> cancellation(tourId,
                        number(intent.getValue("customerId")),
                        intent.getString("customerName"));
                default -> reply("tour_help",
                        "Bitte konkretisiere deine Tourenanfrage.",
                        new JsonObject());
            };
        } catch (ToolCallException e) {
            return reply("tour_help", e.getMessage(),
                    new JsonObject()
                            .put("tourId", tourId)
                            .put("requestedAction", action));
        } catch (WebApplicationException e) {
            String message = switch (e.getResponse().getStatus()) {
                case 401, 403 -> "Du hast keine Berechtigung für diese Aktion.";
                case 404 -> "Die Tour oder der Kunde ist nicht verfügbar.";
                case 400 -> "Bitte prüfe die Tourenparameter.";
                default -> "Die Tourenanfrage konnte nicht verarbeitet werden.";
            };

            return reply("tour_help", message, new JsonObject());
        }
    }

    private JsonObject listTours() {
        JsonObject data = new JsonObject(tools.listTours());

        JsonArray tours = data.getJsonArray("tours", new JsonArray());

        StringBuilder text = new StringBuilder(
                "Deine verfügbaren Besuchstouren:");

        if (tours.isEmpty()) {
            text.append("\n\nEs sind keine Touren vorhanden.");
        }

        for (int i = 0; i < Math.min(tours.size(), 15); i++) {
            JsonObject tour = tours.getJsonObject(i);

            text.append("\n\n• Tour ")
                    .append(tour.getValue("id"))
                    .append(" – ")
                    .append(tour.getValue("tourDate"))
                    .append("\nStatus: ")
                    .append(status(tour.getString("status")))
                    .append(" | Kunden: ")
                    .append(tour.getValue("customerCount"));
        }

        if (tours.size() > 15) {
            text.append("\n\nWeitere Touren sind in der Tourenübersicht verfügbar.");
        }

        return reply("list_tours", text.toString(), data);
    }

    private JsonObject details(Long tourId) {
        JsonObject data = new JsonObject(tools.tourDetails(tourId));

        data.put("tourId", data.getValue("id"));

        StringBuilder text = new StringBuilder("Besuchstour ")
                .append(data.getValue("id"))
                .append("\nDatum: ")
                .append(data.getValue("tourDate"))
                .append("\nStatus: ")
                .append(status(data.getString("status")));

        JsonArray customers = data.getJsonArray(
                "customers", new JsonArray());

        for (int i = 0; i < customers.size(); i++) {
            JsonObject customer = customers.getJsonObject(i);

            text.append("\n\n")
                    .append(customer.getValue("position"))
                    .append(". ")
                    .append(customer.getString("name", "Unbekannt"))
                    .append("\nKunden-ID: ")
                    .append(customer.getValue("customerId"))
                    .append("\nStatus: ")
                    .append(status(customer.getString("status")));
        }

        return reply("tour_details", text.toString(), data);
    }

    private JsonObject visitResults(Long tourId) {
        JsonObject data = new JsonObject(tools.visitResults(tourId));
        data.put("showRoute", true);
        JsonObject overview = data.getJsonObject("overview");
        String text = "Besuchsergebnisse der Tour " + data.getValue("tourId")
                + "\nDatum: " + data.getValue("tourDate")
                + "\nStatus: " + status(data.getString("status"))
                + "\nDokumentiert: " + overview.getValue("anzahlDokumentiert")
                + "\nÜbersprungen: " + overview.getValue("anzahlUebersprungen")
                + "\nOffen: " + overview.getValue("anzahlOffen");
        return reply("visit_results", text, data);
    }

    private JsonObject nextVisit(Long tourId) {
        JsonObject data = new JsonObject(tools.nextVisit(tourId));

        JsonObject next = data.getJsonObject("next");

        if (next == null) {
            return reply("next_visit",
                    "Es gibt keine weiteren offenen Besuche.",
                    data);
        }

        String text = "Aktueller oder nächster offener Besuch: "
                + next.getString("name", "Unbekannt")
                + "\n\nKunden-ID: " + next.getValue("customerId")
                + "\nPosition: " + next.getValue("position")
                + "\nRegion: "
                + next.getString("region", "Nicht verfügbar")
                + "\nLetzter Besuch: "
                + lastVisit(next.getValue("lastVisit"))
                + "\n\nDie Empfehlung folgt der bestehenden Tourreihenfolge.";

        return reply("next_visit", text, data);
    }

    private JsonObject recommend(Long tourId) {
        JsonObject data = new JsonObject(
                tools.recommendVisits(tourId));

        JsonArray ranked = data.getJsonArray(
                "recommendations", new JsonArray());

        JsonArray alternatives = data.getJsonArray(
                "alternatives", new JsonArray());

        StringBuilder text = new StringBuilder();

        if (ranked.isEmpty()) {
            text.append("Für die offenen Besuche liegen keine gespeicherten Prioritätsempfehlungen vor.");
        } else {
            text.append("Besuchsempfehlungen nach Priorität:");

            for (int i = 0; i < Math.min(ranked.size(), 5); i++) {
                JsonObject row = ranked.getJsonObject(i);

                text.append("\n\nRang ")
                        .append(row.getValue("rank"))
                        .append(": ")
                        .append(row.getString("name", "Unbekannt"))
                        .append("\nKunden-ID: ")
                        .append(row.getValue("customerId"))
                        .append("\nBegründung: ")
                        .append(row.getString("reason", "Nicht verfügbar"));
            }
        }

        if (!alternatives.isEmpty()) {
            text.append("\n\nMögliche Alternativen:");

            for (int i = 0; i < Math.min(alternatives.size(), 3); i++) {
                JsonObject row = alternatives.getJsonObject(i);

                text.append("\n• ")
                        .append(row.getString("name", "Unbekannt"))
                        .append(" – ")
                        .append(row.getString("reason", "Nicht verfügbar"))
                        .append(" (Kunden-ID ")
                        .append(row.getValue("customerId"))
                        .append(")");
            }
        }

        text.append("\n\nPriorität ist nicht automatisch die Fahrreihenfolge.");

        return reply("recommend_visits", text.toString(), data);
    }

    private JsonObject plan(JsonObject intent) {
        JsonObject data = new JsonObject(tools.planTour(
                intent.getString("date"),
                intent.getInteger("maxVisits")));

        JsonObject plan = data.getJsonObject("plan");

        JsonArray visits = plan.getJsonArray(
                "visits", new JsonArray());

        StringBuilder text = new StringBuilder("Tourenvorschlag für ")
                .append(plan.getValue("date"));

        for (int i = 0; i < visits.size(); i++) {
            JsonObject visit = visits.getJsonObject(i);
            JsonObject customer = visit.getJsonObject("customer");

            text.append("\n\n")
                    .append(visit.getValue("position"))
                    .append(". ")
                    .append(customer.getString("name", "Unbekannt"))
                    .append("\nRegion: ")
                    .append(customer.getString("location", "Nicht verfügbar"))
                    .append("\nLetzter Besuch: ")
                    .append(lastVisit(customer.getValue("lastVisit")));
        }

        text.append("\n\nGesamte Planstrecke: ")
                .append(plan.getValue("totalDistanceKm"))
                .append(" km Luftlinie, ohne Rückweg.")
                .append("\nDie Tour wurde noch nicht angelegt.");

        if (visits.isEmpty()) {
            text.append("\nEs wurden keine geeigneten Kunden gefunden.");
        }

        return reply("plan_tour", text.toString(), data);
    }

    private JsonObject cancellation(
            Long tourId, Long customerId, String customerName) {

        if (customerName != null && !customerName.isBlank()) {

            JsonObject tour = new JsonObject(
                    tools.tourDetails(tourId));

            tourId = number(tour.getValue("id"));

            JsonArray customers = tour.getJsonArray(
                    "customers", new JsonArray());

            String requested = customerName.strip()
                    .replaceAll("(?i)\\s*\\(fiktiv\\)$", "");

            java.util.List<JsonObject> matches = new java.util.ArrayList<>();

            for (int i = 0; i < customers.size(); i++) {

                JsonObject row = customers.getJsonObject(i);

                String name = row.getString("name", "").strip()
                        .replaceAll("(?i)\\s*\\(fiktiv\\)$", "");

                if ("OFFEN".equals(row.getString("status"))
                        && name.equalsIgnoreCase(requested)) {

                    matches.add(row);
                }
            }

            if (matches.size() != 1) {
                return reply("tour_help",
                        "Der Kunde konnte nicht eindeutig unter den offenen Besuchen gefunden werden.",
                        new JsonObject()
                                .put("tourId", tourId)
                                .put("requestedAction", "preview_cancellation"));
            }

            Long matchedId = number(matches.getFirst().getValue("customerId"));

            if (customerId != null && !customerId.equals(matchedId)) {
                return reply("tour_help",
                        "Kundenname und Kunden-ID stimmen nicht überein.",
                        new JsonObject().put("tourId", tourId));
            }

            customerId = matchedId;
        }

        if (customerId == null) {
            return reply("tour_help",
                    "Welcher Kunde hat abgesagt? Bitte nenne den Kundennamen oder die Kunden-ID. Ich kann dir auch die Halte der Tour anzeigen.",
                    new JsonObject()
                            .put("tourId", tourId)
                            .put("requestedAction", "preview_cancellation"));
        }

        JsonObject data = new JsonObject(
                tools.previewCancellation(tourId, customerId));

        JsonObject excluded = data.getJsonObject("excludedCustomer");
        JsonObject next = data.getJsonObject("next");

        String text = "Vorschlag nach der Absage von "
                + excluded.getString("name", "Unbekannt")
                + ":\n\n";

        if (next != null) {
            text += "Nächster verbleibender Halt: "
                    + next.getString("name", "Unbekannt")
                    + "\nRegion: "
                    + next.getString("region", "Nicht verfügbar");
        } else {
            text += "Es verbleiben keine weiteren offenen Besuche.";
        }

        text += "\n\nDie Tour wurde noch nicht verändert.";

        return reply("preview_cancellation", text, data);
    }

    private static Long number(Object value) {
        if (value == null) {
            return null;
        }

        try {
            long id = Long.parseLong(value.toString());
            return id > 0 ? id : null;
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static String lastVisit(Object value) {
        return value == null
                ? "Kein letzter Besuch erfasst"
                : value.toString();
    }

    private static String status(String value) {
        if (value == null) {
            return "Unbekannt";
        }

        return switch (value) {
            case "planned" -> "Geplant";
            case "in_progress" -> "Läuft";
            case "completed" -> "Abgeschlossen";
            case "discarded" -> "Verworfen";
            case "aborted" -> "Abgebrochen";
            case "OFFEN" -> "Offen";
            case "DOKUMENTIERT" -> "Dokumentiert";
            case "UEBERSPRUNGEN" -> "Übersprungen";
            default -> value;
        };
    }

    private static JsonObject reply(
            String action, String message, JsonObject data) {

        return new JsonObject()
                .put("action", action)
                .put("mode", "rules")
                .put("message", message)
                .put("data", data)
                .put("dataNote",
                        "Daten aus der TerraMax-Tourenplanung. Vorschläge verändern keine gespeicherte Tour.");
    }
}
