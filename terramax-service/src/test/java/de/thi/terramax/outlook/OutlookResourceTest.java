package de.thi.terramax.outlook;

import static io.restassured.RestAssured.given;

import de.thi.terramax.TestData;
import de.thi.terramax.email.EmailHistoryService;
import de.thi.terramax.security.Roles;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.quarkus.test.security.oidc.Claim;
import io.quarkus.test.security.oidc.OidcSecurity;
import jakarta.inject.Inject;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
class OutlookResourceTest {
    @Inject
    TestData testData;
    @Inject
    EmailHistoryService history;
    private TestData.Fixture f;

    @BeforeEach
    void setUp() {
        f = testData.reset();
    }

    private static Map<String, Object> request(long customer, String recipient) {
        return new HashMap<>(Map.of("customerId", customer, "recipient", recipient,
                "subject", "Test", "body", "Synthetische Nachricht", "confirmed", true));
    }

    private static void send(Map<String, Object> body, int expected) {
        given().contentType("application/json").body(body).post("/outlook/send").then().statusCode(expected);
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void rejectsForeignCustomerBeforeConnectionOrSend() {
        send(request(f.fremd(), "receiver@example.invalid"), 404);
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void rejectsInvalidRecipientsAndUnconfirmedSend() {
        for (String invalid : new String[] { "no-at", "a..b@example.invalid",
                ".abc@example.invalid", "a@example.invalid\nother@example.invalid" }) {
            send(request(f.huber(), invalid), 400);
        }
        var body = request(f.huber(), "receiver@example.invalid");
        body.put("confirmed", false);
        send(body, 400);
        body.put("confirmed", true);
        body.put("subject", "subject\r\nBcc: other@example.invalid");
        send(body, 400);
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void pdfValidationRejectsInvalidAttachmentBeforeGraph() {
        var body = request(f.huber(), "receiver@example.invalid");
        String pdf = Base64.getEncoder().encodeToString("%PDF-1.4".getBytes(StandardCharsets.US_ASCII));
        body.put("attachment", Map.of("name", "../Angebot.pdf", "contentBytes", pdf));
        send(body, 400);
        body.put("attachment", Map.of("name", "Angebot.pdf", "contentBytes", "not-base64!"));
        send(body, 400);
        body.put("attachment", Map.of("name", "Angebot.pdf", "contentBytes", "aGVsbG8="));
        send(body, 400);
        body.put("attachment", Map.of("name", "Angebot.txt", "contentBytes", pdf));
        send(body, 400);
        body.put("attachment", Map.of("name", "Angebot.pdf", "contentBytes",
                Base64.getEncoder().encodeToString(new byte[2 * 1024 * 1024 + 1])));
        send(body, 400);
        // Valid header and filename pass validation but cannot send without an Outlook connection.
        body.put("attachment", Map.of("name", "Angebot.pdf", "contentBytes", pdf));
        send(body, 409);
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void repliesOfOtherUserOrDealerAreNotFound() {
        long foreign = history.begin(f.fremd(), TestData.OTHER_DEALER, TestData.OTHER_SUB,
                "Other", "sender@example.invalid", "receiver@example.invalid", "Test", "Body", null,
                UUID.randomUUID().toString());
        long colleague = history.begin(f.huber(), TestData.DEALER, TestData.COLLEAGUE_SUB,
                "Colleague", "sender@example.invalid", "receiver@example.invalid", "Test", "Body", null,
                UUID.randomUUID().toString());
        given().get("/outlook/replies/{id}", foreign).then().statusCode(404);
        given().get("/outlook/replies/{id}", colleague).then().statusCode(404);
    }
}
