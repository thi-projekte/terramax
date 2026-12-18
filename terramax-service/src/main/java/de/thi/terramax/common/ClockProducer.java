package de.thi.terramax.common;

import jakarta.annotation.Priority;
import jakarta.enterprise.inject.Produces;
import jakarta.enterprise.inject.Reserve;
import jakarta.inject.Singleton;
import java.time.Clock;
import java.time.ZoneId;

/**
 * Uhr, aus der "heute" bestimmt wird (Zeitzone Wien, wie im tour-service). Als eigene Bean, damit Tests ein festes
 * Datum einsetzen können.
 */
public class ClockProducer {

    public static final ZoneId ZONE = ZoneId.of("Europe/Vienna");

    @Priority(0)
    @Produces
    @Singleton
    @Reserve
    Clock clock() {
        return Clock.system(ZONE);
    }
}
