package de.thi.terramax.notification;

import io.smallrye.reactive.messaging.kafka.api.OutgoingKafkaRecordMetadata;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.apache.kafka.common.header.internals.RecordHeaders;
import org.eclipse.microprofile.reactive.messaging.Channel;
import org.eclipse.microprofile.reactive.messaging.Emitter;
import org.eclipse.microprofile.reactive.messaging.Incoming;
import org.eclipse.microprofile.reactive.messaging.Message;
import org.jboss.logging.Logger;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

/**
 * Schreibt den Gelesen-/Archiv-Status als Event in terramax.notification.status und liest ihn von dort zurück (#193).
 * So übersteht der Status einen Neustart, ohne dass der Service eine Datenbank braucht (docs/kafka/README.md).
 */
@ApplicationScoped
public class StatusEvents {

    static final String TYPE = "de.thi.terramax.notification.status.changed";

    private static final Logger LOG = Logger.getLogger(StatusEvents.class);

    @Inject
    ObjectMapper mapper;

    @Inject
    StatusStore store;

    @Inject
    @Channel("status-out")
    Emitter<String> emitter;

    /** Merkt sich den Stand sofort und schreibt ihn als Event; Key ist userid:Mitteilungs-ID. */
    public void publish(String userId, String notificationId, NotificationStatus status) {
        store.put(userId, notificationId, status);

        Map<String, Object> event = new LinkedHashMap<>();
        event.put("specversion", "1.0");
        event.put("id", UUID.randomUUID().toString());
        event.put("type", TYPE);
        event.put("source", "/notification-service");
        event.put("time", Instant.now().toString());
        event.put("subject", notificationId);
        event.put("userid", userId);
        event.put("datacontenttype", "application/json");
        event.put("data", Map.of("read", status.read(), "archived", status.archived()));

        try {
            RecordHeaders headers = new RecordHeaders();
            headers.add("content-type", "application/cloudevents+json".getBytes(StandardCharsets.UTF_8));
            OutgoingKafkaRecordMetadata<String> metadata = OutgoingKafkaRecordMetadata.<String> builder()
                    .withKey(userId + ":" + notificationId)
                    .withHeaders(headers)
                    .build();
            emitter.send(Message.of(mapper.writeValueAsString(event))
                    .addMetadata(metadata)
                    .withAck(() -> CompletableFuture.completedFuture(null))
                    .withNack(e -> {
                        LOG.errorf("Status für Mitteilung %s nicht gespeichert: %s", notificationId, e.getMessage());
                        return CompletableFuture.completedFuture(null);
                    }));
        } catch (RuntimeException e) {
            // z. B. Puffer voll, weil Kafka länger nicht erreichbar ist
            LOG.errorf("Status für Mitteilung %s nicht gesendet: %s", notificationId, e.getMessage());
        }
    }

    /** Liest das Topic beim Start von vorn und bei jeder Änderung; das neueste Event je Key gewinnt. */
    @Incoming("status-in")
    public void onStatus(String json) {
        try {
            CloudEvent event = mapper.readValue(json, CloudEvent.class);
            if (!TYPE.equals(event.type()) || event.userid() == null || event.subject() == null
                    || event.data() == null) {
                LOG.warn("Status-Event ohne type, userid, subject oder data übersprungen");
                return;
            }
            store.put(event.userid(), event.subject(), new NotificationStatus(
                    Boolean.TRUE.equals(event.data().get("read")), Boolean.TRUE.equals(event.data().get("archived"))));
        } catch (JacksonException e) {
            LOG.warn("Ungültiges Status-Event übersprungen");
        }
    }
}
