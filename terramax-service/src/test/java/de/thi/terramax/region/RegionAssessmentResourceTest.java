package de.thi.terramax.region;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertEquals;

import de.thi.terramax.TestData;
import de.thi.terramax.ai.RegionAssessor;
import de.thi.terramax.ai.RegionAssessor.Assessment;
import de.thi.terramax.ai.RegionAssessor.Fact;
import de.thi.terramax.ai.RegionAssessor.Level;
import de.thi.terramax.security.Roles;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.quarkus.test.security.oidc.Claim;
import io.quarkus.test.security.oidc.OidcSecurity;
import jakarta.inject.Inject;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * POST /regions/assessment (#186). Das LLM ist durch einen festen {@link RegionAssessor} ersetzt; geprüft werden
 * Zugriff, Eingabeprüfung, Kunden und Leads im Umkreis und die Antwort ohne KI (503).
 */
@QuarkusTest
@TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
@OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
        @Claim(key = "dealer_id", value = TestData.DEALER) })
class RegionAssessmentResourceTest {

    /** Mitte nahe Hof Huber (48.20, 14.10); Hof Maier (48.30, 14.30) liegt rund 18 km entfernt. */
    private static final String BODY = """
            {"h3Index": "871e15b2dffffff", "latitude": 48.21, "longitude": 14.11, "state": "Oberösterreich",
             "market": {"potentialScore": 72.4, "coverage": 1, "nearestDealerKm": 12.5, "knownCustomer": true},
             "agriculture": {"areaHa": 1234.5, "crops": [{"name": "Mais", "areaHa": 300, "share": 0.243}]}}
            """;

    @Inject
    TestData testData;

    @Inject
    RegionAssessmentCache cache;

    private List<Fact> seen = List.of();

    @BeforeEach
    void setUp() {
        testData.reset();
        cache.clear();
        seen = List.of();
    }

    private void assessorAnswers(Optional<Assessment> answer) {
        QuarkusMock.installMockForType((RegionAssessor) facts -> {
            seen = facts;
            return answer;
        }, RegionAssessor.class);
    }

    private static Optional<Assessment> assessment() {
        return Optional.of(new Assessment(Level.HOCH, "Hohes Potenzial durch Mais.", "Hypothese.", "Aktion.",
                "Modelldaten.", List.of("Kultur Mais"), Level.HOCH, "Klare Datenlage."));
    }

    @Test
    void assessmentIsBasedOnTheRegionAndOwnCustomersNearby() {
        testData.addLead("Lead nebenan", 48.22, 14.12);
        assessorAnswers(assessment());

        given().contentType("application/json").body(BODY).when().post("/regions/assessment").then().statusCode(200)
                .body("h3Index", is("871e15b2dffffff")).body("potentialLevel", is("hoch"))
                .body("basedOn", contains("Kultur Mais: 300 ha, 24,3 % der Agrarfläche"))
                .body("confidence.level", is("niedrig")).body("cached", is(false));

        Map<String, String> facts = seen.stream().collect(Collectors.toMap(Fact::label, Fact::value));
        assertEquals("1", facts.get("Eigene Kunden im Umkreis von 15 km"));
        assertEquals("1", facts.get("Offene Leads im Umkreis von 15 km"));
    }

    @Test
    void secondRequestComesFromTheCache() {
        assessorAnswers(assessment());
        given().contentType("application/json").body(BODY).post("/regions/assessment").then().statusCode(200);
        given().contentType("application/json").body(BODY).post("/regions/assessment").then().statusCode(200)
                .body("cached", is(true));
    }

    @Test
    void withoutAssessmentTheFrontendFallsBack() {
        assessorAnswers(Optional.empty());
        given().contentType("application/json").body(BODY).post("/regions/assessment").then().statusCode(503)
                .body("error", is(RegionAssessmentResource.OFF));
    }

    @Test
    void invalidRegionIsRejected() {
        given().contentType("application/json").body("{\"h3Index\": \"<script>\"}").post("/regions/assessment")
                .then().statusCode(400);
    }

    @Test
    @TestSecurity(user = "ohne-haendler", roles = Roles.SALES_PROFESSIONAL)
    void withoutDealerItIsForbidden() {
        given().contentType("application/json").body(BODY).post("/regions/assessment").then().statusCode(403);
    }

    @Test
    @TestSecurity(user = "engine", roles = Roles.PROCESS_ENGINE)
    void processEngineHasNoAccess() {
        given().contentType("application/json").body(BODY).post("/regions/assessment").then().statusCode(403);
    }
}
