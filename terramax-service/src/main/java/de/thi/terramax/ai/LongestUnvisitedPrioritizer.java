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

    static final String NEVER_VISITED = "Platzhalter: noch nie besucht";
    static final String LONGEST_UNVISITED = "Platzhalter: am längsten nicht besucht";

    private static final Comparator<Candidate> ORDER = Comparator
            .comparing(Candidate::lastVisit, Comparator.nullsFirst(Comparator.<LocalDate> naturalOrder()))
            .thenComparingLong(Candidate::customerId);

    @Override
    public List<PrioritizedCustomer> prioritize(List<Candidate> candidates, PlanningConstraints constraints) {
        List<Candidate> sorted = candidates.stream().sorted(ORDER).limit(constraints.limit()).toList();
        List<PrioritizedCustomer> result = new ArrayList<>(sorted.size());
        for (int i = 0; i < sorted.size(); i++) {
            Candidate c = sorted.get(i);
            result.add(new PrioritizedCustomer(c.customerId(), i + 1,
                    c.lastVisit() == null ? NEVER_VISITED : LONGEST_UNVISITED,
                    List.of(lastVisit(c.lastVisit(), constraints.date()))));
        }
        return result;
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
