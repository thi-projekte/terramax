package de.thi.terramax.notification;

import jakarta.enterprise.context.ApplicationScoped;

import java.util.HashMap;
import java.util.Map;

/**
 * Status je User und Mitteilung im Arbeitsspeicher (#193). Nach einem Neustart füllt {@link StatusEvents} ihn aus dem
 * Topic terramax.notification.status wieder.
 */
@ApplicationScoped
public class StatusStore {

    private final Map<String, Map<String, NotificationStatus>> byUser = new HashMap<>();

    public synchronized NotificationStatus get(String userId, String notificationId) {
        return byUser.getOrDefault(userId, Map.of()).getOrDefault(notificationId, NotificationStatus.NEU);
    }

    public synchronized void put(String userId, String notificationId, NotificationStatus status) {
        byUser.computeIfAbsent(userId, key -> new HashMap<>()).put(notificationId, status);
    }
}
