package de.thi.terramax.notification;

import jakarta.enterprise.context.ApplicationScoped;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Hält die Benachrichtigungen je Empfänger im Arbeitsspeicher. Empfänger ist ein Benutzer (Keycloak-{@code sub}) oder
 * ein Händler ({@link #dealerKey(String)}, {@link #teamKey(String)}). Nach einem Neustart ist der Speicher leer; der
 * Consumer liest das Topic dann von vorn.
 */
@ApplicationScoped
public class NotificationStore {

    private static final String DEALER_PREFIX = "dealer:";
    private static final String TEAM_PREFIX = "team:";

    private final Map<String, List<Notification>> byUser = new HashMap<>();

    /** Schlüssel für die Benachrichtigungen an alle Dealer Principals eines Händlers. */
    public static String dealerKey(String dealerId) {
        return DEALER_PREFIX + dealerId;
    }

    /** Schlüssel für Events an das ganze Team eines Händlers, Sales und Dealer Principals (#191). */
    public static String teamKey(String dealerId) {
        return TEAM_PREFIX + dealerId;
    }

    public synchronized boolean add(String userId, Notification notification) {
        List<Notification> list = byUser.computeIfAbsent(userId, key -> new ArrayList<>());
        boolean known = list.stream().anyMatch(n -> n.id().equals(notification.id()));
        if (known) {
            return false;
        }
        list.add(notification);
        return true;
    }

    public synchronized List<Notification> forUser(String userId) {
        return List.copyOf(byUser.getOrDefault(userId, List.of()));
    }
}
