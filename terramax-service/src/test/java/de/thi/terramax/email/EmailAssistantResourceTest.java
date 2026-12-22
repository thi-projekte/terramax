package de.thi.terramax.email;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.is;

import de.thi.terramax.TestData;
import de.thi.terramax.security.Roles;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.quarkus.test.security.oidc.Claim;
import io.quarkus.test.security.oidc.OidcSecurity;
import jakarta.inject.Inject;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
class EmailAssistantResourceTest {
    @Inject
    TestData testData;
    private TestData.Fixture f;

    @BeforeEach
    void setUp() {
        f = testData.reset();
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void contactsAndDraftEnforceCustomerDealerAccess() {
        given().get("/email-assistant/contacts/{id}", f.huber()).then().statusCode(200)
                .body("size()", is(0));
        given().get("/email-assistant/contacts/{id}", f.fremd()).then().statusCode(404);
        given().contentType("application/json")
                .body(Map.of("customerId", f.fremd(), "instructions", "Test", "useProtocol", false))
                .post("/email-assistant/draft").then().statusCode(404);
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void invalidDraftAndUnknownContactNeverReachAi() {
        given().contentType("application/json")
                .body(Map.of("customerId", f.huber(), "instructions", " ", "useProtocol", false))
                .post("/email-assistant/draft").then().statusCode(400);
        given().contentType("application/json").body(Map.of("customerId", f.huber(), "contactId", 999999,
                "instructions", "Test", "useProtocol", false))
                .post("/email-assistant/draft").then().statusCode(404);
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void requestForMissingAccessibleProtocolIsRejected() {
        given().contentType("application/json").body(Map.of("customerId", f.maier(), "instructions", "Test",
                "useProtocol", true))
                .post("/email-assistant/draft").then().statusCode(400);
    }
}
