package de.thi.terramax.alert;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import de.thi.terramax.alert.WeeklyAlertRules.Candidate;
import de.thi.terramax.alert.WeeklyAlertRules.CustomerInfo;
import de.thi.terramax.alert.WeeklyAlertRules.FollowUp;
import de.thi.terramax.alert.WeeklyAlertRules.Inputs;
import de.thi.terramax.alert.WeeklyAlertRules.LeadCapture;
import de.thi.terramax.alert.WeeklyAlertRules.SkippedStop;
import de.thi.terramax.customer.CustomerSource;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class WeeklyAlertRulesTest {

    private static final LocalDate MONDAY = LocalDate.of(2026, 11, 30);

    private static CustomerInfo customer(long id) {
        return new CustomerInfo(id, "Mostviertel", "Grünland", false);
    }

    private static CustomerInfo lead(long id) {
        return new CustomerInfo(id, "Innviertel", null, true);
    }

    /** Alle Kunden zuletzt gestern besucht, damit „lange nicht besucht“ nur greift, wo gewollt. */
    private static Map<Long, LocalDate> visitedYesterday(List<CustomerInfo> customers) {
        Map<Long, LocalDate> visits = new HashMap<>();
        customers.stream().filter(c -> !c.lead()).forEach(c -> visits.put(c.id(), MONDAY.minusDays(1)));
        return visits;
    }

    private static List<Candidate> collect(List<CustomerInfo> customers, Map<Long, LocalDate> visits,
            List<FollowUp> followUps, List<SkippedStop> skipped, List<LeadCapture> leads) {
        return WeeklyAlertRules.collect(MONDAY, new Inputs(customers, visits, followUps, skipped, leads));
    }

    @Test
    void followUpDueThisWeekWithNextSteps() {
        List<CustomerInfo> customers = List.of(customer(1));
        Map<Long, LocalDate> visits = Map.of(1L, LocalDate.of(2026, 11, 4));
        List<Candidate> result = collect(customers, visits,
                List.of(new FollowUp(1, LocalDate.of(2026, 11, 4), LocalDate.of(2026, 12, 2), "Angebot\nMähwerk")),
                List.of(), List.of());

        assertEquals(1, result.size());
        Candidate c = result.get(0);
        assertEquals(AlertKind.FOLLOW_UP, c.kind());
        assertEquals("Folgetermin am 02.12.2026: Angebot Mähwerk", c.reason());
        assertEquals(List.of("Besuchsprotokoll vom 04.11.2026", "Folgetermin: 02.12.2026",
                "Nächste Schritte: Angebot Mähwerk"), c.basedOn());
        assertEquals("Art: Folgetermin | Region: Mostviertel | Segment: Grünland | letzter Besuch: 04.11.2026 | "
                + "Zustellung: 30.11.2026 | Besuchsprotokoll vom 04.11.2026 | Folgetermin: 02.12.2026 | "
                + "Nächste Schritte: Angebot Mähwerk", c.facts());
    }

    @Test
    void followUpTodayOverdueAndOutOfWindow() {
        List<CustomerInfo> customers = List.of(customer(1), customer(2), customer(3), customer(4), customer(5));
        LocalDate protocol = LocalDate.of(2026, 10, 1);
        Map<Long, LocalDate> visits = new HashMap<>();
        customers.forEach(c -> visits.put(c.id(), protocol));
        List<Candidate> result = collect(customers, visits, List.of(
                new FollowUp(1, protocol, MONDAY, null),
                new FollowUp(2, protocol, MONDAY.minusDays(1), " "),
                new FollowUp(3, protocol, MONDAY.minusDays(WeeklyAlertRules.FOLLOW_UP_OVERDUE_DAYS + 1L), null),
                new FollowUp(4, protocol, MONDAY.plusDays(WeeklyAlertRules.WEEK), null),
                new FollowUp(5, protocol, MONDAY.minusDays(3), null)), List.of(), List.of());

        List<Candidate> followUps = result.stream().filter(c -> c.kind() == AlertKind.FOLLOW_UP).toList();
        assertEquals(List.of(5L, 2L, 1L), followUps.stream().map(c -> c.customer().id()).toList(),
                "überfällige zuerst; zu alte und nächste Woche fehlen");
        assertEquals("Folgetermin seit 3 Tagen überfällig", followUps.get(0).reason());
        assertEquals("Folgetermin seit 1 Tag überfällig", followUps.get(1).reason());
        assertEquals("Folgetermin am Tag der Zustellung", followUps.get(2).reason());
    }

    @Test
    void followUpIsDroppedWhenVisitedAfterTheProtocol() {
        List<CustomerInfo> customers = List.of(customer(1));
        List<Candidate> result = collect(customers, Map.of(1L, LocalDate.of(2026, 11, 20)),
                List.of(new FollowUp(1, LocalDate.of(2026, 11, 4), LocalDate.of(2026, 12, 1), "Anrufen")), List.of(),
                List.of());

        assertTrue(result.isEmpty(), "nach dem Protokoll schon wieder besucht");
    }

    @Test
    void skippedVisitOfLastWeekUnlessMadeUp() {
        List<CustomerInfo> customers = List.of(customer(1), customer(2), customer(3), customer(4));
        Map<Long, LocalDate> visits = new HashMap<>(Map.of(1L, LocalDate.of(2026, 10, 1), 2L,
                LocalDate.of(2026, 11, 27), 3L, LocalDate.of(2026, 10, 1)));
        List<Candidate> result = collect(customers, visits, List.of(), List.of(
                new SkippedStop(1, LocalDate.of(2026, 11, 25), "Kunde\nnicht da"),
                new SkippedStop(2, LocalDate.of(2026, 11, 25), "Krank"),
                new SkippedStop(3, LocalDate.of(2026, 11, 22), "zu alt"),
                new SkippedStop(4, LocalDate.of(2026, 11, 26), null)), List.of());

        List<Candidate> skipped = result.stream().filter(c -> c.kind() == AlertKind.SKIPPED_VISIT).toList();
        assertEquals(List.of(4L, 1L), skipped.stream().map(c -> c.customer().id()).toList(),
                "neueste zuerst; nachgeholt (2) und älter als eine Woche (3) fehlen");
        assertEquals("Besuch am 25.11.2026 übersprungen und noch nicht nachgeholt", skipped.get(1).reason());
        assertEquals(List.of("Besuchstour vom 25.11.2026", "Grund: Kunde nicht da"), skipped.get(1).basedOn());
        assertEquals(List.of("Besuchstour vom 26.11.2026"), skipped.get(0).basedOn());
    }

    @Test
    void newLeadOfLastWeekNotYetVisited() {
        List<CustomerInfo> customers = List.of(lead(1), lead(2), lead(3), lead(4));
        List<Candidate> result = collect(customers, Map.of(3L, LocalDate.of(2026, 11, 29)), List.of(), List.of(),
                List.of(new LeadCapture(1, LocalDate.of(2026, 11, 26), CustomerSource.MESSE, "Agraria", "Will 6R"),
                        new LeadCapture(2, LocalDate.of(2026, 11, 28), CustomerSource.MANUELL, null, null),
                        new LeadCapture(3, LocalDate.of(2026, 11, 27), CustomerSource.MESSE, null, null),
                        new LeadCapture(4, LocalDate.of(2026, 11, 20), CustomerSource.MESSE, null, null)));

        assertEquals(List.of(2L, 1L), result.stream().map(c -> c.customer().id()).toList(),
                "neueste zuerst; besuchter (3) und alter Lead (4) fehlen, Leads nie als „lange nicht besucht“");
        assertEquals("Neuer Lead (manuell erfasst), noch nicht besucht", result.get(0).reason());
        assertEquals("Neuer Lead („Agraria“), noch nicht besucht", result.get(1).reason());
        assertEquals(List.of("Schnellerfassung vom 26.11.2026", "Kommentar: Will 6R"), result.get(1).basedOn());
        assertTrue(result.get(1).facts().contains("Segment: unbekannt"));
    }

    @Test
    void longUnvisitedNeverFirstThenOldestAndLimited() {
        List<CustomerInfo> customers = List.of(customer(1), customer(2), customer(3), customer(4), customer(5),
                customer(6));
        Map<Long, LocalDate> visits = Map.of(1L, MONDAY.minusDays(WeeklyAlertRules.LONG_UNVISITED_DAYS), 2L,
                MONDAY.minusDays(WeeklyAlertRules.LONG_UNVISITED_DAYS - 1L), 3L, MONDAY.minusDays(400), 6L,
                MONDAY.minusDays(10));
        List<Candidate> result = collect(customers, visits, List.of(), List.of(), List.of());

        assertEquals(WeeklyAlertRules.MAX_LONG_UNVISITED, result.size());
        assertEquals(List.of(4L, 5L, 3L), result.stream().map(c -> c.customer().id()).toList(),
                "nie besucht (nach ID), dann am längsten her; 1 ist genau an der Grenze, aber zu spät dran");
        assertEquals("Noch nie besucht", result.get(0).reason());
        assertEquals(List.of("letzter Besuch: nie"), result.get(0).basedOn());
        assertEquals("Seit 400 Tagen nicht besucht", result.get(2).reason());
    }

    @Test
    void longUnvisitedIncludesTheBoundary() {
        List<CustomerInfo> customers = List.of(customer(1), customer(2));
        List<Candidate> result = collect(customers,
                Map.of(1L, MONDAY.minusDays(WeeklyAlertRules.LONG_UNVISITED_DAYS), 2L,
                        MONDAY.minusDays(WeeklyAlertRules.LONG_UNVISITED_DAYS - 1L)),
                List.of(), List.of(), List.of());

        assertEquals(List.of(1L), result.stream().map(c -> c.customer().id()).toList());
    }

    @Test
    void oneAlertPerCustomerTheMostImportantWins() {
        List<CustomerInfo> customers = List.of(customer(1));
        Map<Long, LocalDate> visits = Map.of(1L, LocalDate.of(2026, 1, 1));
        List<Candidate> result = collect(customers, visits,
                List.of(new FollowUp(1, LocalDate.of(2026, 1, 1), MONDAY, "Anrufen")),
                List.of(new SkippedStop(1, LocalDate.of(2026, 11, 25), "Krank")), List.of());

        assertEquals(1, result.size());
        assertEquals(AlertKind.FOLLOW_UP, result.get(0).kind());
    }

    @Test
    void orderOfKindsAndOverallLimit() {
        List<CustomerInfo> customers = new ArrayList<>();
        List<FollowUp> followUps = new ArrayList<>();
        for (long id = 1; id <= 12; id++) {
            customers.add(customer(id));
            followUps.add(new FollowUp(id, LocalDate.of(2026, 10, 1), MONDAY.plusDays(id % 5), null));
        }
        customers.add(customer(20));
        customers.add(lead(21));
        Map<Long, LocalDate> visits = visitedYesterday(customers);
        customers.forEach(c -> visits.computeIfPresent(c.id(), (k, v) -> LocalDate.of(2026, 10, 1)));
        visits.remove(20L);

        List<Candidate> result = collect(customers, visits, followUps,
                List.of(new SkippedStop(20, LocalDate.of(2026, 11, 25), "Krank")),
                List.of(new LeadCapture(21, MONDAY, CustomerSource.MESSE, null, null)));

        assertEquals(WeeklyAlertRules.MAX_ALERTS, result.size());
        assertTrue(result.stream().allMatch(c -> c.kind() == AlertKind.FOLLOW_UP),
                "Folgetermine gehen vor, die Liste ist begrenzt");
    }

    @Test
    void kindsAreSortedByImportance() {
        List<CustomerInfo> customers = List.of(customer(1), customer(2), lead(3), customer(4));
        Map<Long, LocalDate> visits = new HashMap<>(Map.of(1L, LocalDate.of(2026, 10, 1), 2L,
                LocalDate.of(2026, 10, 1)));
        List<Candidate> result = collect(customers, visits,
                List.of(new FollowUp(1, LocalDate.of(2026, 10, 1), MONDAY.plusDays(2), null)),
                List.of(new SkippedStop(2, LocalDate.of(2026, 11, 25), "Krank")),
                List.of(new LeadCapture(3, MONDAY, CustomerSource.MESSE, null, null)));

        assertEquals(List.of(AlertKind.FOLLOW_UP, AlertKind.SKIPPED_VISIT, AlertKind.NEW_LEAD,
                AlertKind.LONG_UNVISITED), result.stream().map(Candidate::kind).toList());
    }

    @Test
    void unknownCustomersAreIgnored() {
        List<Candidate> result = collect(List.of(), Map.of(), List.of(new FollowUp(9, MONDAY, MONDAY, null)),
                List.of(new SkippedStop(9, MONDAY.minusDays(1), null)),
                List.of(new LeadCapture(9, MONDAY, CustomerSource.MESSE, null, null)));

        assertTrue(result.isEmpty());
    }

    @Test
    void freeTextIsOneLineShortAndWithoutSeparators() {
        assertEquals("", WeeklyAlertRules.shorten(null));
        assertEquals("a / b c", WeeklyAlertRules.shorten("  a | b\n\tc "));
        String shortened = WeeklyAlertRules.shorten("x".repeat(300));
        assertEquals(WeeklyAlertRules.MAX_TEXT, shortened.length());
        assertTrue(shortened.endsWith("…"));
    }

    @Test
    void factsNeverContainNames() {
        List<Candidate> result = collect(List.of(customer(1)), Map.of(), List.of(), List.of(), List.of());

        assertFalse(result.get(0).facts().contains("Testbetrieb"));
        assertTrue(result.get(0).facts().startsWith("Art: Lange nicht besucht | Region: Mostviertel"));
    }
}
