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

import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.BooleanSupplier;

import static io.restassured.RestAssured.given;
import static org.hamcrest.CoreMatchers.is;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Hinweise der Woche über Kafka (#191): Ein Event mit {@code audience = "team"}, wie es der terramax-service schickt,
 * sehen alle Nutzer des Händlers, Sales und Dealer Principals, ein anderer Händler nicht.
 */
@QuarkusTest
class TeamHintNotificationTest {

    private static final String DEALER = "D-191";

    @ConfigProperty(name = "kafka.bootstrap.servers")
    String bootstrapServers;

    @Inject
    NotificationStore store;

    @Inject
    NotificationStream stream;

    @Test
    @TestSecurity(user = "sales", roles = "sales_professional")
    @OidcSecurity(claims = { @Claim(key = "sub", value = "user-sales-191"), @Claim(key = "dealer_id", value = DEALER) })
    void salesProfessionalSeesTheHint() throws Exception {
        List<Notification> live = new CopyOnWriteArrayList<>();
        stream.forUser(NotificationStore.teamKey(DEALER)).subscribe().with(live::add);

        String id = hintId("follow_up-3");
        sendHint(id, "follow_up-3", "Hof Huber");
        waitUntil(() -> live.stream().anyMatch(n -> n.id().equals(id)));

        given().when().get("/notifications")
                .then().statusCode(200)
                .body("id", hasItem(id))
                .body("find { it.id == '" + id + "' }.type", is("de.thi.terramax.alert.weekly"))
                .body("find { it.id == '" + id + "' }.data.customerName", is("Hof Huber"))
                .body("find { it.id == '" + id + "' }.read", is(false));
    }

    @Test
    @TestSecurity(user = "dealer", roles = "dealer_principal")
    @OidcSecurity(claims = { @Claim(key = "sub", value = "user-dealer-191"),
            @Claim(key = "dealer_id", value = DEALER) })
    void dealerPrincipalSeesTheSameHint() throws Exception {
        String id = hintId("skipped_visit-4");
        sendHint(id, "skipped_visit-4", "Hof Maier");
        waitUntil(() -> inTeam(id) == 1);

        given().when().get("/notifications")
                .then().statusCode(200)
                .body("id", hasItem(id));
    }

    @Test
    @TestSecurity(user = "other", roles = "sales_professional")
    @OidcSecurity(claims = { @Claim(key = "sub", value = "user-other-191"),
            @Claim(key = "dealer_id", value = "D-999") })
    void otherDealerDoesNotSeeTheHint() throws Exception {
        String id = hintId("new_lead-5");
        sendHint(id, "new_lead-5", "Messe-Lead");
        waitUntil(() -> inTeam(id) == 1);

        given().when().get("/notifications")
                .then().statusCode(200)
                .body("id", not(hasItem(id)));
    }

    @Test
    @TestSecurity(user = "sales", roles = "sales_professional")
    @OidcSecurity(claims = { @Claim(key = "sub", value = "user-sales-191"), @Claim(key = "dealer_id", value = DEALER) })
    void aHintSentTwiceIsShownOnce() throws Exception {
        String id = hintId("long_unvisited-6");
        sendHint(id, "long_unvisited-6", "Hof ohne Koordinaten");
        sendHint(id, "long_unvisited-6", "Hof ohne Koordinaten");
        sendHint("alert:" + DEALER + ":marker", "marker", "Marker");
        // Kafka liefert je Partition in Reihenfolge; alle drei haben denselben Key, also sind beide Kopien vor dem
        // Marker da
        waitUntil(() -> inTeam("alert:" + DEALER + ":marker") == 1);

        given().when().get("/notifications")
                .then().statusCode(200)
                .body("findAll { it.id == '" + id + "' }", hasSize(1));
    }

    private static String hintId(String alertId) {
        return "alert:" + DEALER + ":2026-12-21:" + alertId;
    }

    private long inTeam(String id) {
        return store.forUser(NotificationStore.teamKey(DEALER)).stream().filter(n -> n.id().equals(id)).count();
    }

    /** Wie AlertEvents im terramax-service: audience=team, ohne userid, Key = Händler. */
    private void sendHint(String id, String alertId, String customerName) throws Exception {
        String event = """
                {
                  "specversion": "1.0",
                  "id": "%s",
                  "type": "de.thi.terramax.alert.weekly",
                  "source": "/terramax-service",
                  "time": "2026-12-21T05:00:00Z",
                  "subject": "%s",
                  "audience": "team",
                  "dealerid": "%s",
                  "datacontenttype": "application/json",
                  "data": { "deliveredOn": "2026-12-21", "id": "%s", "customerName": "%s", "placement": "shown" }
                }
                """.formatted(id, alertId, DEALER, alertId, customerName);
        Map<String, Object> config = Map.of(
                ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrapServers,
                ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class,
                ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, StringSerializer.class);
        try (KafkaProducer<String, String> producer = new KafkaProducer<>(config)) {
            producer.send(new ProducerRecord<>("terramax.alert.events", DEALER, event)).get();
        }
    }

    /** Der Consumer liest asynchron: bis zu 30 Sekunden warten. */
    private static void waitUntil(BooleanSupplier condition) throws InterruptedException {
        for (int i = 0; i < 300 && !condition.getAsBoolean(); i++) {
            Thread.sleep(100);
        }
        assertTrue(condition.getAsBoolean(), "Hinweis ist nicht angekommen");
    }
}
