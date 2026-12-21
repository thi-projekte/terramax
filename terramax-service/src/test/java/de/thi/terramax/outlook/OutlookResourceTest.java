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
    @Inject
    tools.jackson.databind.ObjectMapper mapper;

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

    @Test
    void successfulGraphSendPersistsAcceptedHistory() {
        String recipient = "manual@example.invalid";

        var resource = new OutlookResource() {
            @Override
            boolean configured() {
                return true;
            }

            @Override
            int sendGraphMail(java.net.http.HttpRequest request) {
                org.junit.jupiter.api.Assertions.assertEquals(
                        "https://graph.microsoft.com/v1.0/me/sendMail",
                        request.uri().toString());

                org.junit.jupiter.api.Assertions.assertEquals(
                        "POST", request.method());

                return 202;
            }
        };

        resource.mapper = mapper;
        resource.emailHistory = history;

        resource.user = new de.thi.terramax.security.CurrentUser(null, null) {
            @Override
            public String requireSubject() {
                return TestData.SALES_SUB;
            }

            @Override
            public String requireDealerId() {
                return TestData.DEALER;
            }

            @Override
            public String displayName() {
                return "Test Sales";
            }
        };

        resource.rememberConnection(
                TestData.SALES_SUB,
                "synthetic-test-token",
                "sender@example.invalid",
                java.time.Instant.now().plusSeconds(600));

        var response = resource.sendEmail(
                new OutlookResource.SendRequest(
                        recipient,
                        "Testangebot",
                        "Synthetische Testnachricht.",
                        true,
                        null,
                        f.huber()));

        org.junit.jupiter.api.Assertions.assertEquals(
                202, response.getStatus());

        var body = (Map<?, ?>) response.getEntity();

        org.junit.jupiter.api.Assertions.assertEquals(
                Boolean.TRUE, body.get("accepted"));

        org.junit.jupiter.api.Assertions.assertEquals(
                Boolean.TRUE, body.get("historySaved"));

        org.junit.jupiter.api.Assertions.assertEquals(
                recipient, body.get("recipient"));

        var entry = (de.thi.terramax.email.EmailHistory) io.quarkus.narayana.jta.QuarkusTransaction
                .requiringNew().call(() -> de.thi.terramax.email.EmailHistory.<de.thi.terramax.email.EmailHistory> find(
                        "customerId = ?1 and recipient = ?2",
                        f.huber(), recipient)
                        .firstResult());

        org.junit.jupiter.api.Assertions.assertNotNull(entry);

        org.junit.jupiter.api.Assertions.assertEquals(
                "ACCEPTED", entry.status);

        org.junit.jupiter.api.Assertions.assertEquals(
                Integer.valueOf(202), entry.graphStatus);

        org.junit.jupiter.api.Assertions.assertNotNull(
                entry.acceptedAt);

        org.junit.jupiter.api.Assertions.assertEquals(
                recipient, entry.recipient);
    }
}
