package de.thi.terramax.mapview;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.*;

import de.thi.terramax.TestData;
import de.thi.terramax.security.Roles;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.quarkus.test.security.oidc.Claim;
import io.quarkus.test.security.oidc.OidcSecurity;
import io.restassured.response.Response;
import io.vertx.core.json.JsonArray;
import io.vertx.core.json.JsonObject;
import jakarta.inject.Inject;
import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
@io.quarkus.test.common.QuarkusTestResource(value = McpGeoTestResource.class, restrictToAnnotatedClass = true)
class McpMapToolsTest {

    @Inject
    TestData testData;

    @Inject
    MapViewTestData views;

    @BeforeEach
    void setUp() {
        testData.reset();
    }

    private static JsonObject message(int id, String method) {
        return new JsonObject()
                .put("jsonrpc", "2.0")
                .put("id", id)
                .put("method", method);
    }

    private static JsonObject initialize() {
        return message(1, "initialize")
                .put("params", new JsonObject()
                        .put("protocolVersion", "2025-03-26")
                        .put("capabilities", new JsonObject())
                        .put("clientInfo", new JsonObject()
                                .put("name", "terramax-test")
                                .put("version", "1.0")));
    }

    private static Response post(JsonObject body, String sessionId) {
        var request = given()
                .contentType("application/json")
                .accept("application/json, text/event-stream")
                .header("MCP-Protocol-Version", "2025-03-26")
                .body(body.encode());

        if (sessionId != null) {
            request.header("Mcp-Session-Id", sessionId);
        }

        return request.when().post("/mcp");
    }

    private static JsonObject parse(Response response) {
        assertEquals(200, response.statusCode(), response.asString());

        String body = response.asString().trim();

        if (body.startsWith("{")) {
            return new JsonObject(body);
        }

        for (String line : body.lines().toList()) {
            if (line.startsWith("data:")) {
                return new JsonObject(line.substring(5).trim());
            }
        }

        throw new AssertionError("Keine JSON-RPC-Antwort erhalten");
    }

    private static String connect() {
        Response response = post(initialize(), null);

        assertNotNull(parse(response).getJsonObject("result"));

        String session = response.header("Mcp-Session-Id");

        Response notification = post(new JsonObject()
                .put("jsonrpc", "2.0")
                .put("method", "notifications/initialized"), session);

        assertTrue(notification.statusCode() >= 200
                && notification.statusCode() < 300);

        return session;
    }

    private static JsonObject call(
            String session, String tool, JsonObject arguments) {

        return parse(post(message(3, "tools/call")
                .put("params", new JsonObject()
                        .put("name", tool)
                        .put("arguments", arguments)),
                session));
    }

    private static String content(JsonObject response) {
        JsonObject result = response.getJsonObject("result");

        assertNotNull(result, response.encode());
        assertFalse(result.getBoolean("isError", false), response.encode());

        return result.getJsonArray("content")
                .getJsonObject(0).getString("text");
    }

    private static JsonObject mapArguments() {
        return new JsonObject()
                .put("metric", "marketPotential")
                .put("layers", new JsonArray()
                        .add("marketGrid")
                        .add("johnDeere"));
    }

    @Test
    void unauthenticatedRequestIsRejected() {
        assertEquals(401, post(initialize(), null).statusCode());
    }

    @Test
    @TestSecurity(user = "unauthorized", roles = "process_engine")
    void unauthorizedRoleIsRejected() {
        assertEquals(403, post(initialize(), null).statusCode());
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    void salesCanListMapTools() {
        String session = connect();

        JsonArray tools = parse(post(message(2, "tools/list"), session))
                .getJsonObject("result")
                .getJsonArray("tools");

        Set<String> names = new HashSet<>();

        for (int i = 0; i < tools.size(); i++) {
            names.add(tools.getJsonObject(i).getString("name"));
        }

        assertTrue(names.containsAll(Set.of(
                "list_layers", "list_filters", "build_map_view",
                "top_regions", "region_profile",
                "save_view", "list_views")));
    }

    @Test
    @TestSecurity(user = "dealer", roles = Roles.DEALER_PRINCIPAL)
    void dealerCanConnect() {
        String session = connect();

        assertTrue(content(call(session, "list_layers",
                new JsonObject())).contains("marketGrid"));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    void buildsValidMapConfiguration() {
        String session = connect();

        JsonObject result = new JsonObject(content(
                call(session, "build_map_view", mapArguments())));

        JsonObject config = result.getJsonObject("config");

        assertEquals(1, config.getInteger("version"));
        assertTrue(config.getJsonObject("layers").getBoolean("marketGrid"));
        assertTrue(config.getJsonObject("layers").getBoolean("johnDeere"));
        assertFalse(config.getJsonObject("layers").getBoolean("customers"));

        assertEquals("marketPotential",
                config.getJsonObject("analysis").getString("metric"));

        assertTrue(result.getString("url").contains("mapConfig="));
        assertTrue(result.getString("url").endsWith("#/karte"));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    void rejectsUnknownMetric() {
        String session = connect();

        JsonObject response = call(session, "build_map_view",
                mapArguments().put("metric", "unknown_metric"));

        assertTrue(response.containsKey("error")
                || response.getJsonObject("result")
                        .getBoolean("isError", false));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = {
            @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER),
            @Claim(key = "name", value = "Sam Sales")
    })
    void savesPrivateViewAndHidesForeignViews() {
        views.view(TestData.DEALER, TestData.COLLEAGUE_SUB,
                "Fremde private Ansicht", MapViewVisibility.PRIVATE, false);

        views.view(TestData.DEALER, TestData.COLLEAGUE_SUB,
                "Geteilte Ansicht", MapViewVisibility.DEALER, false);

        views.view(TestData.OTHER_DEALER, TestData.OTHER_SUB,
                "Anderer Haendler", MapViewVisibility.DEALER, false);

        String session = connect();

        JsonObject saved = new JsonObject(content(call(
                session, "save_view",
                mapArguments().put("name", "MCP Testansicht"))));

        assertTrue(saved.getBoolean("saved"));
        assertEquals("PRIVATE", saved.getString("visibility"));

        JsonArray listed = new JsonArray(content(call(
                session, "list_views", new JsonObject())));

        Set<String> names = new HashSet<>();

        for (int i = 0; i < listed.size(); i++) {
            names.add(listed.getJsonObject(i).getString("name"));
        }

        assertEquals(Set.of("MCP Testansicht", "Geteilte Ansicht"), names);
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity
    void filtersContainGeoCatalog() {
        String session = connect();

        JsonObject result = new JsonObject(content(
                call(session, "list_filters", new JsonObject())));

        assertEquals("Weinbau",
                result.getJsonObject("cropCategories").getString("vineyard"));
        assertTrue(result.getJsonArray("cropTypes").contains("WEIN"));
        assertEquals("6M",
                result.getJsonArray("products").getJsonObject(0)
                        .getString("series"));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity
    void combinesProductAndCrop() {
        String session = connect();

        JsonObject arguments = mapArguments()
                .put("metric", "productPotential")
                .put("crop", "vineyard")
                .put("series", "6M");

        JsonObject result = new JsonObject(content(
                call(session, "build_map_view", arguments)));

        JsonObject analysis = result.getJsonObject("config")
                .getJsonObject("analysis");

        assertEquals("productPotential", analysis.getString("metric"));
        assertEquals("vineyard", analysis.getString("crop"));
        assertEquals("6M", analysis.getString("series"));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity
    void ranksOnlyMatchingCropRegions() {
        String session = connect();

        JsonObject result = new JsonObject(content(
                call(session, "top_regions", new JsonObject()
                        .put("metric", "productPotential")
                        .put("series", "6M")
                        .put("crop", "vineyard")
                        .put("limit", 1))));

        assertEquals(2, result.getInteger("matchingRegions"));

        JsonArray rows = result.getJsonArray("results");

        assertEquals(1, rows.size());

        JsonObject first = rows.getJsonObject(0);

        assertEquals("Burgenland", first.getString("region"));
        assertEquals(90.0, first.getDouble("rankingValue"), 0.001);
        assertEquals(1, first.getInteger("rank"));
        assertEquals(450.0, first.getDouble("cropAreaHa"), 0.001);
        assertEquals("INVEKOS 2024", result.getString("cropSource"));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity
    void ranksBySyntheticFarmCount() {
        String session = connect();

        JsonObject result = new JsonObject(content(
                call(session, "top_regions", new JsonObject()
                        .put("metric", "productFarmCount")
                        .put("series", "6M")
                        .put("crop", "vineyard")
                        .put("limit", 10))));

        JsonArray rows = result.getJsonArray("results");

        assertEquals(2, rows.size());
        assertEquals("Oberösterreich",
                rows.getJsonObject(0).getString("region"));
        assertEquals("Burgenland",
                rows.getJsonObject(1).getString("region"));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity
    void returnsRegionalProfileWithSyntheticDataNotice() {
        String session = connect();

        JsonObject result = new JsonObject(content(
                call(session, "region_profile", new JsonObject()
                        .put("h3Index", "861e32757ffffff")
                        .put("crop", "vineyard"))));

        JsonObject details = result.getJsonObject("regionalDetails");

        assertTrue(details.getBoolean("syntheticData"));

        assertEquals(233, details.getJsonObject("machineProfile")
                .getInteger("synthetic_tractor_count"));

        assertEquals("6M", result.getJsonObject("productProfile")
                .getJsonArray("products").getJsonObject(0)
                .getString("series"));

        assertFalse(result.getJsonObject("cropProductProfile")
                .getBoolean("hasCropModelData"));

        assertTrue(result.getString("dataNote").contains("synthetische"));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    void rejectsInvalidLimit() {
        String session = connect();

        JsonObject response = call(session, "top_regions",
                new JsonObject()
                        .put("metric", "productPotential")
                        .put("series", "6M")
                        .put("limit", 51));

        assertTrue(response.containsKey("error")
                || response.getJsonObject("result")
                        .getBoolean("isError", false));
    }
}
