package de.thi.terramax.ai;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Typed;
import jakarta.inject.Inject;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Priorisierung per OpenAI. <b>Auf Eis:</b> vorbereitet und getestet, aber nicht im Einsatz; Standard bleibt
 * {@code terramax.prioritizer.mode=stub}. Einschalten nur über {@code terramax.prioritizer.mode=llm} mit
 * {@code OPENAI_API_KEY}.
 * <p>
 * Datensparsamkeit: An das LLM gehen nur Kunden-ID, Region, Segment und das Datum des letzten Besuchs, keine Namen,
 * Kontaktdaten oder Koordinaten. Die Antwort wird geprüft: unbekannte und doppelte IDs fallen weg, höchstens
 * {@code constraints.limit()} Kunden (Tour und Alternativen), höchstens {@value #MAX_BASED_ON} Angaben als Grundlage.
 * <p>
 * TODO(#64-meeting): Auf Eis. Prompt und Kriterien mit dem Team abstimmen, erst dann als Standard aktivieren
 */
@ApplicationScoped
@Typed(LlmVisitPrioritizer.class)
public class LlmVisitPrioritizer implements VisitPrioritizer {

    static final int MAX_BASED_ON = 3;
    static final int MAX_BASED_ON_LENGTH = 120;

    private final VisitPrioritizationAssistant assistant;

    @Inject
    public LlmVisitPrioritizer(VisitPrioritizationAssistant assistant) {
        this.assistant = assistant;
    }

    @Override
    public List<PrioritizedCustomer> prioritize(List<Candidate> candidates, PlanningConstraints constraints) {
        if (candidates.isEmpty()) {
            return List.of();
        }
        VisitPrioritization answer;
        try {
            answer = assistant.prioritize(describe(candidates), constraints.date(), constraints.maxCustomers(),
                    constraints.maxAlternatives());
        } catch (RuntimeException e) {
            throw translate(e);
        }
        if (answer == null || answer.customers() == null) {
            throw new PrioritizationException("Leere Antwort des LLM");
        }

        Map<Long, Candidate> known = candidates.stream()
                .collect(Collectors.toMap(Candidate::customerId, Function.identity(), (a, b) -> a));
        Set<Long> seen = new HashSet<>();
        List<PrioritizedCustomer> result = new ArrayList<>();
        for (VisitPrioritization.Entry entry : answer.customers()) {
            if (result.size() == constraints.limit()) {
                break;
            }
            if (entry != null && known.containsKey(entry.customerId()) && seen.add(entry.customerId())) {
                String reason = entry.reason() == null ? "" : entry.reason().strip();
                result.add(new PrioritizedCustomer(entry.customerId(), result.size() + 1, reason,
                        basedOn(entry.basedOn())));
            }
        }
        return result;
    }

    /** Eine Zeile pro Kunde: {@code id | region | segment | letzter Besuch}. */
    static String describe(List<Candidate> candidates) {
        return candidates.stream()
                .map(c -> c.customerId() + " | " + orUnknown(c.region()) + " | " + orUnknown(c.segment()) + " | "
                        + (c.lastVisit() == null ? "nie" : c.lastVisit().toString()))
                .collect(Collectors.joining("\n"));
    }

    /** Leere Angaben fallen weg, zu lange werden gekürzt, höchstens {@value #MAX_BASED_ON}. */
    static List<String> basedOn(List<String> raw) {
        if (raw == null) {
            return List.of();
        }
        return raw.stream().filter(Objects::nonNull).map(String::strip).filter(s -> !s.isEmpty())
                .map(s -> s.length() <= MAX_BASED_ON_LENGTH ? s : s.substring(0, MAX_BASED_ON_LENGTH - 1) + "…")
                .distinct().limit(MAX_BASED_ON).toList();
    }

    static PrioritizationException translate(RuntimeException e) {
        return new PrioritizationException(LlmErrors.message(e));
    }

    private static String orUnknown(String value) {
        // "|" trennt die Spalten einer Zeile
        return value == null || value.isBlank() ? "unbekannt" : LlmErrors.oneLine(value).replace('|', '/');
    }
}
