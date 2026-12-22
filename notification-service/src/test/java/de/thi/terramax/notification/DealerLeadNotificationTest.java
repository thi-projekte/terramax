package de.thi.terramax.notification;

import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.quarkus.test.security.oidc.Claim;
import io.quarkus.test.security.oidc.OidcSecurity;
import jakarta.inject.Inject;
import org.apache.kafka.clients.producer.KafkaProducer;
import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.common.serialization.StringSerializer;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.BooleanSupplier;

import static io.restassured.RestAssured.given;
import static org.hamcrest.CoreMatchers.is;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Ende-zu-Ende im notification-service (#190): Ein Lead-Event, wie es der speech-service bei „Interessent erfassen“
 * über Kafka schickt, kommt beim Dealer Principal des Händlers an, per REST und live per Stream. Ein anderer Händler
 * sieht es nicht.
 */
@QuarkusTest
class DealerLeadNotificationTest {

    private static final String DEALER = "D-190";
    private static final String SALES = "user-sales-190";

    @ConfigProperty(name = "kafka.bootstrap.servers")
    String bootstrapServers;

    @Inject
    NotificationStore store;

    @Inject
    NotificationStream stream;

    @Test
    @TestSecurity(user = "dealer", roles = "dealer_principal")
    @OidcSecurity(claims = { @Claim(key = "sub", value = "user-dealer-190"),
            @Claim(key = "dealer_id", value = DEALER) })
    void leadOfSalesProfessionalReachesDealerPrincipal() throws Exception {
        List<Notification> live = new CopyOnWriteArrayList<>();
        stream.forUser(NotificationStore.dealerKey(DEALER)).subscribe().with(live::add);

        sendLeadCaptured("lead-190-a", 4711);
        waitUntil(() -> live.stream().anyMatch(n -> n.id().equals("lead-190-a")));

        // live (SSE): sofort beim Dealer
        Notification pushed = live.stream().filter(n -> n.id().equals("lead-190-a")).findFirst().orElseThrow();
        assertEquals(SALES, pushed.actor());

        // REST (Glocke und Mitteilungen beim Laden)
        given().when().get("/notifications")
                .then().statusCode(200)
                .body("id", hasItem("lead-190-a"))
                .body("find { it.id == 'lead-190-a' }.type", is("de.thi.terramax.speech.lead.captured"))
                .body("find { it.id == 'lead-190-a' }.actor", is(SALES))
                .body("find { it.id == 'lead-190-a' }.data.customerId", is(4711));
    }

    @Test
    @TestSecurity(user = "other", roles = "dealer_principal")
    @OidcSecurity(claims = { @Claim(key = "sub", value = "user-other-dealer"),
            @Claim(key = "dealer_id", value = "D-999") })
    void dealerPrincipalOfOtherDealerDoesNotSeeTheLead() throws Exception {
        sendLeadCaptured("lead-190-b", 4712);
        waitUntil(() -> store.forUser(NotificationStore.dealerKey(DEALER)).stream()
                .anyMatch(n -> n.id().equals("lead-190-b")));

        given().when().get("/notifications")
                .then().statusCode(200)
                .body("id", not(hasItem("lead-190-b")));
    }

    /** Wie SpeechEvents.leadCaptured: structured CloudEvent mit audience=dealer und dealerid, Key = captureId. */
    private void sendLeadCaptured(String id, long customerId) throws Exception {
        String event = """
                {
                  "specversion": "1.0",
                  "id": "%s",
                  "type": "de.thi.terramax.speech.lead.captured",
                  "source": "/speech-service",
                  "time": "2026-12-13T22:13:10Z",
                  "subject": "lead:%s",
                  "userid": "%s",
                  "audience": "dealer",
                  "dealerid": "%s",
                  "datacontenttype": "application/json",
                  "data": { "captureId": "lead:%s", "customerId": %d, "newCustomer": true }
                }
                """.formatted(id, id, SALES, DEALER, id, customerId);
        ProducerRecord<String, String> record = new ProducerRecord<>("terramax.speech.events", "lead:" + id, event);
        record.headers().add("content-type", "application/cloudevents+json".getBytes(StandardCharsets.UTF_8));

        Map<String, Object> config = Map.of(
                ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrapServers,
                ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class,
                ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, StringSerializer.class);
        try (KafkaProducer<String, String> producer = new KafkaProducer<>(config)) {
            producer.send(record).get();
        }
    }

    /** Der Consumer liest asynchron: bis zu 30 Sekunden warten. */
    private static void waitUntil(BooleanSupplier condition) throws InterruptedException {
        for (int i = 0; i < 300 && !condition.getAsBoolean(); i++) {
            Thread.sleep(100);
        }
        assertTrue(condition.getAsBoolean(), "Lead-Benachrichtigung ist nicht angekommen");
    }
}
