package de.thi.terramax.alert;

import de.thi.terramax.alert.WeeklyAlertsDto.AlertDto;
import io.smallrye.reactive.messaging.kafka.api.OutgoingKafkaRecordMetadata;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import org.eclipse.microprofile.reactive.messaging.Channel;
import org.eclipse.microprofile.reactive.messaging.Emitter;
import org.eclipse.microprofile.reactive.messaging.Message;
import org.jboss.logging.Logger;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

/**
 * Schickt die Hinweise der Woche als Events an Kafka ({@code terramax.alert.events}, #191), damit der
 * notification-service sie wie neue Leads in Glocke und Mitteilungen zeigt. Format: docs/kafka/README.md,
 * „Hinweis-Events“. Geloggt wird nur die ID des Hinweises, nie Kundendaten.
 */
@ApplicationScoped
public class AlertEvents {

    static final String CHANNEL = "alert-events";
    static final String TYPE = "de.thi.terramax.alert.weekly";
    static final String AUDIENCE_TEAM = "team";

    private static final Logger LOG = Logger.getLogger(AlertEvents.class);

    @Inject
    @Channel(CHANNEL)
    Emitter<String> emitter;

    @Inject
    ObjectMapper objectMapper;

    /** Ein Event je Hinweis aus der Glocke und aus „Mehr anzeigen“; ausgeblendete werden nicht gesendet. */
    public void publish(WeeklyAlertsDto weekly) {
        weekly.alerts().forEach(alert -> publish(weekly, alert, "shown"));
        weekly.more().forEach(alert -> publish(weekly, alert, "more"));
    }

    private void publish(WeeklyAlertsDto weekly, AlertDto alert, String placement) {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("deliveredOn", weekly.deliveredOn().toString());
        data.putAll(objectMapper.convertValue(alert, new TypeReference<Map<String, Object>>() {
        }));
        data.put("placement", placement);

        Map<String, Object> event = new LinkedHashMap<>();
        event.put("specversion", "1.0");
        // Fest statt zufällig: derselbe Hinweis zweimal gesendet ist ein Duplikat
        event.put("id", "alert:" + weekly.dealerId() + ":" + weekly.deliveredOn() + ":" + alert.id());
        event.put("type", TYPE);
        event.put("source", "/terramax-service");
        event.put("time", Instant.now().toString());
        event.put("subject", alert.id());
        // An alle Nutzer des Händlers, Sales und Dealer Principals (#191)
        event.put("audience", AUDIENCE_TEAM);
        event.put("dealerid", weekly.dealerId());
        event.put("datacontenttype", "application/json");
        event.put("data", data);

        try {
            OutgoingKafkaRecordMetadata<String> metadata = OutgoingKafkaRecordMetadata.<String> builder()
                    .withKey(weekly.dealerId())
                    .build();
            Message<String> message = Message.of(objectMapper.writeValueAsString(event))
                    .addMetadata(metadata)
                    .withAck(() -> CompletableFuture.completedFuture(null))
                    .withNack(e -> {
                        LOG.errorf("Hinweis %s für %s nicht zugestellt: %s", alert.id(), weekly.dealerId(),
                                e.getMessage());
                        return CompletableFuture.completedFuture(null);
                    });
            emitter.send(message);
        } catch (RuntimeException e) {
            // z. B. Puffer voll, weil Kafka länger nicht erreichbar ist
            LOG.errorf("Hinweis %s für %s nicht gesendet: %s", alert.id(), weekly.dealerId(), e.getMessage());
        }
    }
}
