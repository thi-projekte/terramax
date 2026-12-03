package de.thi.terramax.tour;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;

import de.thi.terramax.TestData;
import de.thi.terramax.customer.CustomerStatus;
import de.thi.terramax.security.Roles;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.quarkus.test.security.oidc.Claim;
import io.quarkus.test.security.oidc.OidcSecurity;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Halt hinzufügen ({@code POST /tours/{id}/stops}), vor allem für Leads in "Besuchsplan prüfen". Als Sales Professional
 * {@value TestData#SALES_SUB} auf seiner Tour own (huber, maier).
 */
@QuarkusTest
@TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
@OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
        @Claim(key = "dealer_id", value = TestData.DEALER) })
class TourStopsResourceTest {

    @Inject
    TestData testData;

    private TestData.Fixture f;

    @BeforeEach
    void setUp() {
        f = testData.reset();
    }

    private ValidatableResponse add(long tourId, Object body) {
        return given().contentType("application/json").body(body).when().post("/tours/{id}/stops", tourId).then();
    }

    @Test
    void leadIsAppendedAsOpenStop() {
        long lead = testData.addLead("Hof Neu", 48.22, 14.12);

        add(f.ownTour(), Map.of("customerId", lead)).statusCode(200).body("customerId", is((int) lead))
                .body("position", is(3)).body("status", is("OFFEN")).body("customerStatus", is("LEAD"))
                .body("lastVisit", nullValue());

        given().when().get("/tours/{id}", f.ownTour()).then().statusCode(200)
                .body("customers.customerId", contains((int) f.huber(), (int) f.maier(), (int) lead))
                .body("customers.customerStatus", contains("CUSTOMER", "CUSTOMER", "LEAD"));
    }

    @Test
    void qualifiedLeadCanBeAdded() {
        long lead = testData.addLead("Hof Neu", null, null);
        testData.setStatus(lead, CustomerStatus.QUALIFIED);

        add(f.ownTour(), Map.of("customerId", lead)).statusCode(200).body("customerStatus", is("QUALIFIED"));
    }

    @Test
    void addingTwiceIsIdempotent() {
        long lead = testData.addLead("Hof Neu", 48.22, 14.12);
        add(f.ownTour(), Map.of("customerId", lead)).statusCode(200);

        add(f.ownTour(), Map.of("customerId", lead)).statusCode(200).body("position", is(3));

        given().when().get("/tours/{id}", f.ownTour()).then().body("customers.size()", is(3));
    }

    @Test
    void lostLeadIsConflict() {
        long lead = testData.addLead("Hof Weg", 48.22, 14.12);
        testData.setStatus(lead, CustomerStatus.LOST);

        add(f.ownTour(), Map.of("customerId", lead)).statusCode(409);
    }

    @Test
    void tourThatIsNotPlannedIsConflict() {
        long lead = testData.addLead("Hof Neu", 48.22, 14.12);
        testData.setTourStatus(f.ownTour(), TourStatus.IN_PROGRESS);

        add(f.ownTour(), Map.of("customerId", lead)).statusCode(409);
    }

    @Test
    void customerOfOtherDealerIsBadRequest() {
        add(f.ownTour(), Map.of("customerId", f.fremd())).statusCode(400);
    }

    @Test
    void missingCustomerIdIsBadRequest() {
        add(f.ownTour(), Map.of()).statusCode(400);
    }

    @Test
    void foreignTourIsNotFound() {
        long lead = testData.addLead("Hof Neu", 48.22, 14.12);

        add(f.foreignTour(), Map.of("customerId", lead)).statusCode(404);
    }
}
