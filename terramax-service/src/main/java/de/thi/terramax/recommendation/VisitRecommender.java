package de.thi.terramax.recommendation;

import de.thi.terramax.ai.JudgementException;
import de.thi.terramax.ai.LongestUnvisitedPrioritizer;
import de.thi.terramax.ai.PrioritizationException;
import de.thi.terramax.ai.RecommendationJudge;
import de.thi.terramax.ai.RecommendationJudge.Item;
import de.thi.terramax.ai.RecommendationJudge.Judgement;
import de.thi.terramax.ai.VisitJudging;
import de.thi.terramax.ai.VisitPrioritizer;
import de.thi.terramax.ai.VisitPrioritizer.Candidate;
import de.thi.terramax.ai.VisitPrioritizer.PlanningConstraints;
import de.thi.terramax.ai.VisitPrioritizer.PrioritizedCustomer;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

/**
 * Empfehlungen für den Besuchsplan (#131) in drei Schritten:
 * <ol>
 * <li><b>Erstellen:</b> {@link VisitPrioritizer} liefert die Kunden für die Tour und zusätzlich
 * {@code terramax.recommendations.alternatives} Alternativen, je mit Begründung und Grundlage.</li>
 * <li><b>Bewerten:</b> {@link RecommendationJudge} gibt jeder Empfehlung unabhängig eine Note von 1 bis 10.</li>
 * <li><b>Filtern:</b> {@link RecommendationPolicy} macht daraus Konfidenzstufe und Platz: Plan, „Mehr anzeigen“ oder
 * ausgeblendet. Schwach bewertete Kunden im Plan werden durch stärker bewertete Alternativen ersetzt.</li>
 * </ol>
 * Damit eine Tour möglich bleibt, kommen notfalls die besten Alternativen in den Plan, bis er {@value #MIN_PLAN} Kunden
 * hat; ausgeblendete nie. Der Plan wird gespeichert ({@link VisitRecommendation}), damit das Frontend Begründung und
 * Konfidenz später zur Tour abrufen kann.
 * <p>
 * Ausfallsicher: Scheitert die Erstellung per LLM, gilt die Regel „am längsten nicht besucht“. Scheitert die Bewertung,
 * bleibt alles unbewertet (Konfidenz „unbekannt“) und es wird nichts aussortiert. Die Tour startet also immer. Geloggt
 * wird nur die Fehlermeldung, nie Kundendaten.
 */
@ApplicationScoped
public class VisitRecommender {

    static final String ALTERNATIVES = "terramax.recommendations.alternatives";

    /** Weniger Kunden ergeben keine Tour (wie {@code MINDESTANZAHL_KUNDEN} in der process-engine). */
    static final int MIN_PLAN = 2;

    private static final Logger LOG = Logger.getLogger(VisitRecommender.class);

    /** Beste Note zuerst, unbewertete zuletzt, bei Gleichstand der Rang laut Erstellung. */
    private static final Comparator<Entry> BEST_FIRST = Comparator
            .comparing((Entry e) -> e.judgement() == null ? 0 : e.judgement().score(), Comparator.reverseOrder())
            .thenComparingInt(e -> e.customer().rank());

    private final VisitPrioritizer prioritizer;
    private final LongestUnvisitedPrioritizer fallback;
    private final RecommendationJudge judge;
    private final RecommendationPolicy policy;
    private final int alternatives;

    @Inject
    public VisitRecommender(VisitPrioritizer prioritizer, LongestUnvisitedPrioritizer fallback,
            RecommendationJudge judge, RecommendationPolicy policy,
            @ConfigProperty(name = ALTERNATIVES, defaultValue = "3") int alternatives) {
        if (alternatives < 0) {
            throw new IllegalStateException(ALTERNATIVES + " darf nicht negativ sein, ist aber " + alternatives);
        }
        this.prioritizer = prioritizer;
        this.fallback = fallback;
        this.judge = judge;
        this.policy = policy;
        this.alternatives = alternatives;
    }

    /**
     * Ergebnis für die Tourplanung.
     *
     * @param plan
     *            Kunden für die Tour, wichtigster zuerst, Rang neu ab 1
     */
    public record VisitRecommendations(UUID planId, List<PrioritizedCustomer> plan) {
    }

    /**
     * Eine Empfehlung mit Bewertung.
     *
     * @param judgement
     *            {@code null} ohne Bewertung
     */
    record Entry(PrioritizedCustomer customer, Judgement judgement, ConfidenceLevel level) {

        Integer score() {
            return judgement == null ? null : judgement.score();
        }
    }

    /** Aufteilung der Empfehlungen; jede steht in genau einer Liste. */
    record Selection(List<Entry> plan, List<Entry> alternatives, List<Entry> hidden) {
    }

    public VisitRecommendations recommend(String dealerId, List<Candidate> candidates,
            PlanningConstraints constraints) {
        PlanningConstraints withAlternatives = constraints.withAlternatives(alternatives);
        List<PrioritizedCustomer> ranked = create(candidates, withAlternatives);
        Map<Long, Judgement> judgements = judgeAll(candidates, ranked, constraints.date());
        Selection selection = select(ranked, judgements, policy, constraints.maxCustomers());

        UUID planId = UUID.randomUUID();
        save(planId, dealerId, constraints.date(), selection);
        List<PrioritizedCustomer> plan = new ArrayList<>(selection.plan().size());
        for (int i = 0; i < selection.plan().size(); i++) {
            plan.add(selection.plan().get(i).customer().withRank(i + 1));
        }
        return new VisitRecommendations(planId, List.copyOf(plan));
    }

    private List<PrioritizedCustomer> create(List<Candidate> candidates, PlanningConstraints constraints) {
        try {
            return prioritizer.prioritize(candidates, constraints);
        } catch (PrioritizationException e) {
            LOG.warnf("Priorisierung fehlgeschlagen, es gilt \"am längsten nicht besucht\": %s", e.getMessage());
            return fallback.prioritize(candidates, constraints);
        }
    }

    private Map<Long, Judgement> judgeAll(List<Candidate> candidates, List<PrioritizedCustomer> ranked,
            LocalDate tourDate) {
        Map<Long, Candidate> byId = candidates.stream()
                .collect(Collectors.toMap(Candidate::customerId, Function.identity(), (a, b) -> a));
        List<Item> items = ranked.stream()
                .map(p -> VisitJudging.item(byId.get(p.customerId()), p, tourDate)).toList();
        try {
            return judge.judge(VisitJudging.RUBRIC, items).stream()
                    .collect(Collectors.toMap(j -> Long.parseLong(j.id()), Function.identity(), (a, b) -> a));
        } catch (JudgementException e) {
            LOG.warnf("Bewertung der Empfehlungen fehlgeschlagen, Konfidenz bleibt unbekannt: %s", e.getMessage());
            return Map.of();
        }
    }

    /**
     * Teilt die Empfehlungen auf: In den Plan kommen in der Reihenfolge der Erstellung bis zu {@code maxCustomers}
     * Kunden mit Platz {@link Placement#PLAN}. Weitere Kunden mit diesem Platz und alle mit
     * {@link Placement#ALTERNATIVE} werden Alternativen (beste Note zuerst), {@link Placement#HIDDEN} wird
     * ausgeblendet. Hat der Plan danach weniger als {@value #MIN_PLAN} Kunden, rücken die besten Alternativen nach.
     */
    static Selection select(List<PrioritizedCustomer> ranked, Map<Long, Judgement> judgements,
            RecommendationPolicy policy, int maxCustomers) {
        List<Entry> plan = new ArrayList<>();
        List<Entry> others = new ArrayList<>();
        List<Entry> hidden = new ArrayList<>();
        for (PrioritizedCustomer customer : ranked) {
            Judgement judgement = judgements.get(customer.customerId());
            Integer score = judgement == null ? null : judgement.score();
            Entry entry = new Entry(customer, judgement, policy.level(score));
            switch (policy.placement(score)) {
                case PLAN -> (plan.size() < maxCustomers ? plan : others).add(entry);
                case ALTERNATIVE -> others.add(entry);
                case HIDDEN -> hidden.add(entry);
            }
        }
        others.sort(BEST_FIRST);
        int minimum = Math.min(MIN_PLAN, maxCustomers);
        while (plan.size() < minimum && !others.isEmpty()) {
            plan.add(others.remove(0));
        }
        plan.sort(Comparator.comparingInt(e -> e.customer().rank()));
        return new Selection(List.copyOf(plan), List.copyOf(others), List.copyOf(hidden));
    }

    private static void save(UUID planId, String dealerId, LocalDate tourDate, Selection selection) {
        QuarkusTransaction.requiringNew().run(() -> {
            selection.plan().forEach(e -> toEntity(planId, dealerId, tourDate, e, Placement.PLAN).persist());
            selection.alternatives()
                    .forEach(e -> toEntity(planId, dealerId, tourDate, e, Placement.ALTERNATIVE).persist());
            selection.hidden().forEach(e -> toEntity(planId, dealerId, tourDate, e, Placement.HIDDEN).persist());
        });
    }

    private static VisitRecommendation toEntity(UUID planId, String dealerId, LocalDate tourDate, Entry entry,
            Placement placement) {
        VisitRecommendation r = new VisitRecommendation();
        r.planId = planId;
        r.dealerId = dealerId;
        r.tourDate = tourDate;
        r.customerId = entry.customer().customerId();
        r.rank = entry.customer().rank();
        r.reason = entry.customer().reason();
        r.basedOn = VisitRecommendation.joinBasedOn(entry.customer().basedOn());
        r.score = entry.score();
        r.judgeReason = entry.judgement() == null ? null : entry.judgement().reason();
        r.confidence = entry.level();
        r.placement = placement;
        return r;
    }
}
