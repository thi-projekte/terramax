package de.thi.terramax.email;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;

import de.thi.terramax.TestData;
import de.thi.terramax.security.Roles;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.quarkus.test.security.oidc.Claim;
import io.quarkus.test.security.oidc.OidcSecurity;
import jakarta.inject.Inject;
import jakarta.ws.rs.WebApplicationException;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
class EmailHistoryTest {
    @Inject
    TestData testData;
    @Inject
    EmailHistoryService history;
    private TestData.Fixture f;

    @BeforeEach
    void setUp() {
        f = testData.reset();
    }

    private long begin(long customer, String dealer, String sender) {
        return history.begin(customer, dealer, sender, "Test Sales", "sender@example.invalid",
                "receiver@example.invalid", "Testangebot", "Synthetische Testnachricht",
                "Angebot.pdf", UUID.randomUUID().toString());
    }

    @Test
    void historyServiceTracksStateAndRejectsCrossDealerAndCrossOwner() {
        assertEquals(404, assertThrows(WebApplicationException.class,
                () -> begin(f.fremd(), TestData.DEALER, TestData.SALES_SUB)).getResponse().getStatus());
        long id = begin(f.huber(), TestData.DEALER, TestData.SALES_SUB);
        EmailHistory pending = history.forReplies(id, TestData.DEALER, TestData.SALES_SUB);
        assertEquals("PENDING", pending.status);
        assertNotNull(pending.outlookCorrelationId);
        history.finish(id, "ACCEPTED", 202);
        EmailHistory accepted = history.forReplies(id, TestData.DEALER, TestData.SALES_SUB);
        assertEquals("ACCEPTED", accepted.status);
        assertEquals(202, accepted.graphStatus);
        assertNotNull(accepted.acceptedAt);
        assertThrows(IllegalStateException.class, () -> history.finish(id, "FAILED", 400));
        assertEquals(404, assertThrows(WebApplicationException.class,
                () -> history.forReplies(id, TestData.DEALER, TestData.COLLEAGUE_SUB)).getResponse().getStatus());
        assertEquals(404, assertThrows(WebApplicationException.class,
                () -> history.forReplies(id, TestData.OTHER_DEALER, TestData.SALES_SUB)).getResponse().getStatus());
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void historyReturnsOnlyOwnEntriesAndRejectsForeignCustomer() {
        long own = begin(f.huber(), TestData.DEALER, TestData.SALES_SUB);
        begin(f.huber(), TestData.DEALER, TestData.COLLEAGUE_SUB);
        begin(f.fremd(), TestData.OTHER_DEALER, TestData.OTHER_SUB);
        given().get("/email-history").then().statusCode(200).body("size()", is(1))
                .body("[0].id", is((int) own));
        given().queryParam("customerId", f.fremd()).get("/email-history").then().statusCode(404);
        given().queryParam("from", "not-a-date").get("/email-history").then().statusCode(400);
        given().get("/email-history/customers").then().statusCode(200)
                .body("id", not(hasItem((int) f.fremd())));
    }
}
