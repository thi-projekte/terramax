package de.thi.terramax.notification;

import io.quarkus.test.common.http.TestHTTPResource;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.quarkus.test.security.oidc.Claim;
import io.quarkus.test.security.oidc.OidcSecurity;
import jakarta.inject.Inject;
import org.junit.jupiter.api.Test;

import java.io.InputStream;
import java.net.URL;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;

import static io.restassured.RestAssured.given;
import static org.hamcrest.CoreMatchers.is;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.junit.jupiter.api.Assertions.assertEquals;

@QuarkusTest
class NotificationResourceTest {

    @Inject
    NotificationStore store;

    @TestHTTPResource("/notifications/stream")
    URL streamUrl;

    @Test
    @TestSecurity(user = "alice")
    @OidcSecurity(claims = @Claim(key = "sub", value = "user-alice"))
    void loggedInUserGetsOnlyOwnNotifications() {
        store.add("user-alice", new Notification("n-1", "test.type", Instant.now(), "tour-1", null, Map.of()));
        store.add("user-bob", new Notification("n-2", "test.type", Instant.now(), "tour-2", null, Map.of()));

        given().when().get("/notifications")
                .then().statusCode(200)
                .body("size()", is(1))
                .body("[0].id", is("n-1"));
    }

    private static Notification lead(String id, String actor) {
        return new Notification(id, "de.thi.terramax.speech.lead.captured", Instant.now(), "lead:" + id, actor,
                Map.of("customerId", 7));
    }

    @Test
    @TestSecurity(user = "dana", roles = { "dealer_principal", "sales_professional" })
    @OidcSecurity(claims = { @Claim(key = "sub", value = "user-dana"), @Claim(key = "dealer_id", value = "D-1") })
    void dealerPrincipalSeesLeadsOfOwnDealerButNotOwnLeads() {
        store.add(NotificationStore.dealerKey("D-1"), lead("lead-sam", "user-sam"));
        store.add(NotificationStore.dealerKey("D-1"), lead("lead-dana", "user-dana"));
        store.add("user-dana", lead("lead-dana", "user-dana"));
        store.add(NotificationStore.dealerKey("D-2"), lead("lead-other", "user-other"));

        given().when().get("/notifications")
                .then().statusCode(200)
                .body("id", containsInAnyOrder("lead-sam", "lead-dana"))
                .body("find { it.id == 'lead-sam' }.actor", is("user-sam"));
    }

    @Test
    @TestSecurity(user = "kim", roles = "sales_professional")
    @OidcSecurity(claims = { @Claim(key = "sub", value = "user-kim"), @Claim(key = "dealer_id", value = "D-3") })
    void salesProfessionalDoesNotSeeLeadsOfColleagues() {
        store.add(NotificationStore.dealerKey("D-3"), lead("lead-colleague", "user-colleague"));

        given().when().get("/notifications")
                .then().statusCode(200)
                .body("size()", is(0));
    }

    @Test
    void withoutTokenIsUnauthorized() {
        given().when().get("/notifications")
                .then().statusCode(401);
    }

    @Test
    void healthIsReachableWithoutToken() {
        given().when().get("/q/health")
                .then().statusCode(200)
                .body("status", is("UP"));
    }

    @Test
    void streamWithoutTokenIsUnauthorized() {
        given().when().get("/notifications/stream")
                .then().statusCode(401);
    }

    /** Der Stream endet nie; deshalb nur die Kopfzeilen lesen und die Verbindung wieder schließen (#190). */
    @Test
    @TestSecurity(user = "alice")
    @OidcSecurity(claims = @Claim(key = "sub", value = "user-alice"))
    void streamTellsProxyNotToBuffer() throws Exception {
        HttpRequest request = HttpRequest.newBuilder(streamUrl.toURI())
                .header("Accept", "text/event-stream")
                .timeout(Duration.ofSeconds(10))
                .build();
        try (HttpClient client = HttpClient.newHttpClient()) {
            HttpResponse<InputStream> response = client.send(request, HttpResponse.BodyHandlers.ofInputStream());
            try (InputStream body = response.body()) {
                assertEquals(200, response.statusCode());
                assertEquals("no", response.headers().firstValue("X-Accel-Buffering").orElse(null));
            }
        }
    }
}
