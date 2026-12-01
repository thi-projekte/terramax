package de.thi.terramax.crm;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;

import de.thi.terramax.TestData;
import de.thi.terramax.customer.Customer;
import de.thi.terramax.security.Roles;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.quarkus.test.security.oidc.Claim;
import io.quarkus.test.security.oidc.OidcSecurity;
import jakarta.inject.Inject;
import java.time.OffsetDateTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
@TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
@OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
        @Claim(key = "dealer_id", value = TestData.DEALER) })
class CustomerCrmResourceTest {

    @Inject
    TestData testData;

    private TestData.Fixture fixture;

    @BeforeEach
    void setUp() {
        fixture = testData.reset();
    }

    @Test
    void returnsStatusAndHistoryNewestFirst() {
        QuarkusTransaction.requiringNew().run(() -> {
            Customer huber = Customer.findById(fixture.huber());
            status(huber, FunnelStage.ANGEBOT, PurchaseInterest.HOCH);
            activity(huber, CrmActivityType.KONTAKT, 50, "Telefonat");
            activity(huber, CrmActivityType.ANGEBOT, 40, "Angebot 6R");
        });

        given().when().get("/customers/{id}/crm", fixture.huber()).then().statusCode(200)
                .body("customerId", is((int) fixture.huber())).body("funnelStage", is("ANGEBOT"))
                .body("purchaseInterest", is("HOCH")).body("synthetic", is(true))
                .body("daysSinceLastContact", is(40)).body("needsAttention", is(true))
                .body("attentionReason", is("Seit 40 Tagen kein Kontakt bei Kaufinteresse HOCH (Grenze 30 Tage)"))
                .body("activities.type", contains("ANGEBOT", "KONTAKT"))
                .body("activities.summary", contains("Angebot 6R", "Telefonat"));
    }

    @Test
    void recentContactNeedsNoAttention() {
        QuarkusTransaction.requiringNew().run(() -> {
            Customer maier = Customer.findById(fixture.maier());
            status(maier, FunnelStage.BEDARF, PurchaseInterest.MITTEL);
            activity(maier, CrmActivityType.KONTAKT, 3, "Besuch");
        });

        given().when().get("/customers/{id}/crm", fixture.maier()).then().statusCode(200)
                .body("daysSinceLastContact", is(3)).body("needsAttention", is(false))
                .body("attentionReason", nullValue());
    }

    @Test
    void customerWithoutCrmDataNeedsAttention() {
        given().when().get("/customers/{id}/crm", fixture.ohneKoordinaten()).then().statusCode(200)
                .body("funnelStage", nullValue()).body("purchaseInterest", nullValue()).body("synthetic", is(false))
                .body("lastContactAt", nullValue()).body("needsAttention", is(true))
                .body("attentionReason", is("Noch kein Kontakt im CRM")).body("activities", empty());
    }

    @Test
    void customerOfOtherDealerIsNotFound() {
        given().when().get("/customers/{id}/crm", fixture.fremd()).then().statusCode(404).body("error",
                is("Unbekannter Kunde: " + fixture.fremd()));
    }

    private static void status(Customer customer, FunnelStage stage, PurchaseInterest interest) {
        CrmStatus status = new CrmStatus();
        status.customer = customer;
        status.funnelStage = stage;
        status.purchaseInterest = interest;
        status.synthetic = true;
        status.persist();
    }

    private static void activity(Customer customer, CrmActivityType type, int daysAgo, String summary) {
        CrmActivity activity = new CrmActivity();
        activity.customer = customer;
        activity.type = type;
        activity.occurredAt = OffsetDateTime.now().minusDays(daysAgo);
        activity.summary = summary;
        activity.synthetic = true;
        activity.persist();
    }
}
