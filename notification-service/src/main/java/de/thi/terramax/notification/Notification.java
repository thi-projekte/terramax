package de.thi.terramax.notification;

import java.time.Instant;
import java.util.Map;

/**
 * Eine Benachrichtigung, wie die SPA sie bekommt. Die Felder stammen aus dem CloudEvent (docs/kafka/README.md);
 * {@code actor} ist der Keycloak-{@code sub} dessen, der das Ereignis ausgelöst hat (CloudEvent {@code userid}).
 */
public record Notification(String id, String type, Instant time, String subject, String actor,
        Map<String, Object> data) {
}
