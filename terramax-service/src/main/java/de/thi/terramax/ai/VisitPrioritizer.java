package de.thi.terramax.ai;

import java.time.LocalDate;
import java.util.List;

/**
 * Wählt aus den Kunden eines Händlers die aus, die als Nächstes besucht werden sollten, mit Begründung und Grundlage
 * pro Kunde. Nach den Kunden für die Tour folgen auf Wunsch Alternativen
 * ({@link PlanningConstraints#maxAlternatives()}), damit schwach bewertete Empfehlungen ersetzt werden können (#131).
 * <p>
 * Implementierungen: {@link LongestUnvisitedPrioritizer} (Platzhalter, Standard) und {@link LlmVisitPrioritizer}
 * (OpenAI). Auswahl über {@code terramax.prioritizer.mode=stub|llm}, siehe {@link VisitPrioritizerProducer}.
 * <p>
 * TODO(#64-meeting): Kriterien der Priorisierung (Umsatz, offene Angebote, Follow-ups, Saison) mit dem Team festlegen
 */
public interface VisitPrioritizer {

    /**
     * @return höchstens {@code constraints.limit()} Kunden, wichtigster zuerst (Rang ab 1). Die ersten
     *         {@code maxCustomers} sind für die Tour gedacht, danach folgen die Alternativen.
     *
     * @throws PrioritizationException
     *             wenn die Priorisierung nicht möglich ist (z. B. LLM nicht erreichbar)
     */
    List<PrioritizedCustomer> prioritize(List<Candidate> candidates, PlanningConstraints constraints);

    /**
     * Ein Kunde, wie ihn die Priorisierung sieht. Bewusst ohne Name und Kontaktdaten: Diese Daten gehen beim LLM an
     * einen externen Anbieter.
     */
    record Candidate(long customerId, String region, String segment, LocalDate lastVisit) {
    }

    /**
     * Rahmen der Planung: Datum der Tour, wie viele Kunden höchstens und wie viele Alternativen zusätzlich.
     */
    record PlanningConstraints(LocalDate date, int maxCustomers, int maxAlternatives) {

        public PlanningConstraints {
            if (date == null) {
                throw new IllegalArgumentException("Datum fehlt");
            }
            if (maxCustomers < 1) {
                throw new IllegalArgumentException("maxCustomers muss mindestens 1 sein");
            }
            if (maxAlternatives < 0) {
                throw new IllegalArgumentException("maxAlternatives darf nicht negativ sein");
            }
        }

        /** Ohne Alternativen. */
        public PlanningConstraints(LocalDate date, int maxCustomers) {
            this(date, maxCustomers, 0);
        }

        /** Gleicher Rahmen mit anderer Zahl an Alternativen. */
        public PlanningConstraints withAlternatives(int alternatives) {
            return new PlanningConstraints(date, maxCustomers, alternatives);
        }

        /** Wie viele Kunden die Priorisierung höchstens liefert: Tour und Alternativen zusammen. */
        public int limit() {
            return maxCustomers + maxAlternatives;
        }
    }

    /**
     * Ergebnis pro Kunde.
     *
     * @param basedOn
     *            Angaben, auf die sich die Begründung stützt, z. B. {@code "letzter Besuch: nie"}; nie {@code null}
     */
    record PrioritizedCustomer(long customerId, int rank, String reason, List<String> basedOn) {

        public PrioritizedCustomer {
            basedOn = basedOn == null ? List.of() : List.copyOf(basedOn);
        }

        /** Ohne Grundlage. */
        public PrioritizedCustomer(long customerId, int rank, String reason) {
            this(customerId, rank, reason, List.of());
        }

        /** Gleicher Kunde mit neuem Rang, z. B. nachdem schwach bewertete Kunden aussortiert wurden. */
        public PrioritizedCustomer withRank(int newRank) {
            return new PrioritizedCustomer(customerId, newRank, reason, basedOn);
        }
    }
}
