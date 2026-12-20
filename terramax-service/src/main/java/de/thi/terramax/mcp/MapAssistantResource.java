package de.thi.terramax.mcp;

import io.vertx.core.json.JsonObject;
import io.vertx.core.json.JsonArray;
import de.thi.terramax.ai.MapIntentAssistant;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import java.util.Optional;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

@Path("/map-assistant")
@Consumes(MediaType.APPLICATION_JSON)
@Produces(MediaType.APPLICATION_JSON)
@RolesAllowed({ "sales_professional", "dealer_principal" })
public class MapAssistantResource {

    private static final org.jboss.logging.Logger LOG = org.jboss.logging.Logger.getLogger(MapAssistantResource.class);

    @Inject
    MapViewTools tools;

    @Inject
    TourChat tourChat;

    @Inject
    MapIntentAssistant ai;

    @ConfigProperty(name = "OPENAI_API_KEY")
    Optional<String> apiKey;

    private static final Pattern SERIES = Pattern.compile(
            "\\b(5EN|5ML|5E|5G|5M|6M|6R|7R|8RT|8RX|8R|9RT|9RX|9R)\\b",
            Pattern.CASE_INSENSITIVE);

    private static final Pattern H3 = Pattern.compile(
            "\\b86[0-9a-f]{13}\\b",
            Pattern.CASE_INSENSITIVE);

    @POST
    public Response chat(String body) {
        String message;
        JsonObject context;

        try {
            JsonObject request = new JsonObject(body);
            message = request.getString("message");
            context = request.getJsonObject("context", new JsonObject());

            if (context.encode().length() > 2048) {
                throw new IllegalArgumentException("Kontext zu groß");
            }

            if (message == null || message.isBlank()
                    || message.length() > 2000) {
                return Response.status(400)
                        .entity(new JsonObject()
                                .put("error", "Nachricht ungültig.")
                                .encode())
                        .build();
            }
        } catch (RuntimeException e) {
            return Response.status(400)
                    .entity(new JsonObject()
                            .put("error", "Ungültige Anfrage.")
                            .encode())
                    .build();
        }

        try {
            return Response.ok(processWithAi(message, context).encode()).build();
        } catch (RuntimeException e) {
            return Response.status(422)
                    .entity(new JsonObject()
                            .put("error",
                                    "Die Anfrage konnte nicht verarbeitet werden. "
                                            + "Bitte Kultur und Baureihe prüfen.")
                            .encode())
                    .build();
        }
    }

    JsonObject process(String message) {
        String input = message.toLowerCase(Locale.ROOT);
        String crop = findCrop(input);
        String series = findSeries(message);

        var h3 = H3.matcher(input);

        if (h3.find()) {
            JsonObject data = new JsonObject(
                    tools.regionProfile(h3.group(), crop));

            return result(
                    "region_profile",
                    "Das regionale Marktprofil wurde geladen.",
                    data);
        }

        boolean top = input.contains("top")
                || input.contains("rangliste")
                || input.contains("beste regionen")
                || input.contains("stärkste regionen");

        if (top) {
            if (series == null) {
                return help("Für die Rangliste benötige ich eine "
                        + "Baureihe oder die Produktgruppe Midsize.");
            }

            JsonObject data = new JsonObject(tools.topRegions(
                    "productPotential", series, crop, 10));

            JsonObject map = new JsonObject(tools.buildMapView(
                    "productPotential",
                    List.of("marketGrid", "johnDeere"),
                    crop,
                    data.getString("series", series)));

            data.put("mapConfig", map.getJsonObject("config"));
            data.put("mapNote",
                    "Alle passenden Regionen, nicht nur die Top 10.");

            return result(
                    "top_regions",
                    "Die Top-Regionen wurden ermittelt. "
                            + "Die Potenziale sind modellierte Werte.",
                    data);
        }

        boolean mapRequest = input.contains("karte")
                || input.contains("zeig")
                || input.contains("potenzial")
                || input.contains("potential")
                || input.contains("marktlücke")
                || input.contains("analyse");

        if (!mapRequest) {
            return help("Ich kann Karten erstellen, "
                    + "Top-Regionen ermitteln und H3-Marktprofile laden.");
        }

        List<String> layers = new ArrayList<>();
        layers.add("marketGrid");
        layers.add("johnDeere");

        if (input.contains("wettbewerb")) {
            layers.add("competitor");
            layers.add("mixedCompetitor");
        }

        if (input.contains("marktlücke")) {
            layers.add("whiteSpots");
        }

        if (input.contains("fahrzeit")) {
            layers.add("isochrones");
        }

        String metric;

        if (series != null) {
            metric = "productPotential";
        } else if (crop != null) {
            metric = "cropCategory";
        } else {
            metric = "marketPotential";
        }

        JsonObject data = new JsonObject(
                tools.buildMapView(metric, layers, crop, series));

        String selectedSeries = data.getJsonObject("config")
                .getJsonObject("analysis").getString("series");

        String description = "Die passende Kartenansicht wurde erstellt.";

        if (selectedSeries != null) {
            description += " Ausgewählte Baureihe: John Deere "
                    + selectedSeries + ".";
        }

        return result("map", description, data);
    }

    private static String findSeries(String message) {
        var matcher = SERIES.matcher(message);

        if (matcher.find()) {
            return matcher.group().toUpperCase(Locale.ROOT);
        }

        String input = message.toLowerCase(Locale.ROOT);

        if (input.contains("midsize")
                || input.contains("mid-size")
                || input.contains("mid size")
                || input.contains("mittelgroß")) {
            return "midsize";
        }

        return null;
    }

    private static String findCrop(String input) {
        if (input.contains("weinbau") || input.contains("weinregion")) {
            return "vineyard";
        }

        if (input.contains("obstbau")) {
            return "orchard";
        }

        if (input.contains("mais")) {
            return "maize";
        }

        if (input.contains("getreide") || input.contains("weizen")
                || input.contains("gerste") || input.contains("roggen")
                || input.contains("hafer")) {
            return "cereals";
        }

        if (input.contains("grünland") || input.contains("wiese")) {
            return "grassland";
        }

        if (input.contains("kartoffel")) {
            return "potatoes";
        }

        if (input.contains("gemüse")) {
            return "vegetables";
        }

        if (input.contains("raps") || input.contains("sonnenblumen")) {
            return "oilseed";
        }

        if (input.contains("soja") || input.contains("erbsen")) {
            return "pulses";
        }

        if (input.contains("rüben")) {
            return "beets";
        }

        return null;
    }

    private static JsonObject result(
            String action, String message, JsonObject data) {
        return new JsonObject()
                .put("action", action)
                .put("mode", "rules")
                .put("message", message)
                .put("data", data)
                .put("dataNote",
                        "INVEKOS 2024 und synthetische Modelle. "
                                + "Keine tatsächlichen Kaufabsichten.");
    }

    private static JsonObject help(String message) {
        return result("help", message, new JsonObject());
    }

    boolean aiConfigured() {
        return apiKey.filter(key -> !key.isBlank())
                .filter(key -> !List.of("dummy", "stub", "changeme")
                        .contains(key.toLowerCase(Locale.ROOT)))
                .isPresent();
    }

    JsonObject processWithAi(String message, JsonObject context) {

        JsonObject cancellation = TourCancellationIntent.parse(message);

        if (cancellation != null) {
            return tourChat.execute(cancellation, context);
        }

        if (aiConfigured()) {
            String stage = "OpenAI-Anfrage";

            try {
                JsonObject request = new JsonObject()
                        .put("message", message)
                        .put("context", context)
                        .put("today", java.time.LocalDate.now(
                                java.time.ZoneId.of("Europe/Vienna")).toString());

                String rawIntent = ai.interpret(request.encode());

                stage = "JSON-Auswertung";

                JsonObject intent = new JsonObject(
                        normalizeIntent(rawIntent));

                stage = "TerraMax-Tool-Ausführung";

                JsonObject response = executeIntent(intent, context)
                        .put("mode", "llm");

                if ("explain".equals(response.getString("action"))) {
                    try {
                        String explanation = ai.explain(
                                response.getString("message"));

                        if (explanation != null
                                && !explanation.isBlank()) {
                            response.put("message", explanation);
                        }
                    } catch (RuntimeException e) {
                        LOG.warnf("Marktassistent: Erklärung fehlgeschlagen (%s)",
                                e.getClass().getSimpleName());
                    }
                }

                return response;

            } catch (RuntimeException e) {
                LOG.warnf("Marktassistent: Fallback bei %s (%s)",
                        stage, e.getClass().getSimpleName());
            }
        }

        String input = message.toLowerCase(Locale.ROOT);

        if ((input.contains("warum")
                || input.contains("bewertet")
                || input.contains("erklär")
                || input.contains("begründe"))
                && "top_regions".equals(context.getString("action"))) {
            return explainRanking(context);
        }

        return process(message);
    }

    private static String normalizeIntent(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new IllegalArgumentException("Leere KI-Antwort");
        }

        String value = raw.strip();

        if (value.startsWith("```") && value.endsWith("```")) {
            int newline = value.indexOf('\n');

            if (newline >= 0) {
                value = value.substring(newline + 1,
                        value.length() - 3).strip();
            }
        }

        return value;
    }

    private JsonObject executeIntent(
            JsonObject intent, JsonObject context) {

        String action = intent.getString("action", "help");
        String metric = intent.getString("metric");
        String series = intent.getString("series");
        String crop = intent.getString("crop");

        if (TourChat.handles(action)) {
            return tourChat.execute(intent, context);
        }

        switch (action) {
            case "map": {
                if (metric == null) {
                    metric = series != null
                            ? "productPotential"
                            : crop != null ? "cropCategory"
                                    : "marketPotential";
                }

                List<String> layers = new ArrayList<>();
                JsonArray requestedLayers = intent.getJsonArray("layers");

                if (requestedLayers != null) {
                    for (int i = 0; i < requestedLayers.size(); i++) {
                        layers.add(requestedLayers.getString(i));
                    }
                }

                if (layers.isEmpty()) {
                    layers.add("marketGrid");
                    layers.add("johnDeere");
                }

                JsonObject data = new JsonObject(
                        tools.buildMapView(metric, layers, crop, series));

                String selected = data.getJsonObject("config")
                        .getJsonObject("analysis").getString("series");

                return result("map",
                        "Kartenansicht erstellt."
                                + (selected == null ? ""
                                        : " Baureihe: John Deere " + selected + "."),
                        data);
            }

            case "top_regions": {
                if (series == null) {
                    return help("Bitte eine Baureihe oder Midsize angeben.");
                }

                int limit = intent.getInteger("limit", 10);

                if (limit < 1 || limit > 50) {
                    return help("Bitte zwischen 1 und 50 Regionen abfragen.");
                }

                String rankingMetric = "productFarmCount".equals(metric)
                        ? "productFarmCount"
                        : "productPotential";

                JsonObject data = new JsonObject(tools.topRegions(
                        rankingMetric, series, crop, limit));

                JsonObject map = new JsonObject(tools.buildMapView(
                        rankingMetric,
                        List.of("marketGrid", "johnDeere"),
                        crop,
                        data.getString("series", series)));

                data.put("mapConfig", map.getJsonObject("config"));
                data.put("mapNote",
                        "Alle passenden Regionen, nicht nur die Rangliste.");

                return result("top_regions",
                        "Die passenden Regionen wurden ermittelt. "
                                + "Baureihe: "
                                + data.getString("series", series) + ".",
                        data);
            }

            case "region_profile": {
                String h3 = intent.getString("h3Index");

                if (h3 == null) {
                    return help("Bitte eine H3-Zellen-ID angeben.");
                }

                return result("region_profile",
                        "Das regionale Marktprofil wurde geladen.",
                        new JsonObject(tools.regionProfile(h3, crop)));
            }

            case "explain":
                return explainRanking(context);

            default:
                return help("Bitte konkretisiere deine Anfrage "
                        + "zur Karte, Kultur oder Baureihe.");
        }
    }

    private static String formatNumber(Object value) {
        if (value instanceof Number number) {
            return String.format(
                    Locale.GERMANY, "%.1f", number.doubleValue());
        }

        return value == null ? "nicht verfügbar" : value.toString();
    }

    private JsonObject explainRanking(JsonObject context) {
        String series = context.getString("series");
        String crop = context.getString("crop");

        if (series == null
                || !"top_regions".equals(context.getString("action"))) {
            return help("Bitte zunächst eine Rangliste abfragen.");
        }

        String metric = "productFarmCount".equals(
                context.getString("metric"))
                        ? "productFarmCount"
                        : "productPotential";

        JsonObject data = new JsonObject(tools.topRegions(
                metric, series, crop, 3));

        JsonArray rows = data.getJsonArray("results", new JsonArray());

        if (rows.isEmpty()) {
            return result("explain",
                    "Für diese Kombination sind keine passenden "
                            + "Produktzuordnungen verfügbar.",
                    data);
        }

        JsonObject first = rows.getJsonObject(0);

        StringBuilder text = new StringBuilder(
                "Die Rangliste bewertet Regionen für John Deere "
                        + series + " anhand des synthetischen Produktmodells.");

        text.append("\n\nDie bestplatzierte H3-Zelle liegt in ")
                .append(first.getString("region"))
                .append(".");

        if ("productFarmCount".equals(metric)) {
            text.append(" Sortiert wird nach der Anzahl "
                    + "synthetisch zugeordneter Betriebe.");
        } else {
            text.append(" Sortiert wird nach dem "
                    + "modellierten Produktpotenzial.");
        }

        text.append("\n\nKennzahlen der führenden Region:")

                .append("\n• Produktpotenzial: ")
                .append(formatNumber(first.getValue("productPotentialScore")))
                .append(" von 100 Punkten")

                .append("\n• Synthetisch zugeordnete Betriebe: ")
                .append(first.getValue("syntheticFarmCount"))

                .append("\n• Mittlere Affinität: ")
                .append(formatNumber(first.getValue("meanAffinityScore")));

        if (first.getValue("cropAreaHa") != null) {
            text.append("\n• Anbaufläche der gewählten Kultur: ")
                    .append(formatNumber(first.getValue("cropAreaHa")))
                    .append(" ha");
        }

        text.append("\n\nVertriebliche Einordnung:\n")
                .append("Die Region eignet sich als möglicher "
                        + "Ausgangspunkt für eine vertiefte "
                        + "Kunden- und Marktanalyse.");

        text.append("\n\nWichtig: Der Kulturfilter schränkt die "
                + "Auswahl der Regionen ein, verändert aber nicht "
                + "den Produkt-Score. Die Kennzahlen sind keine "
                + "bestätigten Kaufabsichten. Eine exakte Ursache "
                + "der individuellen Bewertung ist daraus "
                + "nicht ableitbar.");

        return result("explain", text.toString(), data);
    }

}
