package de.thi.terramax.speech;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import io.smallrye.reactive.messaging.kafka.api.OutgoingKafkaRecordMetadata;
import io.smallrye.reactive.messaging.memory.TestOutgoing;
import io.smallrye.reactive.messaging.memory.TestingConnector;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.reactive.messaging.Message;
import org.eclipse.microprofile.reactive.messaging.spi.Connector;

import java.util.List;

/**
 * Liest in den Tests die Events, die statt an Kafka an den In-Memory-Connector gehen.
 */
@ApplicationScoped
public class EventSink {

    @Inject
    @Connector(TestingConnector.CONNECTOR)
    TestingConnector connector;

    @Inject
    ObjectMapper objectMapper;

    private TestOutgoing<String> sink() {
        return connector.sink(SpeechEvents.CHANNEL);
    }

    void clear() {
        sink().clear();
    }

    /** Typen ohne Präfix, z. B. "transcription.completed". */
    List<String> types() {
        return events().stream().map(e -> e.get("type").asString().substring(SpeechEvents.TYPE_PREFIX.length()))
                .toList();
    }

    List<JsonNode> events() {
        return sink().sent().stream().map(this::json).toList();
    }

    List<Object> keys() {
        return sink().sent().stream()
                .map(m -> m.getMetadata(OutgoingKafkaRecordMetadata.class).orElseThrow().getKey())
                .map(Object.class::cast)
                .toList();
    }

    private JsonNode json(Message<String> message) {
        try {
            return objectMapper.readTree(message.getPayload());
        } catch (Exception e) {
            throw new AssertionError(e);
        }
    }
}
