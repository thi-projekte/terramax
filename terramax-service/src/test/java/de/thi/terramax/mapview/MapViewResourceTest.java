package de.thi.terramax.mapview;

import static io.restassured.RestAssured.given;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import de.thi.terramax.TestData;
import de.thi.terramax.security.Roles;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.quarkus.test.security.oidc.Claim;
import io.quarkus.test.security.oidc.OidcSecurity;
import jakarta.inject.Inject;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@QuarkusTest
@TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
@OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
        @Claim(key = "dealer_id", value = TestData.DEALER), @Claim(key = "name", value = "Sam Sales") })
class MapViewResourceTest {

    private static final String VIEW = """
            {"name": " Abdeckung Gebiet Nord ", "description": "Gebiete, Kunden, Fahrzeit", "visibility": "DEALER",
             "config": {"version": 1, "layers": {"territories": true, "isochrones": true},
                        "camera": {"center": [14.3, 48.2], "zoom": 8.5}}}""";

    @Inject
    TestData testData;

    @Inject
    MapViewTestData views;

    @BeforeEach
    void setUp() {
        testData.reset();
    }

    private static int create(String body) {
        return given().contentType("application/json").body(body).when().post("/map-views").then().statusCode(201)
                .extract().path("id");
    }

    @Test
    void ownerCreatesReadsUpdatesAndDeletes() {
        int id = given().contentType("application/json").body(VIEW).when().post("/map-views").then().statusCode(201)
                .body("name", is("Abdeckung Gebiet Nord")).body("description", is("Gebiete, Kunden, Fahrzeit"))
                .body("visibility", is("DEALER")).body("recommended", is(false)).body("own", is(true))
                .body("ownerName", is("Sam Sales")).body("config.version", is(1))
                .body("config.layers.isochrones", is(true)).body("config.camera.zoom", is(8.5f))
                .body("createdAt", notNullValue()).body("updatedAt", notNullValue()).extract().path("id");

        given().when().get("/map-views/" + id).then().statusCode(200).body("name", is("Abdeckung Gebiet Nord"))
                .body("config.camera.center", contains(14.3f, 48.2f));
        given().when().get("/map-views").then().statusCode(200).body("$", hasSize(1)).body("[0].id", is(id));

        given().contentType("application/json")
                .body("""
                        {"name": "Abdeckung Gebiet Nord (Herbst)", "description": "", "config": {"version": 1, "layers": {}}}""")
                .when().put("/map-views/" + id).then().statusCode(200)
                .body("name", is("Abdeckung Gebiet Nord (Herbst)"))
                .body("description", nullValue()).body("visibility", is("DEALER")).body("config.layers.size()", is(0));

        given().when().delete("/map-views/" + id).then().statusCode(204);
        given().when().get("/map-views/" + id).then().statusCode(404).body("error", containsString("Unbekannte"));
        given().when().get("/map-views").then().statusCode(200).body("$", hasSize(0));
    }

    @Test
    void createReturnsLocationOfTheNewView() {
        var response = given().contentType("application/json").body(VIEW).when().post("/map-views").then()
                .statusCode(201).extract();
        int id = response.path("id");
        assertThat(response.header("Location"), endsWith("/map-views/" + id));
    }

    @Test
    void timestampsAreTheSameWhenCreatedAndWhenRead() {
        var created = given().contentType("application/json").body(VIEW).when().post("/map-views").then()
                .statusCode(201).extract();
        int id = created.path("id");
        given().when().get("/map-views/" + id).then().body("createdAt", is((String) created.path("createdAt")))
                .body("updatedAt", is((String) created.path("updatedAt")));
    }

    @Test
    void withoutVisibilityTheViewIsPrivateAndPartialUpdateKeepsTheRest() {
        int id = create(
                """
                        {"name": "Nur für mich", "description": "Notiz", "config": {"version": 1, "layers": {"leads": true}}}""");
        given().when().get("/map-views/" + id).then().body("visibility", is("PRIVATE"));

        given().contentType("application/json").body("{\"name\": \"Umbenannt\"}").when().put("/map-views/" + id)
                .then().statusCode(200).body("name", is("Umbenannt")).body("description", is("Notiz"))
                .body("visibility", is("PRIVATE")).body("config.layers.leads", is(true));
    }

    @Test
    void colleagueViewsAreVisibleOnlyWhenSharedAndNeverEditable() {
        long shared = views.view(TestData.DEALER, TestData.COLLEAGUE_SUB, "Geteilt", MapViewVisibility.DEALER, false);
        long hidden = views.view(TestData.DEALER, TestData.COLLEAGUE_SUB, "Privat", MapViewVisibility.PRIVATE, false);

        given().when().get("/map-views").then().statusCode(200).body("$", hasSize(1))
                .body("[0].name", is("Geteilt")).body("[0].own", is(false)).body("[0].ownerName", is("Kim Kollege"));
        given().when().get("/map-views/" + shared).then().statusCode(200).body("own", is(false));
        given().when().get("/map-views/" + hidden).then().statusCode(404);

        given().contentType("application/json").body("{\"name\": \"Gekapert\"}").when().put("/map-views/" + shared)
                .then().statusCode(404);
        given().when().delete("/map-views/" + shared).then().statusCode(404);
        given().when().delete("/map-views/" + hidden).then().statusCode(404);
        given().when().get("/map-views/" + shared).then().statusCode(200).body("name", is("Geteilt"));
    }

    @Test
    void viewsOfAnotherDealerAreInvisible() {
        long foreign = views.view(TestData.OTHER_DEALER, TestData.OTHER_SUB, "Graz", MapViewVisibility.DEALER, false);

        given().when().get("/map-views").then().statusCode(200).body("$", hasSize(0));
        given().when().get("/map-views/" + foreign).then().statusCode(404);
        given().when().delete("/map-views/" + foreign).then().statusCode(404);
    }

    @Test
    @TestSecurity(user = "other", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.OTHER_SUB),
            @Claim(key = "dealer_id", value = TestData.OTHER_DEALER) })
    void userOfAnotherDealerSeesNothingShared() {
        long shared = views.view(TestData.DEALER, TestData.COLLEAGUE_SUB, "Wels", MapViewVisibility.DEALER, true);

        given().when().get("/map-views").then().statusCode(200).body("$", hasSize(0));
        given().when().get("/map-views/" + shared).then().statusCode(404);
    }

    @Test
    void duplicateNameOfTheSameOwnerIsAConflict() {
        create(VIEW);
        given().contentType("application/json").body("""
                {"name": "Abdeckung Gebiet Nord", "config": {"version": 1}}""").when().post("/map-views").then()
                .statusCode(409).body("error", containsString("Abdeckung Gebiet Nord"));

        int other = create("{\"name\": \"Andere\", \"config\": {\"version\": 1}}");
        given().contentType("application/json").body("{\"name\": \"Abdeckung Gebiet Nord\"}").when()
                .put("/map-views/" + other).then().statusCode(409);
        // den eigenen Namen behalten ist kein Konflikt
        given().contentType("application/json").body("{\"name\": \"Andere\"}").when().put("/map-views/" + other)
                .then().statusCode(200);
    }

    @Test
    void nameDifferingOnlyInCaseIsAConflict() {
        create("{\"name\": \"Nord\", \"config\": {\"version\": 1}}");
        given().contentType("application/json").body("{\"name\": \"nord\", \"config\": {\"version\": 1}}").when()
                .post("/map-views").then().statusCode(409).body("error", containsString("nord"));
        given().when().get("/map-views").then().body("$", hasSize(1));
    }

    @Test
    void renamingTheOwnViewOnlyInCaseIsAllowed() {
        int id = create("{\"name\": \"Nord\", \"config\": {\"version\": 1}}");
        given().contentType("application/json").body("{\"name\": \"NORD\"}").when().put("/map-views/" + id).then()
                .statusCode(200).body("name", is("NORD"));
    }

    @Test
    void renamingToAnotherOwnViewInDifferentCaseIsAConflict() {
        create("{\"name\": \"Nord\", \"config\": {\"version\": 1}}");
        int other = create("{\"name\": \"Süd\", \"config\": {\"version\": 1}}");
        given().contentType("application/json").body("{\"name\": \"nORD\"}").when().put("/map-views/" + other)
                .then().statusCode(409);
        given().when().get("/map-views/" + other).then().body("name", is("Süd"));
    }

    /** Auch der Unique-Index selbst (ohne Vorab-Prüfung) lässt „Nord“ und „NORD“ nicht nebeneinander zu. */
    @Test
    void uniqueIndexIgnoresCase() {
        views.view(TestData.DEALER, TestData.COLLEAGUE_SUB, "Nord", MapViewVisibility.PRIVATE, false);
        Exception error = assertThrows(Exception.class,
                () -> views.view(TestData.DEALER, TestData.COLLEAGUE_SUB, "NORD", MapViewVisibility.PRIVATE, false));
        assertTrue(MapViewResource.isNameConflict(error));
    }

    /**
     * Gleichzeitige Anfragen mit demselben Namen: Die Vorab-Prüfung sieht die anderen noch nicht, dann greift der
     * Unique-Constraint. Erwartet: genau eine 201, sonst 409, nie 500.
     */
    @Test
    void concurrentRequestsWithTheSameNameGiveOneCreatedAndOtherwiseConflict() throws Exception {
        int requests = 8;
        CyclicBarrier start = new CyclicBarrier(requests);
        ExecutorService pool = Executors.newFixedThreadPool(requests);
        try {
            List<Future<Integer>> results = new ArrayList<>();
            for (int i = 0; i < requests; i++) {
                results.add(pool.submit(() -> {
                    start.await(10, TimeUnit.SECONDS);
                    return given().contentType("application/json").body("""
                            {"name": "Gleichzeitig", "config": {"version": 1}}""").when().post("/map-views").then()
                            .extract().statusCode();
                }));
            }
            List<Integer> codes = new ArrayList<>();
            for (Future<Integer> result : results) {
                codes.add(result.get(30, TimeUnit.SECONDS));
            }
            assertThat(codes.toString(), Collections.frequency(codes, 201), is(1));
            assertThat(codes.toString(), Collections.frequency(codes, 409), is(requests - 1));
        } finally {
            pool.shutdownNow();
        }
        given().when().get("/map-views").then().body("$", hasSize(1));
    }

    @Test
    void sameNameAsAColleagueIsAllowed() {
        views.view(TestData.DEALER, TestData.COLLEAGUE_SUB, "Abdeckung Gebiet Nord", MapViewVisibility.DEALER, false);
        create(VIEW);
        given().when().get("/map-views").then().body("$", hasSize(2));
    }

    @ParameterizedTest
    @ValueSource(strings = { "{\"name\": \"\", \"config\": {}}", "{\"name\": \"   \", \"config\": {}}",
            "{\"config\": {}}", "{\"name\": \"x\"}", "{\"name\": \"x\", \"config\": null}",
            "{\"name\": \"x\", \"config\": [1, 2]}", "{\"name\": \"x\", \"config\": 42}",
            "{\"name\": \"x\", \"config\": \"text\"}", "{\"name\": \"x\", \"visibility\": \"TEAM\", \"config\": {}}",
            "{\"name\": \"x\", \"visibility\": \"dealer\", \"config\": {}}" })
    void invalidInputIsABadRequest(String body) {
        given().contentType("application/json").body(body).when().post("/map-views").then().statusCode(400)
                .body("error", notNullValue());
    }

    @Test
    void tooLongValuesAreABadRequest() {
        given().contentType("application/json").body("{\"name\": \"" + "a".repeat(121) + "\", \"config\": {}}").when()
                .post("/map-views").then().statusCode(400).body("error", containsString("120"));
        given().contentType("application/json").body("{\"name\": \"" + "a".repeat(120) + "\", \"config\": {}}").when()
                .post("/map-views").then().statusCode(201);
        given().contentType("application/json")
                .body("{\"name\": \"x\", \"description\": \"" + "b".repeat(501) + "\", \"config\": {}}").when()
                .post("/map-views").then().statusCode(400).body("error", containsString("500"));
        given().contentType("application/json")
                .body("{\"name\": \"x\", \"config\": {\"blob\": \"" + "c".repeat(33 * 1024) + "\"}}").when()
                .post("/map-views").then().statusCode(400).body("error", containsString("32 KB"));
    }

    @Test
    void invalidUpdateIsABadRequestAndChangesNothing() {
        int id = create(VIEW);
        given().contentType("application/json").body("{\"config\": [1]}").when().put("/map-views/" + id).then()
                .statusCode(400);
        given().contentType("application/json").body("{\"name\": \" \"}").when().put("/map-views/" + id).then()
                .statusCode(400);
        given().contentType("application/json").body("{\"visibility\": \"ALL\"}").when().put("/map-views/" + id)
                .then().statusCode(400);
        given().when().get("/map-views/" + id).then().body("name", is("Abdeckung Gebiet Nord"))
                .body("config.version", is(1));
    }

    @Test
    void missingBodyIsABadRequest() {
        given().contentType("application/json").when().post("/map-views").then().statusCode(400);
        int id = create(VIEW);
        given().contentType("application/json").when().put("/map-views/" + id).then().statusCode(400);
    }

    @Test
    void salesProfessionalMayNotRecommend() {
        given().contentType("application/json").body("""
                {"name": "Empfehlung", "visibility": "DEALER", "recommended": true, "config": {}}""").when()
                .post("/map-views").then().statusCode(403).body("error", containsString("Dealer Principal"));

        int id = create(VIEW);
        given().contentType("application/json").body("{\"recommended\": true}").when().put("/map-views/" + id)
                .then().statusCode(403);
        // ausdrücklich nicht empfehlen ist erlaubt
        given().contentType("application/json").body("{\"recommended\": false}").when().put("/map-views/" + id)
                .then().statusCode(200).body("recommended", is(false));
    }

    @Test
    void recommendedViewsComeFirstThenByName() {
        views.view(TestData.DEALER, TestData.COLLEAGUE_SUB, "beta", MapViewVisibility.DEALER, false);
        views.view(TestData.DEALER, TestData.PRINCIPAL_SUB, "Zuletzt empfohlen", MapViewVisibility.DEALER, true);
        create("{\"name\": \"Alpha\", \"config\": {}}");
        views.view(TestData.DEALER, TestData.PRINCIPAL_SUB, "Empfohlen", MapViewVisibility.DEALER, true);

        given().when().get("/map-views").then().statusCode(200).body("name",
                contains("Empfohlen", "Zuletzt empfohlen", "Alpha", "beta"))
                .body("recommended", contains(true, true, false, false));
    }

    @Test
    @TestSecurity(user = "dealer", roles = { Roles.DEALER_PRINCIPAL, Roles.SALES_PROFESSIONAL })
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.PRINCIPAL_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER), @Claim(key = "name", value = "Dana Dealer") })
    void dealerPrincipalRecommendsSharedViews() {
        int id = create("""
                {"name": "Empfehlung", "visibility": "DEALER", "recommended": true, "config": {"version": 1}}""");
        given().when().get("/map-views/" + id).then().body("recommended", is(true)).body("ownerName",
                is("Dana Dealer"));

        // Ändern ohne recommended lässt die Empfehlung stehen
        given().contentType("application/json").body("{\"description\": \"Für alle\"}").when()
                .put("/map-views/" + id).then().statusCode(200).body("recommended", is(true));

        // privat geht nicht zusammen mit empfohlen
        given().contentType("application/json").body("""
                {"name": "Privat empfohlen", "visibility": "PRIVATE", "recommended": true, "config": {}}""").when()
                .post("/map-views").then().statusCode(400).body("error", containsString("DEALER"));
        given().contentType("application/json").body("""
                {"name": "Ohne Sichtbarkeit", "recommended": true, "config": {}}""").when().post("/map-views").then()
                .statusCode(400);
        given().contentType("application/json").body("{\"visibility\": \"PRIVATE\", \"recommended\": true}").when()
                .put("/map-views/" + id).then().statusCode(400);

        // auf PRIVATE setzen nimmt die Empfehlung zurück
        given().contentType("application/json").body("{\"visibility\": \"PRIVATE\"}").when().put("/map-views/" + id)
                .then().statusCode(200).body("visibility", is("PRIVATE")).body("recommended", is(false));
        // und wieder teilen macht sie nicht von selbst wieder zur Empfehlung
        given().contentType("application/json").body("{\"visibility\": \"DEALER\"}").when().put("/map-views/" + id)
                .then().statusCode(200).body("recommended", is(false));
        given().contentType("application/json").body("{\"recommended\": true}").when().put("/map-views/" + id)
                .then().statusCode(200).body("recommended", is(true));
    }

    @Test
    @TestSecurity(user = "dealer", roles = { Roles.DEALER_PRINCIPAL, Roles.SALES_PROFESSIONAL })
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.PRINCIPAL_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void dealerPrincipalCannotChangeOrDeleteViewsOfOthers() {
        long shared = views.view(TestData.DEALER, TestData.COLLEAGUE_SUB, "Kollege", MapViewVisibility.DEALER, false);
        given().contentType("application/json").body("{\"recommended\": true}").when().put("/map-views/" + shared)
                .then().statusCode(404);
        given().when().delete("/map-views/" + shared).then().statusCode(404);
    }

    @Test
    void recommendedViewOfThePrincipalCanOnlyBeChangedByItsOwner() {
        long recommended = views.view(TestData.DEALER, TestData.PRINCIPAL_SUB, "Empfohlen", MapViewVisibility.DEALER,
                true);
        given().when().get("/map-views/" + recommended).then().statusCode(200).body("recommended", is(true))
                .body("own", is(false));
        given().contentType("application/json").body("{\"name\": \"x\"}").when().put("/map-views/" + recommended)
                .then().statusCode(404);
        given().when().delete("/map-views/" + recommended).then().statusCode(404);
    }

    @Test
    void unknownIdIsNotFound() {
        given().when().get("/map-views/999999").then().statusCode(404);
        given().contentType("application/json").body("{\"name\": \"x\"}").when().put("/map-views/999999").then()
                .statusCode(404);
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = "D-UNBEKANNT") })
    void unknownDealerIsNotFound() {
        given().contentType("application/json").body(VIEW).when().post("/map-views").then().statusCode(404)
                .body("error", containsString("D-UNBEKANNT"));
    }

    @Test
    @TestSecurity(user = "testuser")
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void withoutRoleIsForbidden() {
        given().when().get("/map-views").then().statusCode(403);
        given().contentType("application/json").body(VIEW).when().post("/map-views").then().statusCode(403);
        given().when().delete("/map-views/1").then().statusCode(403);
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = @Claim(key = "sub", value = TestData.SALES_SUB))
    void withoutDealerIdIsForbidden() {
        given().when().get("/map-views").then().statusCode(403);
        given().contentType("application/json").body(VIEW).when().post("/map-views").then().statusCode(403);
    }

    @Test
    @TestSecurity(user = "engine", roles = Roles.PROCESS_ENGINE)
    @OidcSecurity(claims = @Claim(key = "sub", value = TestData.ENGINE_SUB))
    void processEngineHasNoAccess() {
        given().when().get("/map-views").then().statusCode(403);
    }
}
