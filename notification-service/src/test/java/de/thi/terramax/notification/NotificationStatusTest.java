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

import java.time.Instant;
import java.util.Map;
import java.util.function.BooleanSupplier;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Gelesen-/Archiv-Status je User und Mitteilung (#193): wird per REST gesetzt, gilt nur für den eigenen User, und kommt
 * nach einem Neustart aus dem Topic terramax.notification.status zurück.
 */
@QuarkusTest
class NotificationStatusTest {

    private static final String DEALER = "D-193";
    private static final String DANA = "user-dana-193";

    @ConfigProperty(name = "kafka.bootstrap.servers")
    String bootstrapServers;

    @Inject
    NotificationStore notifications;

    @Inject
    StatusStore status;

    // 1. Gelesen gilt nur für den User, der klickt
    @Test
    @TestSecurity(user = "dana", roles = "dealer_principal")
    @OidcSecurity(claims = { @Claim(key = "sub", value = DANA), @Claim(key = "dealer_id", value = DEALER) })
    void readStatusIsPerUser() throws Exception {
        neuerLead("st-1");

        setzeStatus("""
                { "ids": ["st-1"], "read": true }""", 204);

        waitUntil(() -> statusAusApi("st-1", "read"));
        // ein anderer Dealer Principal desselben Händlers hat sie noch nicht gelesen
        assertEquals(NotificationStatus.NEU, status.get("user-other-193", "st-1"));
    }

    // 2. Nach einem Neustart: der Stand kommt aus dem Status-Topic zurück
    @Test
    @TestSecurity(user = "dana", roles = "dealer_principal")
    @OidcSecurity(claims = { @Claim(key = "sub", value = DANA), @Claim(key = "dealer_id", value = DEALER) })
    void statusIsReadBackFromTopic() throws Exception {
        neuerLead("st-2");

        // so liegt das Event nach einem Neustart im Topic, geschrieben vom Service vor dem Neustart
        sendeStatusEvent("st-2", true, true);

        waitUntil(() -> statusAusApi("st-2", "read") && statusAusApi("st-2", "archived"));
    }

    // 3. Archivieren und Zurückholen; "gelesen" bleibt dabei erhalten
    @Test
    @TestSecurity(user = "dana", roles = "dealer_principal")
    @OidcSecurity(claims = { @Claim(key = "sub", value = DANA), @Claim(key = "dealer_id", value = DEALER) })
    void archiveAndRestoreKeepReadStatus() throws Exception {
        neuerLead("st-3");

        setzeStatus("""
                { "ids": ["st-3"], "read": true }""", 204);
        setzeStatus("""
                { "ids": ["st-3"], "archived": true }""", 204);
        waitUntil(() -> statusAusApi("st-3", "read") && statusAusApi("st-3", "archived"));

        setzeStatus("""
                { "ids": ["st-3"], "archived": false }""", 204);
        waitUntil(() -> statusAusApi("st-3", "read") && !statusAusApi("st-3", "archived"));
    }

    // 4. Ungültige Anfragen werden abgelehnt, fremde IDs ignoriert
    @Test
    @TestSecurity(user = "dana", roles = "dealer_principal")
    @OidcSecurity(claims = { @Claim(key = "sub", value = DANA), @Claim(key = "dealer_id", value = DEALER) })
    void invalidRequestsAreRejectedAndForeignIdsIgnored() {
        setzeStatus("""
                { "ids": [], "read": true }""", 400);
        setzeStatus("""
                { "ids": ["st-4"] }""", 400);

        // eine Mitteilung eines anderen Händlers: Antwort ok, aber kein Status gespeichert
        notifications.add(NotificationStore.dealerKey("D-999"), lead("st-fremd"));
        setzeStatus("""
                { "ids": ["st-fremd"], "read": true }""", 204);
        assertEquals(NotificationStatus.NEU, status.get(DANA, "st-fremd"));
    }

    // --- Hilfsmethoden ---

    /** Ein neuer Lead von Sam, sichtbar für alle Dealer Principals von D-193. */
    private void neuerLead(String id) {
        notifications.add(NotificationStore.dealerKey(DEALER), lead(id));
    }

    private static Notification lead(String id) {
        return new Notification(id, "de.thi.terramax.speech.lead.captured", Instant.now(), "lead:" + id,
                "user-sam-193", Map.of("customerId", 7));
    }

    private static void setzeStatus(String json, int erwarteterStatus) {
        given().contentType("application/json").body(json)
                .when().post("/notifications/status")
                .then().statusCode(erwarteterStatus);
    }

    /** read oder archived der Mitteilung, so wie GET /notifications sie liefert. */
    private static boolean statusAusApi(String id, String feld) {
        Boolean wert = given().when().get("/notifications")
                .then().statusCode(200)
                .extract().path("find { it.id == '" + id + "' }." + feld);
        return Boolean.TRUE.equals(wert);
    }

    /** Wie StatusEvents.publish: CloudEvent mit Key userid:Mitteilungs-ID. */
    private void sendeStatusEvent(String id, boolean read, boolean archived) throws Exception {
        String event = """
                {
                  "specversion": "1.0",
                  "id": "status-%s",
                  "type": "de.thi.terramax.notification.status.changed",
                  "source": "/notification-service",
                  "time": "2026-12-20T10:00:00Z",
                  "subject": "%s",
                  "userid": "%s",
                  "datacontenttype": "application/json",
                  "data": { "read": %s, "archived": %s }
                }
                """.formatted(id, id, DANA, read, archived);
        Map<String, Object> config = Map.of(
                ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrapServers,
                ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class,
                ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, StringSerializer.class);
        try (KafkaProducer<String, String> producer = new KafkaProducer<>(config)) {
            producer.send(new ProducerRecord<>("terramax.notification.status", DANA + ":" + id, event)).get();
        }
    }

    /** Kafka arbeitet asynchron: bis zu 30 Sekunden warten. */
    private static void waitUntil(BooleanSupplier condition) throws InterruptedException {
        for (int i = 0; i < 300 && !condition.getAsBoolean(); i++) {
            Thread.sleep(100);
        }
        assertTrue(condition.getAsBoolean(), "Status ist nicht angekommen");
    }
}
