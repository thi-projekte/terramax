package de.thi.terramax.alert;

import de.thi.terramax.common.ClockProducer;
import de.thi.terramax.customer.Customer;
import io.quarkus.scheduler.Scheduled;
import io.quarkus.scheduler.Scheduled.ConcurrentExecution;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.context.control.ActivateRequestContext;
import jakarta.inject.Inject;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.jboss.logging.Logger;

/**
 * Erzeugt die Hinweise der Woche ohne Zutun eines Nutzers und schickt sie an Kafka (#191): ab Montag 06:00
 * (Europe/Vienna) für jeden Händler mit Kunden. Läuft alle 15 Minuten, damit nach einem Neustart oder Deploy die
 * laufende Woche nachgeholt wird. Erzeugt (und vom LLM bewertet) wird je Händler und Woche trotzdem nur einmal
 * ({@link WeeklyAlertService}); ein erneut gesendeter Hinweis ist für den notification-service ein Duplikat.
 */
@ApplicationScoped
public class WeeklyAlertJob {

    static final LocalTime START = LocalTime.of(6, 0);

    private static final Logger LOG = Logger.getLogger(WeeklyAlertJob.class);

    @Inject
    WeeklyAlertService service;

    @Inject
    AlertEvents events;

    @Inject
    Clock clock;

    /**
     * Seit dem Start dieser Instanz gesendet, je Händler und Zustelltag. Nimmt Kafka einen Hinweis nicht an, fällt die
     * Woche wieder heraus und der nächste Lauf sendet sie noch einmal; schon zugestellte Hinweise erkennt der
     * notification-service an der festen ID.
     */
    private final Set<String> sent = ConcurrentHashMap.newKeySet();

    @Scheduled(every = "15m", delayed = "30s", concurrentExecution = ConcurrentExecution.SKIP)
    @ActivateRequestContext
    void run() {
        deliver(deliveredOn(LocalDateTime.now(clock)));
    }

    /** Montag dieser Woche; vor Montag 06:00 noch der Montag davor */
    static LocalDate deliveredOn(LocalDateTime now) {
        LocalDate monday = now.toLocalDate().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        return now.isBefore(monday.atTime(START)) ? monday.minusWeeks(1) : monday;
    }

    /** Zeitpunkt der Zustellung: der Zustelltag um 06:00, unabhängig davon, wann tatsächlich gesendet wird */
    static Instant deliveryTime(LocalDate deliveredOn) {
        return deliveredOn.atTime(START).atZone(ClockProducer.ZONE).toInstant();
    }

    @ActivateRequestContext
    void deliver(LocalDate deliveredOn) {
        for (String dealerId : dealersWithCustomers()) {
            String key = dealerId + ":" + deliveredOn;
            if (!sent.add(key)) {
                continue;
            }
            try {
                events.publish(service.weekly(dealerId, deliveredOn), () -> sent.remove(key));
            } catch (RuntimeException e) {
                sent.remove(key); // beim nächsten Lauf erneut versuchen
                LOG.errorf("Hinweise der Woche für %s nicht erzeugt: %s", dealerId, e.getMessage());
            }
        }
    }

    /** Für die Tests: alles als ungesendet behandeln */
    void forget() {
        sent.clear();
    }

    private static List<String> dealersWithCustomers() {
        return Customer.getEntityManager()
                .createQuery("select distinct c.dealer.id from Customer c", String.class)
                .getResultList();
    }
}
