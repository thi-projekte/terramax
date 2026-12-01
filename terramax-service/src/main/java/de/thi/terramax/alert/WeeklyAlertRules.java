package de.thi.terramax.alert;

import de.thi.terramax.customer.CustomerSource;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;

/**
 * Regeln für die Wochen-Hinweise (#24, Konfidenz #131): Aus den Daten eines Händlers entsteht zum Zustelltag eine nach
 * Wichtigkeit sortierte Liste von Anlässen. Ohne Datenbank, damit die Regeln einzeln testbar sind; die Daten lädt
 * {@link WeeklyAlertData}.
 * <ol>
 * <li>{@link AlertKind#FOLLOW_UP}: Folgetermin aus dem letzten Protokoll, fällig bis Ende der Woche oder seit höchstens
 * {@value #FOLLOW_UP_OVERDUE_DAYS} Tagen überfällig, und seit dem Protokoll kein Besuch. Überfällige zuerst.</li>
 * <li>{@link AlertKind#SKIPPED_VISIT}: übersprungener Halt einer Tour der letzten {@value #WEEK} Tage, seitdem kein
 * Besuch. Neueste zuerst.</li>
 * <li>{@link AlertKind#NEW_LEAD}: Lead mit Erfassung in den letzten {@value #WEEK} Tagen, noch nie besucht. Neueste
 * zuerst.</li>
 * <li>{@link AlertKind#LONG_UNVISITED}: Kunde nie oder seit mindestens {@value #LONG_UNVISITED_DAYS} Tagen nicht
 * besucht, höchstens {@value #MAX_LONG_UNVISITED}. Nie besuchte zuerst, dann die ältesten.</li>
 * </ol>
 * Je Kunde nur der wichtigste Anlass, insgesamt höchstens {@value #MAX_ALERTS} (begrenzt auch die Kosten der
 * Bewertung).
 */
public final class WeeklyAlertRules {

    static final int WEEK = 7;
    static final int FOLLOW_UP_OVERDUE_DAYS = 28;
    static final int LONG_UNVISITED_DAYS = 180;
    static final int MAX_LONG_UNVISITED = 3;
    static final int MAX_ALERTS = 10;
    static final int MAX_TEXT = 120;

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd.MM.yyyy");

    private WeeklyAlertRules() {
    }

    /** Kunde oder Lead des Händlers. */
    public record CustomerInfo(long id, String region, String segment, boolean lead) {
    }

    /** Letztes Besuchsprotokoll eines Kunden mit Folgetermin. */
    public record FollowUp(long customerId, LocalDate protocolDate, LocalDate followUpDate, String nextSteps) {
    }

    /** Übersprungener Halt. */
    public record SkippedStop(long customerId, LocalDate tourDate, String reason) {
    }

    /** Letzte Erfassung eines Leads (Schnellerfassung). */
    public record LeadCapture(long customerId, LocalDate capturedOn, CustomerSource source, String eventName,
            String comment) {
    }

    /** Alles, was die Regeln brauchen. {@code lastVisits}: Kunden ohne Besuch fehlen. */
    public record Inputs(List<CustomerInfo> customers, Map<Long, LocalDate> lastVisits, List<FollowUp> followUps,
            List<SkippedStop> skippedStops, List<LeadCapture> leadCaptures) {
    }

    /** Ein Anlass, noch ohne Bewertung. {@code facts} sind die Angaben für den Bewerter, ohne Namen. */
    public record Candidate(AlertKind kind, CustomerInfo customer, String reason, List<String> basedOn,
            String facts) {
    }

    public static List<Candidate> collect(LocalDate deliveredOn, Inputs inputs) {
        Map<Long, CustomerInfo> customers = new HashMap<>();
        inputs.customers().forEach(c -> customers.put(c.id(), c));
        List<Candidate> result = new ArrayList<>();
        Set<Long> seen = new HashSet<>();

        LocalDate weekEnd = deliveredOn.plusDays(WEEK - 1L);
        inputs.followUps().stream()
                .filter(f -> !f.followUpDate().isAfter(weekEnd)
                        && !f.followUpDate().isBefore(deliveredOn.minusDays(FOLLOW_UP_OVERDUE_DAYS)))
                .filter(f -> notVisitedAfter(inputs.lastVisits().get(f.customerId()), f.protocolDate()))
                .sorted(Comparator.comparing(FollowUp::followUpDate))
                .forEach(f -> add(result, seen, customers.get(f.customerId()),
                        c -> followUp(c, f, deliveredOn, inputs.lastVisits().get(c.id()))));

        inputs.skippedStops().stream()
                .filter(s -> s.tourDate().isBefore(deliveredOn)
                        && !s.tourDate().isBefore(deliveredOn.minusDays(WEEK)))
                .filter(s -> notVisitedAfter(inputs.lastVisits().get(s.customerId()), s.tourDate().minusDays(1)))
                .sorted(Comparator.comparing(SkippedStop::tourDate).reversed())
                .forEach(s -> add(result, seen, customers.get(s.customerId()),
                        c -> skipped(c, s, deliveredOn, inputs.lastVisits().get(c.id()))));

        inputs.leadCaptures().stream()
                .filter(l -> !l.capturedOn().isAfter(deliveredOn)
                        && !l.capturedOn().isBefore(deliveredOn.minusDays(WEEK)))
                .filter(l -> inputs.lastVisits().get(l.customerId()) == null)
                .sorted(Comparator.comparing(LeadCapture::capturedOn).reversed())
                .forEach(l -> add(result, seen, customers.get(l.customerId()), c -> newLead(c, l, deliveredOn)));

        LocalDate longAgo = deliveredOn.minusDays(LONG_UNVISITED_DAYS);
        inputs.customers().stream().filter(c -> !c.lead()).filter(c -> !seen.contains(c.id()))
                .filter(c -> {
                    LocalDate last = inputs.lastVisits().get(c.id());
                    return last == null || !last.isAfter(longAgo);
                })
                .sorted(Comparator.comparing((CustomerInfo c) -> inputs.lastVisits().get(c.id()),
                        Comparator.nullsFirst(Comparator.naturalOrder())).thenComparingLong(CustomerInfo::id))
                .limit(MAX_LONG_UNVISITED)
                .forEach(c -> add(result, seen, c, x -> longUnvisited(x, inputs.lastVisits().get(x.id()),
                        deliveredOn)));

        return List.copyOf(result.subList(0, Math.min(result.size(), MAX_ALERTS)));
    }

    private static boolean notVisitedAfter(LocalDate lastVisit, LocalDate since) {
        return lastVisit == null || !lastVisit.isAfter(since);
    }

    private static void add(List<Candidate> result, Set<Long> seen, CustomerInfo customer,
            Function<CustomerInfo, Candidate> build) {
        if (customer != null && seen.add(customer.id())) {
            result.add(build.apply(customer));
        }
    }

    private static Candidate followUp(CustomerInfo c, FollowUp f, LocalDate deliveredOn, LocalDate lastVisit) {
        long overdue = ChronoUnit.DAYS.between(f.followUpDate(), deliveredOn);
        String when;
        if (overdue > 0) {
            when = "seit " + overdue + (overdue == 1 ? " Tag" : " Tagen") + " überfällig";
        } else if (overdue == 0) {
            when = "am Tag der Zustellung";
        } else {
            when = "am " + DATE.format(f.followUpDate());
        }
        String nextSteps = shorten(f.nextSteps());
        String reason = "Folgetermin " + when + (nextSteps.isEmpty() ? "" : ": " + nextSteps);
        List<String> basedOn = new ArrayList<>();
        basedOn.add("Besuchsprotokoll vom " + DATE.format(f.protocolDate()));
        basedOn.add("Folgetermin: " + DATE.format(f.followUpDate()));
        if (!nextSteps.isEmpty()) {
            basedOn.add("Nächste Schritte: " + nextSteps);
        }
        return candidate(AlertKind.FOLLOW_UP, c, reason, basedOn, deliveredOn, lastVisit);
    }

    private static Candidate skipped(CustomerInfo c, SkippedStop s, LocalDate deliveredOn, LocalDate lastVisit) {
        String why = shorten(s.reason());
        String reason = "Besuch am " + DATE.format(s.tourDate()) + " übersprungen und noch nicht nachgeholt";
        List<String> basedOn = new ArrayList<>();
        basedOn.add("Besuchstour vom " + DATE.format(s.tourDate()));
        if (!why.isEmpty()) {
            basedOn.add("Grund: " + why);
        }
        return candidate(AlertKind.SKIPPED_VISIT, c, reason, basedOn, deliveredOn, lastVisit);
    }

    private static Candidate newLead(CustomerInfo c, LeadCapture l, LocalDate deliveredOn) {
        String event = shorten(l.eventName());
        String comment = shorten(l.comment());
        String where = event.isEmpty() ? source(l.source()) : "„" + event + "“";
        String reason = "Neuer Lead" + (where.isEmpty() ? "" : " (" + where + ")") + ", noch nicht besucht";
        List<String> basedOn = new ArrayList<>();
        basedOn.add("Schnellerfassung vom " + DATE.format(l.capturedOn()));
        if (!comment.isEmpty()) {
            basedOn.add("Kommentar: " + comment);
        }
        return candidate(AlertKind.NEW_LEAD, c, reason, basedOn, deliveredOn, null);
    }

    private static Candidate longUnvisited(CustomerInfo c, LocalDate lastVisit, LocalDate deliveredOn) {
        String reason = lastVisit == null ? "Noch nie besucht"
                : "Seit " + ChronoUnit.DAYS.between(lastVisit, deliveredOn) + " Tagen nicht besucht";
        return candidate(AlertKind.LONG_UNVISITED, c, reason, List.of(lastVisit(lastVisit)), deliveredOn,
                lastVisit);
    }

    private static Candidate candidate(AlertKind kind, CustomerInfo c, String reason, List<String> basedOn,
            LocalDate deliveredOn, LocalDate lastVisit) {
        String facts = "Art: " + kind.label() + " | Region: " + orUnknown(c.region()) + " | Segment: "
                + orUnknown(c.segment()) + " | " + lastVisit(lastVisit) + " | Zustellung: " + DATE.format(deliveredOn)
                + " | " + String.join(" | ", basedOn);
        return new Candidate(kind, c, reason, List.copyOf(basedOn), facts);
    }

    private static String lastVisit(LocalDate lastVisit) {
        return "letzter Besuch: " + (lastVisit == null ? "nie" : DATE.format(lastVisit));
    }

    private static String source(CustomerSource source) {
        if (source == null) {
            return "";
        }
        return switch (source) {
            case MESSE -> "Messe";
            case BESUCH -> "Besuch";
            case MANUELL -> "manuell erfasst";
        };
    }

    private static String orUnknown(String value) {
        return value == null || value.isBlank() ? "unbekannt" : value.replace('|', '/');
    }

    /** Freitext einzeilig und gekürzt, wie er in Hinweis und Fakten steht. */
    static String shorten(String text) {
        if (text == null) {
            return "";
        }
        String line = text.replaceAll("\\s+", " ").replace('|', '/').strip();
        return line.length() <= MAX_TEXT ? line : line.substring(0, MAX_TEXT - 1).stripTrailing() + "…";
    }
}
