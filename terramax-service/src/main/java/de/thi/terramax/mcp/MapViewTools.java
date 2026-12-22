package de.thi.terramax.mcp;

import io.quarkiverse.mcp.server.Tool;
import de.thi.terramax.mapview.MapViewResource;
import de.thi.terramax.mapview.MapViewDto;
import de.thi.terramax.mapview.CreateMapViewRequest;
import tools.jackson.databind.ObjectMapper;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.WebApplicationException;
import io.quarkiverse.mcp.server.ToolArg;
import io.quarkiverse.mcp.server.ToolCallException;
import io.quarkus.security.identity.SecurityIdentity;
import io.vertx.core.json.JsonArray;
import io.vertx.core.json.JsonObject;
import jakarta.annotation.security.RolesAllowed;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.eclipse.microprofile.jwt.JsonWebToken;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;
import java.util.Comparator;

@ApplicationScoped
@RolesAllowed({ "sales_professional", "dealer_principal" })
public class MapViewTools {

    private static final List<String> LAYERS = List.of(
            "territories", "customers", "leads", "leadsLost",
            "whiteSpots", "marketGrid", "competitor",
            "mixedCompetitor", "johnDeere", "isochrones",
            "coverageGaps");

    private static final List<String> METRICS = List.of(
            "productPotential", "productFarmCount",
            "marketPotential", "totalAreaHa",
            "cropCategory", "cropType",
            "estimatedFarmCount", "agriculturalFarmCount",
            "mountainFarmCount", "cattleFarmCount",
            "cattleLivestockUnits", "areaPerFarmHa",
            "syntheticTractorCount", "tractorsPerFarm",
            "tractorsUpTo40Kw", "tractors41To60Kw",
            "tractors61To100Kw", "tractors101PlusKw",
            "precisionFarmingRate", "gpsFarms",
            "roboticsFarms", "variableRateFarms",
            "sharedMachineFarms", "externalTractorFarms",
            "slopeDeg", "elevationM", "temperatureC",
            "precipitationMm", "sunshineHours",
            "vegetationTemperatureC",
            "vegetationPrecipitationMm",
            "vegetationSunshineHours", "irrigableAreaHa");

    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    @Inject
    SecurityIdentity identity;

    @Inject
    JsonWebToken token;

    @ConfigProperty(name = "terramax.mcp.frontend-url", defaultValue = "http://localhost:5173")
    String frontendUrl;

    @ConfigProperty(name = "terramax.mcp.geo-url", defaultValue = "http://localhost:8083")
    String geoUrl;

    private String geoResponse(String path) {
        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(geoUrl + "/api/geo" + path))
                    .header("Authorization", "Bearer " + token.getRawToken())
                    .header("Accept", "application/json")
                    .timeout(Duration.ofSeconds(30))
                    .GET()
                    .build();

            HttpResponse<String> response = http.send(
                    request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() != 200) {
                throw new ToolCallException(
                        "Geo-Service: HTTP " + response.statusCode());
            }

            return response.body();

        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ToolCallException("Geo-Abfrage unterbrochen.");
        } catch (java.io.IOException e) {
            throw new ToolCallException("Geo-Service nicht erreichbar.");
        }
    }

    private JsonObject cropCategories() {
        JsonArray cells = geo("/h3/enriched");
        JsonObject categories = new JsonObject();

        for (int i = 0; i < cells.size(); i++) {
            JsonObject cell = cells.getJsonObject(i);
            JsonObject crops = cell.getJsonObject("cropCategories");

            if (crops != null) {
                for (String key : crops.fieldNames()) {
                    categories.put(
                            key, crops.getJsonObject(key).getString("name"));
                }
            }
        }

        return categories;
    }

    @Tool(name = "list_filters", description = "Listet Analysekennzahlen, Kulturarten, Kulturkategorien und John-Deere-Baureihen auf.")
    public String listFilters() {
        return new JsonObject()
                .put("metrics", new JsonArray(METRICS))
                .put("cropTypes", geo("/h3/crops"))
                .put("cropCategories", cropCategories())
                .put("products", geo("/products"))
                .put("productGroups", new JsonObject().put("midsize", midsizeGroup()))
                .put("cropSource", "INVEKOS 2024")
                .put("productSource", "Synthetisches Produktmodell")
                .encode();
    }

    @Tool(name = "build_map_view", description = "Erzeugt einen TerraMax-Kartenlink mit ausgewaehlten Ebenen und einer Analysekennzahl. Verfuegbare Filter liefert list_filters. Bei Anfragen nach Midsize-Traktoren series=midsize verwenden. Die passende Baureihe wird automatisch ausgewählt.")
    public String buildMapView(
            @ToolArg(description = "Technischer Schluessel der Analysekennzahl") String metric,

            @ToolArg(description = "Liste der sichtbaren Kartenebenen") List<String> layers,

            @ToolArg(description = "Kulturart oder Kulturkategorie", required = false) String crop,

            @ToolArg(description = "John-Deere-Baureihe", required = false) String series) {
        if (isMidsize(series)) {
            String selected = resolveMidsize(crop, geo("/products"));

            return new JsonObject(
                    buildMapView(metric, layers, crop, selected))
                            .put("productGroup", "midsize")
                            .put("selectedSeries", selected)
                            .put("selectionNote",
                                    "Repräsentative Baureihe, kein aggregierter Gruppen-Score.")
                            .encode();
        }

        if (metric == null || !METRICS.contains(metric)) {
            throw new ToolCallException("Unbekannte Analysekennzahl.");
        }

        if (layers == null || !LAYERS.containsAll(layers)) {
            throw new ToolCallException("Unbekannte Kartenebene.");
        }

        boolean productMetric = metric.equals("productPotential")
                || metric.equals("productFarmCount");

        boolean cropMetric = metric.equals("cropType")
                || metric.equals("cropCategory");

        if (crop != null && !cropMetric && !productMetric) {
            throw new ToolCallException(
                    "Kulturfilter sind fuer diese Kennzahl noch nicht unterstuetzt.");
        }

        if (series != null && !productMetric) {
            throw new ToolCallException(
                    "Baureihen sind nur fuer Produktkennzahlen verfuegbar.");
        }

        if (cropMetric && (crop == null || crop.isBlank())) {
            throw new ToolCallException("Bitte eine Kultur angeben.");
        }

        if (metric.equals("cropType")
                && !geo("/h3/crops").contains(crop)) {
            throw new ToolCallException("Unbekannte Kulturart.");
        }

        if (metric.equals("cropCategory")
                && !cropCategories().containsKey(crop)) {
            throw new ToolCallException("Unbekannte Kulturkategorie.");
        }

        if (productMetric && crop != null
                && !cropCategories().containsKey(crop)) {
            throw new ToolCallException("Unbekannte Kulturkategorie.");
        }

        if (productMetric) {
            JsonArray products = geo("/products");
            boolean found = false;

            for (int i = 0; i < products.size(); i++) {
                if (products.getJsonObject(i).getString("series").equals(series)) {
                    found = true;
                    break;
                }
            }

            if (!found) {
                throw new ToolCallException("Unbekannte oder fehlende Baureihe.");
            }
        }

        JsonObject visibility = new JsonObject();

        for (String layer : LAYERS) {
            visibility.put(layer, layers.contains(layer)
                    || layer.equals("marketGrid"));
        }

        JsonObject analysis = new JsonObject()
                .put("metric", metric)
                .put("crop", crop)
                .put("series", series);

        JsonObject config = new JsonObject()
                .put("version", 1)
                .put("layers", visibility)
                .put("analysis", analysis)
                .putNull("kamera");

        String route = identity.hasRole("sales_professional")
                ? "#/karte"
                : "#/strategie";

        String encoded = URLEncoder.encode(
                config.encode(), StandardCharsets.UTF_8);

        return new JsonObject()
                .put("url", frontendUrl + "/?mapConfig=" + encoded + route)
                .put("config", config)
                .put("dataNote",
                        "Produkt- und Maschinenpotenziale basieren auf synthetischen Modellen.")
                .encode();
    }

    @Tool(name = "top_regions", description = "Ermittelt H3-Zellen mit dem hoechsten modellierten Produktpotenzial oder der groessten synthetisch zugeordneten Betriebsanzahl. Optional mit Kulturfilter.")
    public String topRegions(
            @ToolArg(description = "productPotential oder productFarmCount") String metric,

            @ToolArg(description = "John-Deere-Baureihe") String series,

            @ToolArg(description = "Kulturkategorie, zum Beispiel vineyard", required = false) String crop,

            @ToolArg(description = "Anzahl der Ergebnisse zwischen 1 und 50") int limit) {
        if (isMidsize(series)) {
            String selected = resolveMidsize(crop, geo("/products"));

            return new JsonObject(
                    topRegions(metric, selected, crop, limit))
                            .put("productGroup", "midsize")
                            .put("selectedSeries", selected)
                            .put("selectionNote",
                                    "Rangliste der ausgewählten Baureihe, kein Gruppen-Score.")
                            .encode();
        }

        if (!"productPotential".equals(metric)
                && !"productFarmCount".equals(metric)) {
            throw new ToolCallException("Unbekannte Produktkennzahl.");
        }

        if (limit < 1 || limit > 50) {
            throw new ToolCallException("Limit muss zwischen 1 und 50 liegen.");
        }

        JsonArray catalog = geo("/products");
        boolean validSeries = false;

        for (int i = 0; i < catalog.size(); i++) {
            if (catalog.getJsonObject(i).getString("series").equals(series)) {
                validSeries = true;
                break;
            }
        }

        if (!validSeries) {
            throw new ToolCallException("Unbekannte Baureihe.");
        }

        JsonArray regional = geo("/h3/enriched");

        if (crop != null && !cropCategories().containsKey(crop)) {
            throw new ToolCallException("Unbekannte Kulturkategorie.");
        }

        Map<String, JsonObject> regionalById = new HashMap<>();

        for (int i = 0; i < regional.size(); i++) {
            JsonObject cell = regional.getJsonObject(i);
            regionalById.put(cell.getString("h3Index"), cell);
        }

        JsonArray potential = geo("/products/potential?series="
                + URLEncoder.encode(series, StandardCharsets.UTF_8));

        List<JsonObject> rows = new ArrayList<>();

        for (int i = 0; i < potential.size(); i++) {
            JsonObject product = potential.getJsonObject(i);
            String h3Index = product.getString("h3Index");

            JsonObject cell = regionalById.get(h3Index);

            if (cell == null) {
                continue;
            }

            Double cropArea = null;

            if (crop != null) {
                if (!Boolean.TRUE.equals(cell.getBoolean("hasCropData"))) {
                    continue;
                }

                JsonObject categories = cell.getJsonObject("cropCategories");

                if (categories == null) {
                    continue;
                }

                JsonObject category = categories.getJsonObject(crop);

                if (category == null) {
                    continue;
                }

                cropArea = category.getDouble("area_ha");

                if (cropArea == null || cropArea <= 0) {
                    continue;
                }
            }

            Double value = metric.equals("productPotential")
                    ? product.getDouble("productPotentialScore")
                    : product.getDouble("syntheticFarmCount");

            if (value == null || !Double.isFinite(value) || value <= 0) {
                continue;
            }

            rows.add(new JsonObject()
                    .put("h3Index", h3Index)
                    .put("region", cell.getString("state"))
                    .put("rankingValue", value)
                    .put("cropAreaHa", cropArea)
                    .put("totalAgriculturalAreaHa", cell.getValue("totalAreaHa"))
                    .put("productPotentialScore", product.getValue("productPotentialScore"))
                    .put("syntheticFarmCount", product.getValue("syntheticFarmCount"))
                    .put("meanAffinityScore", product.getValue("meanAffinityScore")));
        }

        rows.sort(Comparator
                .comparingDouble((JsonObject row) -> row.getDouble("rankingValue"))
                .reversed()
                .thenComparing(row -> row.getString("h3Index")));

        JsonArray results = new JsonArray();

        for (int i = 0; i < Math.min(limit, rows.size()); i++) {
            results.add(rows.get(i).put("rank", i + 1));
        }

        return new JsonObject()
                .put("metric", metric)
                .put("series", series)
                .put("crop", crop)
                .put("matchingRegions", rows.size())
                .put("results", results)
                .put("cropSource", "INVEKOS 2024")
                .put("productSource", "NVIDIA Data Designer / Python - synthetisch")
                .put("dataNote",
                        "Modellierte Produktaffinitaet, keine realen Kaufabsichten. Der Kulturfilter schraenkt die Regionen ein, veraendert aber nicht den Produkt-Score.")
                .encode();
    }

    private JsonArray geo(String path) {
        return new JsonArray(geoResponse(path));
    }

    private JsonObject geoObject(String path) {
        return new JsonObject(geoResponse(path));
    }

    @Tool(name = "region_profile", description = "Liefert das regionale Agrar-, Maschinen- und John-Deere-Produktprofil einer H3-Zelle mit Datenquellen.")
    public String regionProfile(
            @ToolArg(description = "H3-Index der Region") String h3Index,

            @ToolArg(description = "Optionale Kulturkategorie, zum Beispiel vineyard", required = false) String crop) {

        if (h3Index == null || !h3Index.matches("86[0-9a-f]{13}")) {
            throw new ToolCallException(
                    "Ungueltiger H3-Index. Erwartet wird eine H3-Zelle der Aufloesung 6.");
        }

        if (crop != null && !cropCategories().containsKey(crop)) {
            throw new ToolCallException(
                    "Unbekannte Kulturkategorie. Verwende list_filters.");
        }

        String path = "/h3/" + h3Index;

        JsonObject details = geoObject(path + "/details");
        JsonObject products = geoObject(path + "/products");

        JsonObject result = new JsonObject()
                .put("h3Index", h3Index)
                .put("regionalDetails", details)
                .put("productProfile", products)
                .put("productSource",
                        "NVIDIA Data Designer / Python - synthetisch")
                .put("dataNote",
                        "Maschinen- und Produktmodelle enthalten synthetische Daten. "
                                + "Produktaffinitaeten sind keine realen Kaufabsichten.");

        if (crop != null) {
            JsonObject cropProducts = geoObject(
                    path + "/products?crop="
                            + URLEncoder.encode(crop, StandardCharsets.UTF_8));

            result.put("crop", crop);
            result.put("cropProductProfile", cropProducts);
        }

        return result.encode();
    }

    @Inject
    MapViewResource mapViews;

    @Inject
    ObjectMapper mapper;

    @Tool(name = "save_view", description = "Erzeugt und speichert eine private Kartenansicht fuer den angemeldeten Benutzer.")
    public String saveView(
            @ToolArg(description = "Name der Kartenansicht") String name,

            @ToolArg(description = "Technischer Schluessel der Analysekennzahl") String metric,

            @ToolArg(description = "Sichtbare Kartenebenen") List<String> layers,

            @ToolArg(description = "Optionale Kulturkategorie oder Kulturart", required = false) String crop,

            @ToolArg(description = "Optionale John-Deere-Baureihe", required = false) String series,

            @ToolArg(description = "Optionale Beschreibung der Kartenansicht", required = false) String description) {

        JsonObject generated = new JsonObject(
                buildMapView(metric, layers, crop, series));

        CreateMapViewRequest request = new CreateMapViewRequest(
                name,
                description,
                "PRIVATE",
                false,
                mapper.readTree(generated.getJsonObject("config").encode()));

        try {
            MapViewDto saved = mapViews.createView(request);

            return new JsonObject()
                    .put("saved", true)
                    .put("id", saved.id())
                    .put("name", saved.name())
                    .put("visibility", saved.visibility())
                    .put("url", generated.getString("url"))
                    .put("config", generated.getJsonObject("config"))
                    .encode();

        } catch (WebApplicationException e) {
            throw new ToolCallException(
                    "Kartenansicht konnte nicht gespeichert werden. HTTP "
                            + e.getResponse().getStatus());
        }
    }

    @Tool(name = "list_views", description = "Listet eigene und mit dem eigenen Haendler geteilte Kartenansichten auf.")
    @Transactional
    public String listViews() {
        try {
            return mapper.writeValueAsString(mapViews.list());
        } catch (WebApplicationException e) {
            throw new ToolCallException(
                    "Kartenansichten konnten nicht geladen werden. HTTP "
                            + e.getResponse().getStatus());
        }
    }

    private static final List<String> MIDSIZE_SERIES = List.of("5E", "5M", "5G", "5ML", "6M", "6R");

    private static boolean isMidsize(String series) {
        return series != null && List.of(
                "midsize", "mid-size", "mid size",
                "mittelgroße traktoren", "midsize-traktoren").stream()
                .anyMatch(value -> value.equalsIgnoreCase(series.trim()));
    }

    private static List<String> availableMidsize(JsonArray products) {
        List<String> available = new java.util.ArrayList<>();

        for (int i = 0; i < products.size(); i++) {
            String series = products.getJsonObject(i).getString("series");

            if (MIDSIZE_SERIES.contains(series)) {
                available.add(series);
            }
        }

        return available;
    }

    static String resolveMidsize(String crop, JsonArray products) {
        List<String> available = availableMidsize(products);

        List<String> preferred = "vineyard".equals(crop) || "orchard".equals(crop)
                ? List.of("5G", "5ML")
                : List.of("6M", "6R", "5M", "5E", "5G", "5ML");

        for (String series : preferred) {
            if (available.contains(series)) {
                return series;
            }
        }

        throw new ToolCallException(
                "Keine geeignete Midsize-Baureihe verfügbar.");
    }

    private JsonObject midsizeGroup() {
        return new JsonObject()
                .put("label", "Midsize-Traktoren")
                .put("series", new JsonArray(
                        availableMidsize(geo("/products"))))
                .put("selectionRule",
                        "Bei Weinbau oder Obstbau bevorzugt 5G, "
                                + "alternativ 5ML; ansonsten bevorzugt 6M.")
                .put("usage",
                        "In build_map_view, top_regions und save_view "
                                + "series=midsize verwenden. "
                                + "Eine repräsentative Baureihe wird ausgewählt.")
                .put("source",
                        "https://www-cm-ue.deere.com/en-gb/products-solutions/tractors");
    }

}
