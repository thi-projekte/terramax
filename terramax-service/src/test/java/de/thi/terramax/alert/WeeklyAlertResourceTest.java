package de.thi.terramax.alert;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;

import de.thi.terramax.TestData;
import de.thi.terramax.ai.RecommendationJudge;
import de.thi.terramax.ai.RecommendationJudge.Judgement;
import de.thi.terramax.common.ClockProducer;
import de.thi.terramax.customer.CustomerStatus;
import de.thi.terramax.recommendation.RecommendationPolicy;
import de.thi.terramax.security.Roles;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.quarkus.test.security.oidc.Claim;
import io.quarkus.test.security.oidc.OidcSecurity;
import jakarta.inject.Inject;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * GET /alerts/weekly: Wochen-Hinweise für die Glocke mit Konfidenz (#24, #131). Alle Daten relativ zu heute, damit der
 * Test an jedem Tag gleich läuft.
 */
@QuarkusTest
class WeeklyAlertResourceTest {

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd.MM.yyyy");

    @Inject
    TestData testData;

    @Inject
    WeeklyAlertData data;

    private TestData.Fixture f;
    private LocalDate today;

    @BeforeEach
    void setUp() {
        f = testData.reset();
        testData.clearFollowUps();
        today = LocalDate.now(ClockProducer.ZONE);
    }

    /**
     * huber: Folgetermin in zwei Tagen (zuletzt heute besucht); maier: Besuch gestern übersprungen; neuer Lead von
     * heute; ohneKoordinaten: nie besucht.
     */
    private long oneOfEachKind() {
        testData.addFollowUp(f.ownTour(), f.huber(), OffsetDateTime.now(), today.plusDays(2), "Angebot schicken");
        long yesterday = testData.addTour(today.minusDays(1), List.of(f.maier()));
        testData.skipStop(yesterday, f.maier(), "Kunde nicht angetroffen");
        long lead = testData.addLead("Messe-Lead", null, null);
        testData.addLeadNote(lead, OffsetDateTime.now(), "Agraria", "Will einen 6R");
        return lead;
    }

    private void judged(Map<Long, Integer> scores) {
        RecommendationJudge judge = (rubric, items) -> items.stream()
                .filter(i -> scores.containsKey(Long.parseLong(i.id())))
                .map(i -> new Judgement(i.id(), scores.get(Long.parseLong(i.id())), "Note " + i.id())).toList();
        WeeklyAlertService service = new WeeklyAlertService(data, judge, new RecommendationPolicy(7, 4));
        QuarkusTransaction.requiringNew().call(() -> service.alerts(TestData.DEALER, today));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void withoutJudgeAllAlertsAreShownWithUnknownConfidence() {
        long lead = oneOfEachKind();

        given().when().get("/alerts/weekly").then().statusCode(200).body("dealerId", is(TestData.DEALER))
                .body("dealerName", is("Landtechnik Wels GmbH")).body("deliveredOn", is(today.toString()))
                .body("judged", is(false))
                .body("alerts.kind", contains("follow_up", "skipped_visit", "new_lead", "long_unvisited"))
                .body("alerts.customerId",
                        contains((int) f.huber(), (int) f.maier(), (int) lead, (int) f.ohneKoordinaten()))
                .body("alerts.customerName", contains("Hof Huber", "Hof Maier", "Messe-Lead", "Hof ohne Koordinaten"))
                .body("alerts.source",
                        contains("Besuchsprotokoll", "Besuchstour", "Schnellerfassung", "Besuchshistorie"))
                .body("alerts.lead", contains(false, false, true, false))
                .body("alerts[0].id", is("follow_up-" + f.huber()))
                // für „Auf der Karte zeigen“ und „Im CRM öffnen“
                .body("alerts[0].latitude", is(48.2f)).body("alerts[0].longitude", is(14.1f))
                .body("alerts[0].crmUrl", nullValue()).body("alerts[3].latitude", nullValue())
                .body("alerts[0].label", is("Folgetermin"))
                .body("alerts[0].reason", is("Folgetermin am " + DATE.format(today.plusDays(2)) + ": Angebot schicken"))
                .body("alerts[0].basedOn", contains("Besuchsprotokoll vom " + DATE.format(today),
                        "Folgetermin: " + DATE.format(today.plusDays(2)), "Nächste Schritte: Angebot schicken"))
                .body("alerts[1].basedOn", contains("Besuchstour vom " + DATE.format(today.minusDays(1)),
                        "Grund: Kunde nicht angetroffen"))
                .body("alerts[2].reason", is("Neuer Lead („Agraria“), noch nicht besucht"))
                .body("alerts[3].reason", is("Noch nie besucht"))
                .body("alerts.confidence.level", everyItem(is("unbekannt")))
                .body("alerts.confidence.score", everyItem(nullValue())).body("more", empty())
                .body("hidden", is(0));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void judgedAlertsAreSplitByConfidence() {
        long lead = oneOfEachKind();
        judged(Map.of(f.huber(), 9, f.maier(), 5, f.ohneKoordinaten(), 2));

        // der Lead bekommt keine Note: ohne Bewertung wird nichts aussortiert
        given().when().get("/alerts/weekly").then().statusCode(200).body("judged", is(true))
                .body("alerts.customerId", contains((int) f.huber(), (int) lead))
                .body("alerts.confidence.level", contains("hoch", "unbekannt"))
                .body("alerts[0].confidence.level", is("hoch")).body("alerts[0].confidence.score", is(9))
                .body("alerts[0].confidence.reason", is("Note " + f.huber()))
                .body("more.customerId", contains((int) f.maier()))
                .body("more[0].confidence.level", is("mittel")).body("hidden", is(1));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void listStaysTheSameForTheWeek() {
        List<Integer> first = given().when().get("/alerts/weekly").then().statusCode(200)
                .body("alerts.kind", everyItem(is("long_unvisited"))).extract().path("alerts.customerId");

        // Neuer Lead nach der Zustellung erscheint erst mit der nächsten
        long lead = testData.addLead("Später erfasst", null, null);
        testData.addLeadNote(lead, OffsetDateTime.now(), null, null);

        given().when().get("/alerts/weekly").then().statusCode(200)
                .body("alerts.customerId", contains(first.toArray()));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void qualifiedLeadsStayLeadsAndLostLeadsGetNoAlert() {
        long qualified = testData.addLead("Qualifiziert", null, null);
        testData.addLeadNote(qualified, OffsetDateTime.now(), null, null);
        testData.setStatus(qualified, CustomerStatus.QUALIFIED);
        long lost = testData.addLead("Verloren", null, null);
        testData.addLeadNote(lost, OffsetDateTime.now(), null, null);
        testData.setStatus(lost, CustomerStatus.LOST);

        given().when().get("/alerts/weekly").then().statusCode(200)
                .body("alerts.customerId", hasItem((int) qualified))
                .body("alerts.customerId", not(hasItem((int) lost)))
                .body("alerts.find { it.customerId == %d }.kind".formatted(qualified), is("new_lead"))
                .body("alerts.find { it.customerId == %d }.lead".formatted(qualified), is(true));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void nothingToDoGivesEmptyLists() {
        long yesterday = testData.addTour(today.minusDays(1), List.of(f.maier(), f.ohneKoordinaten()));
        testData.documentStop(yesterday, f.maier());
        testData.documentStop(yesterday, f.ohneKoordinaten());

        given().when().get("/alerts/weekly").then().statusCode(200).body("alerts", empty()).body("more", empty())
                .body("hidden", is(0)).body("judged", is(false));
    }

    @Test
    @TestSecurity(user = "dealer", roles = Roles.DEALER_PRINCIPAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.PRINCIPAL_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void principalSeesTheAlertsOfHisDealer() {
        given().when().get("/alerts/weekly").then().statusCode(200)
                .body("alerts.customerId", contains((int) f.maier(), (int) f.ohneKoordinaten()));
    }

    @Test
    @TestSecurity(user = "other", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.OTHER_SUB),
            @Claim(key = "dealer_id", value = TestData.OTHER_DEALER) })
    void otherDealerSeesOnlyHisOwnCustomers() {
        given().when().get("/alerts/weekly").then().statusCode(200).body("dealerName", is("Agrar Graz"))
                .body("alerts.customerId", contains((int) f.fremd()));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void deliveryDayMustBeWithinTheLastWeek() {
        given().queryParam("deliveredOn", today.minusDays(WeeklyAlertResource.MAX_AGE_DAYS).toString()).when()
                .get("/alerts/weekly").then().statusCode(200)
                .body("deliveredOn", is(today.minusDays(WeeklyAlertResource.MAX_AGE_DAYS).toString()));
        given().queryParam("deliveredOn", today.minusDays(WeeklyAlertResource.MAX_AGE_DAYS + 1L).toString()).when()
                .get("/alerts/weekly").then().statusCode(400);
        given().queryParam("deliveredOn", today.plusDays(1).toString()).when().get("/alerts/weekly").then()
                .statusCode(400);
        given().queryParam("deliveredOn", "gestern").when().get("/alerts/weekly").then().statusCode(400);
    }

    @Test
    void withoutTokenIsUnauthorized() {
        given().when().get("/alerts/weekly").then().statusCode(401);
    }

    @Test
    @TestSecurity(user = "engine", roles = Roles.PROCESS_ENGINE)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.ENGINE_SUB) })
    void processEngineIsNotAllowed() {
        given().when().get("/alerts/weekly").then().statusCode(403);
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB) })
    void withoutDealerIsForbidden() {
        given().when().get("/alerts/weekly").then().statusCode(403);
    }
}
