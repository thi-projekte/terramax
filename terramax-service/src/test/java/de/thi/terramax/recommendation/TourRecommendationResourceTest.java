package de.thi.terramax.recommendation;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;

import de.thi.terramax.TestData;
import de.thi.terramax.ai.LongestUnvisitedPrioritizer;
import de.thi.terramax.ai.RecommendationJudge;
import de.thi.terramax.ai.RecommendationJudge.Judgement;
import de.thi.terramax.ai.VisitPrioritizer.Candidate;
import de.thi.terramax.ai.VisitPrioritizer.PlanningConstraints;
import de.thi.terramax.security.Roles;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.quarkus.test.security.oidc.Claim;
import io.quarkus.test.security.oidc.OidcSecurity;
import jakarta.inject.Inject;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * GET /tours/{id}/recommendations: Zuordnung des Plans zur Tour, Konfidenz und Alternativen (#131).
 */
@QuarkusTest
class TourRecommendationResourceTest {

    private static final String DATE = "2026-12-01";

    @Inject
    TestData testData;

    @Inject
    LongestUnvisitedPrioritizer stub;

    private TestData.Fixture f;

    @BeforeEach
    void setUp() {
        f = testData.reset();
    }

    private int createTour(List<Long> customerIds) {
        return given().contentType("application/json").body(Map.of("tourDate", DATE, "customerIds", customerIds))
                .when().post("/tours").then().statusCode(201).extract().path("id");
    }

    /**
     * Plan mit Bewertung, ohne LLM: Erstellung "am längsten nicht besucht" (alle nie besucht, also nach ID), Bewertung
     * fest vorgegeben.
     */
    private void judgedPlan(List<Long> customers, Map<Long, Integer> scores, int maxCustomers) {
        RecommendationJudge judge = (rubric, items) -> items.stream()
                .filter(i -> scores.containsKey(Long.parseLong(i.id())))
                .map(i -> new Judgement(i.id(), scores.get(Long.parseLong(i.id())), "Note " + i.id())).toList();
        VisitRecommender recommender = new VisitRecommender(stub, stub, judge, new RecommendationPolicy(7, 4), 3);
        List<Candidate> candidates = customers.stream()
                .map(id -> new Candidate(id, "Hausruckviertel", "Ackerbau", null))
                .toList();
        recommender.recommend(TestData.DEALER, candidates,
                new PlanningConstraints(LocalDate.parse(DATE), maxCustomers));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void tourFromPlanWithoutJudgeHasReasonsAndUnknownConfidence() {
        given().queryParam("date", DATE).when().get("/tours/plan").then().statusCode(200);
        int tourId = createTour(List.of(f.huber(), f.maier()));

        given().when().get("/tours/{id}/recommendations", tourId).then().statusCode(200).body("tourId", is(tourId))
                .body("planId", notNullValue()).body("judged", is(false))
                .body("visits.customerId", contains((int) f.huber(), (int) f.maier()))
                .body("visits.name", contains("Hof Huber", "Hof Maier"))
                .body("visits.confidence.level", everyItem(is("unbekannt")))
                .body("visits.confidence.score", everyItem(nullValue()))
                .body("visits.reason", everyItem(notNullValue()))
                .body("visits.find { it.customerId == %s }.basedOn".formatted(f.maier()),
                        contains("letzter Besuch: nie"))
                .body("alternatives", empty()).body("hidden", is(0));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void leadAddedByHandKeepsReasonsOfPlannedStops() {
        given().queryParam("date", DATE).when().get("/tours/plan").then().statusCode(200);
        int tourId = createTour(List.of(f.huber(), f.maier()));
        long lead = testData.addLead("Hof Neu", 48.22, 14.12);
        given().contentType("application/json").body(Map.of("customerId", lead)).when()
                .post("/tours/{id}/stops", tourId).then().statusCode(200);

        given().when().get("/tours/{id}/recommendations", tourId).then().statusCode(200)
                .body("planId", notNullValue())
                .body("visits.customerId", contains((int) f.huber(), (int) f.maier()));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void judgedPlanShowsConfidenceAlternativesAndHidesWeakOnes() {
        long c3 = testData.addCustomer("CRM-30", "Hof Drei", 48.25, 14.15);
        long c4 = testData.addCustomer("CRM-40", "Hof Vier", 48.26, 14.16);
        long c5 = testData.addCustomer("CRM-50", "Hof Fünf", 48.27, 14.17);
        // huber zu schwach (ausgeblendet), maier und c3 stark (Plan), c4 mittel, c5 ohne Note (Alternativen)
        judgedPlan(List.of(f.huber(), f.maier(), c3, c4, c5), Map.of(f.huber(), 3, f.maier(), 9, c3, 8, c4, 5), 2);
        int tourId = createTour(List.of(f.maier(), c3));

        given().when().get("/tours/{id}/recommendations", tourId).then().statusCode(200).body("judged", is(true))
                .body("visits.customerId", contains((int) f.maier(), (int) c3))
                .body("visits.confidence.level", contains("hoch", "hoch"))
                .body("visits.confidence.score", contains(9, 8))
                .body("visits[0].confidence.reason", is("Note " + f.maier()))
                .body("alternatives.customerId", contains((int) c4, (int) c5))
                .body("alternatives.name", contains("Hof Vier", "Hof Fünf"))
                .body("alternatives.confidence.level", contains("mittel", "unbekannt"))
                // huber ist zu schwach bewertet und fehlt überall, nur gezählt
                .body("alternatives.findAll { it.customerId == %s }".formatted(f.huber()), empty())
                .body("hidden", is(1));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void planCreatedAfterTheTourIsNotUsed() {
        long c3 = testData.addCustomer("CRM-30", "Hof Drei", 48.25, 14.15);
        judgedPlan(List.of(f.huber(), f.maier()), Map.of(f.huber(), 8, f.maier(), 8), 2);
        int tourId = createTour(List.of(f.huber(), f.maier()));
        // Neuer Plan mit anderen Noten, aber erst nach der Tour
        judgedPlan(List.of(f.huber(), f.maier(), c3), Map.of(f.huber(), 10, f.maier(), 10, c3, 10), 3);

        given().when().get("/tours/{id}/recommendations", tourId).then().statusCode(200)
                .body("visits.confidence.score", contains(8, 8)).body("alternatives", empty());
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void planWithOtherCustomersIsNotUsed() {
        long c3 = testData.addCustomer("CRM-30", "Hof Drei", 48.25, 14.15);
        judgedPlan(List.of(f.huber(), c3), Map.of(f.huber(), 8, c3, 8), 2);
        int tourId = createTour(List.of(f.huber(), f.maier()));

        given().when().get("/tours/{id}/recommendations", tourId).then().statusCode(200)
                .body("planId", nullValue()).body("judged", is(false)).body("visits", empty())
                .body("alternatives", empty());
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void tourWithoutPlanHasEmptyLists() {
        given().when().get("/tours/{id}/recommendations", f.ownTour()).then().statusCode(200)
                .body("planId", nullValue()).body("visits", empty()).body("alternatives", empty());
    }

    @Test
    @TestSecurity(user = "dealer", roles = Roles.DEALER_PRINCIPAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.PRINCIPAL_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void principalSeesRecommendationsOfHisDealer() {
        given().when().get("/tours/{id}/recommendations", f.colleagueTour()).then().statusCode(200);
    }

    @Test
    @TestSecurity(user = "other", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.OTHER_SUB),
            @Claim(key = "dealer_id", value = TestData.OTHER_DEALER) })
    void foreignTourIsNotFound() {
        given().when().get("/tours/{id}/recommendations", f.ownTour()).then().statusCode(404);
    }

    @Test
    void withoutTokenIsUnauthorized() {
        given().when().get("/tours/{id}/recommendations", f.ownTour()).then().statusCode(401);
    }
}
