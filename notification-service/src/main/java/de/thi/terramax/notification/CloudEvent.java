package de.thi.terramax.notification;

import java.time.Instant;
import java.util.Map;

/**
 * Die Felder des CloudEvent-Umschlags aus Kafka, die der Service braucht (docs/kafka/README.md). {@code audience} und
 * {@code dealerid} sind optionale Extensions: Mit {@code audience = "dealer"} geht das Event zusätzlich an die Dealer
 * Principals des Händlers {@code dealerid}.
 */
public record CloudEvent(String id, String type, Instant time, String subject, String userid, String audience,
        String dealerid, Map<String, Object> data) {

    static final String AUDIENCE_DEALER = "dealer";

    /** true, wenn das Event auch an die Dealer Principals des Händlers geht. */
    boolean forDealer() {
        return AUDIENCE_DEALER.equals(audience) && dealerid != null && !dealerid.isBlank();
    }
}
