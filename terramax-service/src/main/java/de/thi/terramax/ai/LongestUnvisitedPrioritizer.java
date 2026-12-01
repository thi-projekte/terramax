package de.thi.terramax.ai;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Typed;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Priorisierung (Standard, Grundlage von {@code GET /tours/plan}): Wer am längsten nicht besucht wurde, kommt zuerst;
 * nie besuchte Kunden ganz vorne. Bei Gleichstand entscheidet die Kunden-ID, damit das Ergebnis stabil ist. Das ist die
 * MVP-Regel aus dem tour-service (PR #53, {@code VisitPlanner}). Alternativen sind einfach die nächsten Kunden in
 * derselben Reihenfolge.
 * <p>
 * TODO(#64-meeting): durch die abgestimmte Priorisierung ersetzen (siehe {@link VisitPrioritizer})
 */
@ApplicationScoped
@Typed(LongestUnvisitedPrioritizer.class)
public class LongestUnvisitedPrioritizer implements VisitPrioritizer {

    static final String NEVER_VISITED = "Noch nie besucht";

    private static final Comparator<Candidate> ORDER = Comparator
            .comparing(Candidate::lastVisit, Comparator.nullsFirst(Comparator.<LocalDate> naturalOrder()))
            .thenComparingLong(Candidate::customerId);

    @Override
    public List<PrioritizedCustomer> prioritize(List<Candidate> candidates, PlanningConstraints constraints) {
        List<Candidate> sorted = candidates.stream().sorted(ORDER).limit(constraints.limit()).toList();
        List<PrioritizedCustomer> result = new ArrayList<>(sorted.size());
        for (int i = 0; i < sorted.size(); i++) {
            Candidate c = sorted.get(i);
            result.add(new PrioritizedCustomer(c.customerId(), i + 1, reason(c.lastVisit(), constraints.date()),
                    List.of(lastVisit(c.lastVisit(), constraints.date()))));
        }
        return result;
    }

    /** Begründung der Regel, z. B. „Noch nie besucht“ oder „Seit 83 Tagen nicht besucht“. */
    static String reason(LocalDate lastVisit, LocalDate tourDate) {
        if (lastVisit == null) {
            return NEVER_VISITED;
        }
        long days = ChronoUnit.DAYS.between(lastVisit, tourDate);
        if (days <= 0) {
            // kommt nur in den Plan, wenn es zu wenige andere Kunden gibt
            return "Kürzlich besucht";
        }
        return "Seit " + days + (days == 1 ? " Tag" : " Tagen") + " nicht besucht";
    }

    /** Grundlage der Regel, z. B. {@code "letzter Besuch: 2026-09-02 (83 Tage vor dem Tourtag)"}. */
    static String lastVisit(LocalDate lastVisit, LocalDate tourDate) {
        if (lastVisit == null) {
            return "letzter Besuch: nie";
        }
        return "letzter Besuch: " + lastVisit + " (" + ChronoUnit.DAYS.between(lastVisit, tourDate)
                + " Tage vor dem Tourtag)";
    }
}
