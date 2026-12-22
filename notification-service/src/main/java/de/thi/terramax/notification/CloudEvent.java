package de.thi.terramax.notification;

import java.time.Instant;
import java.util.Map;

/**
 * Die Felder des CloudEvent-Umschlags aus Kafka, die der Service braucht (docs/kafka/README.md). {@code audience} und
 * {@code dealerid} sind optionale Extensions: Mit {@code audience = "dealer"} geht das Event zusätzlich an die Dealer
 * Principals des Händlers {@code dealerid}, mit {@code audience = "team"} an alle Nutzer des Händlers (#191).
 */
public record CloudEvent(String id, String type, Instant time, String subject, String userid, String audience,
        String dealerid, Map<String, Object> data) {

    static final String AUDIENCE_DEALER = "dealer";
    static final String AUDIENCE_TEAM = "team";

    /** true, wenn das Event auch an die Dealer Principals des Händlers geht. */
    boolean forDealer() {
        return AUDIENCE_DEALER.equals(audience) && dealerid != null && !dealerid.isBlank();
    }

    /** true, wenn das Event an alle Nutzer des Händlers geht (Sales und Dealer Principals, #191). */
    boolean forTeam() {
        return AUDIENCE_TEAM.equals(audience) && dealerid != null && !dealerid.isBlank();
    }
}
