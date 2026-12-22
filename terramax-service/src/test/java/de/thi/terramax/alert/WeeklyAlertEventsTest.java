package de.thi.terramax.alert;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import de.thi.terramax.TestData;
import de.thi.terramax.common.ClockProducer;
import io.quarkus.test.junit.QuarkusTest;
import io.smallrye.reactive.messaging.kafka.api.OutgoingKafkaRecordMetadata;
import io.smallrye.reactive.messaging.memory.TestOutgoing;
import io.smallrye.reactive.messaging.memory.TestingConnector;
import jakarta.inject.Inject;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.List;
import org.eclipse.microprofile.reactive.messaging.Message;
import org.eclipse.microprofile.reactive.messaging.spi.Connector;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Hinweise der Woche nach Kafka (#191): der Zeitplan erzeugt sie je Händler und schickt jeden sichtbaren Hinweis als
 * Event an das ganze Team. Kafka ersetzt der In-Memory-Connector.
 */
@QuarkusTest
class WeeklyAlertEventsTest {

    @Inject
    TestData testData;

    @Inject
    WeeklyAlertJob job;

    @Inject
    @Connector(TestingConnector.CONNECTOR)
    TestingConnector connector;

    @Inject
    ObjectMapper objectMapper;

    private TestData.Fixture f;
    private LocalDate today;

    @BeforeEach
    void setUp() {
        f = testData.reset();
        testData.clearFollowUps();
        today = LocalDate.now(ClockProducer.ZONE);
        job.forget();
        sink().clear();
    }

    @Test
    void everyVisibleHintBecomesOneTeamEvent() {
        testData.addFollowUp(f.ownTour(), f.huber(), OffsetDateTime.now(), today.plusDays(2), "Angebot schicken");

        job.deliver(today);

        List<Message<String>> own = sent().stream().filter(m -> TestData.DEALER.equals(key(m))).toList();
        assertFalse(own.isEmpty(), "keine Hinweise für " + TestData.DEALER + " gesendet");
        for (Message<String> message : own) {
            JsonNode event = json(message);
            assertEquals(AlertEvents.TYPE, event.get("type").asString());
            assertEquals("team", event.get("audience").asString());
            assertEquals(TestData.DEALER, event.get("dealerid").asString());
            assertTrue(event.get("userid") == null, "Team-Hinweise richten sich an keinen einzelnen Nutzer");
            assertEquals("alert:" + TestData.DEALER + ":" + today + ":" + event.get("subject").asString(),
                    event.get("id").asString());
            assertEquals(today.toString(), event.get("data").get("deliveredOn").asString());
            assertTrue(List.of("shown", "more").contains(event.get("data").get("placement").asString()));
        }
        JsonNode followUp = own.stream().map(this::json)
                .filter(e -> e.get("subject").asString().equals("follow_up-" + f.huber())).findFirst().orElseThrow();
        assertEquals("Hof Huber", followUp.get("data").get("customerName").asString());
        assertEquals("Folgetermin", followUp.get("data").get("label").asString());
    }

    @Test
    void aWeekIsSentOnlyOnce() {
        testData.addFollowUp(f.ownTour(), f.huber(), OffsetDateTime.now(), today.plusDays(2), "Angebot schicken");

        job.deliver(today);
        int first = sent().size();
        job.deliver(today);

        assertTrue(first > 0);
        assertEquals(first, sent().size(), "die Woche wurde ein zweites Mal gesendet");
    }

    @Test
    void allHintsOfAWeekShareTheDeliveryTime() {
        testData.addFollowUp(f.ownTour(), f.huber(), OffsetDateTime.now(), today.plusDays(2), "Angebot schicken");

        job.deliver(today);

        // Verschiedene Zeiten würden die Reihenfolge im Frontend umdrehen (neueste zuerst)
        List<String> times = sent().stream().map(m -> json(m).get("time").asString()).toList();
        assertTrue(times.size() > 1, "zu wenige Hinweise für den Test");
        assertEquals(List.of(WeeklyAlertJob.deliveryTime(today).toString()), times.stream().distinct().toList());
    }

    @Test
    void aFailedWeekIsSentAgain() {
        testData.addFollowUp(f.ownTour(), f.huber(), OffsetDateTime.now(), today.plusDays(2), "Angebot schicken");
        job.deliver(today);
        List<Message<String>> first = sent();
        Message<String> failed = first.stream().filter(m -> TestData.DEALER.equals(key(m))).findFirst().orElseThrow();
        List<String> ofDealer = first.stream().filter(m -> TestData.DEALER.equals(key(m)))
                .map(m -> json(m).get("id").asString()).toList();

        failed.nack(new IllegalStateException("Kafka nicht erreichbar")).toCompletableFuture().join();
        sink().clear();
        job.deliver(today);

        // Nur der betroffene Händler, mit denselben IDs (für den notification-service Duplikate)
        assertEquals(ofDealer, sent().stream().map(m -> json(m).get("id").asString()).toList());
    }

    @Test
    void deliveryDayIsMondayAtSix() {
        LocalDate monday = LocalDate.of(2026, 12, 21);
        assertEquals(monday.minusWeeks(1), WeeklyAlertJob.deliveredOn(monday.atTime(5, 59)));
        assertEquals(monday, WeeklyAlertJob.deliveredOn(monday.atTime(6, 0)));
        assertEquals(monday, WeeklyAlertJob.deliveredOn(LocalDateTime.of(2026, 12, 27, 23, 0)));
        assertEquals(monday.minusWeeks(1), WeeklyAlertJob.deliveredOn(LocalDateTime.of(2026, 12, 20, 12, 0)));
    }

    private TestOutgoing<String> sink() {
        return connector.sink(AlertEvents.CHANNEL);
    }

    private List<Message<String>> sent() {
        return List.copyOf(sink().sent());
    }

    private static Object key(Message<String> message) {
        return message.getMetadata(OutgoingKafkaRecordMetadata.class).orElseThrow().getKey();
    }

    private JsonNode json(Message<String> message) {
        return objectMapper.readTree(message.getPayload());
    }
}
