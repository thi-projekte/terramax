package de.thi.terramax.alert;

import de.thi.terramax.ai.JudgementException;
import de.thi.terramax.ai.RecommendationJudge;
import de.thi.terramax.ai.RecommendationJudge.Judgement;
import de.thi.terramax.alert.WeeklyAlertRules.Candidate;
import de.thi.terramax.alert.WeeklyAlertsDto.AlertDto;
import de.thi.terramax.customer.Customer;
import de.thi.terramax.dealer.Dealer;
import de.thi.terramax.recommendation.BasedOn;
import de.thi.terramax.recommendation.ConfidenceLevel;
import de.thi.terramax.recommendation.Placement;
import de.thi.terramax.recommendation.RecommendationPolicy;
import de.thi.terramax.recommendation.TourRecommendationsDto.RecommendationConfidence;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jboss.logging.Logger;

/**
 * Wochen-Hinweise für die Glocke mit Konfidenz (#131), nach demselben Muster wie der Besuchsplan:
 * <ol>
 * <li><b>Erstellen:</b> {@link WeeklyAlertRules} sammelt die Anlässe, je mit Begründung und Grundlage.</li>
 * <li><b>Bewerten:</b> {@link RecommendationJudge} gibt jedem Hinweis unabhängig eine Note von 1 bis 10
 * ({@link AlertJudging}).</li>
 * <li><b>Filtern:</b> {@link RecommendationPolicy}: sichtbar (höchstens {@value #MAX_SHOWN}, wie in #24), unter „Mehr
 * anzeigen“ oder ausgeblendet.</li>
 * </ol>
 * Je Händler und Zustelltag wird die Liste einmal erzeugt und gespeichert ({@link WeeklyAlert}); weitere Abrufe lesen
 * sie nur. Neue Daten erscheinen deshalb mit der nächsten Zustellung, und nicht jedes Öffnen der App fragt das LLM.
 * Scheitert die Bewertung, bleibt alles unbewertet (Konfidenz „unbekannt“) und sichtbar. Geloggt wird nur die
 * Fehlermeldung, nie Kundendaten.
 */
@ApplicationScoped
public class WeeklyAlertService {

    /** So viele Hinweise zeigt die Glocke höchstens direkt an (#24: „max. ~5“). */
    static final int MAX_SHOWN = 5;

    private static final Logger LOG = Logger.getLogger(WeeklyAlertService.class);

    /** Beste Note zuerst, unbewertete zuletzt, bei Gleichstand der Rang laut Regeln. */
    private static final Comparator<Entry> BEST_FIRST = Comparator
            .comparing((Entry e) -> e.judgement() == null ? 0 : e.judgement().score(), Comparator.reverseOrder())
            .thenComparingInt(Entry::rank);

    private final WeeklyAlertData data;
    private final RecommendationJudge judge;
    private final RecommendationPolicy policy;

    @Inject
    public WeeklyAlertService(WeeklyAlertData data, RecommendationJudge judge, RecommendationPolicy policy) {
        this.data = data;
        this.judge = judge;
        this.policy = policy;
    }

    /** Ein Hinweis mit Rang (ab 1) und Bewertung; {@code judgement} ist {@code null} ohne Bewertung. */
    record Entry(int rank, Candidate candidate, Judgement judgement, ConfidenceLevel level) {
    }

    /** Aufteilung der Hinweise; jeder steht in genau einer Liste. */
    record Selection(List<Entry> shown, List<Entry> more, List<Entry> hidden) {
    }

    /** Hinweise der Woche, die mit {@code deliveredOn} beginnt; erzeugt sie beim ersten Abruf. */
    public List<WeeklyAlert> alerts(String dealerId, LocalDate deliveredOn) {
        Optional<UUID> stored = WeeklyAlert.latestBatch(dealerId, deliveredOn);
        if (stored.isPresent()) {
            return WeeklyAlert.listByBatch(stored.get());
        }
        List<Candidate> candidates = WeeklyAlertRules.collect(deliveredOn, data.load(dealerId, deliveredOn));
        if (candidates.isEmpty()) {
            return List.of();
        }
        Selection selection = select(candidates, judgeAll(candidates), policy, MAX_SHOWN);
        UUID batchId = UUID.randomUUID();
        save(batchId, dealerId, deliveredOn, selection);
        return WeeklyAlert.listByBatch(batchId);
    }

    /** Hinweise der Woche fertig für Glocke und Kafka: mit Kunden, Platz und Konfidenz (#191: auch für den Zeitplan) */
    public WeeklyAlertsDto weekly(String dealerId, LocalDate deliveredOn) {
        List<WeeklyAlert> alerts = alerts(dealerId, deliveredOn);

        Set<Long> ids = alerts.stream().map(a -> a.customerId).collect(Collectors.toSet());
        Map<Long, Customer> customers = ids.isEmpty() ? Map.of()
                : Customer.<Customer> list("id in ?1", ids).stream()
                        .collect(Collectors.toMap(c -> c.id, Function.identity()));
        Dealer dealer = Dealer.findById(dealerId);
        return new WeeklyAlertsDto(dealerId, dealer == null ? null : dealer.name, deliveredOn,
                alerts.stream().anyMatch(a -> a.score != null), list(alerts, Placement.PLAN, customers),
                list(alerts, Placement.ALTERNATIVE, customers),
                (int) alerts.stream().filter(a -> a.placement == Placement.HIDDEN).count());
    }

    private Map<Long, Judgement> judgeAll(List<Candidate> candidates) {
        try {
            return judge.judge(AlertJudging.RUBRIC, candidates.stream().map(AlertJudging::item).toList()).stream()
                    .collect(Collectors.toMap(j -> Long.parseLong(j.id()), Function.identity(), (a, b) -> a));
        } catch (JudgementException e) {
            LOG.warnf("Bewertung der Wochen-Hinweise fehlgeschlagen, Konfidenz bleibt unbekannt: %s", e.getMessage());
            return Map.of();
        }
    }

    /**
     * Sichtbar werden in der Reihenfolge der Regeln bis zu {@code maxShown} Hinweise mit Platz {@link Placement#PLAN}
     * (hoch oder unbewertet). Weitere davon und alle mit {@link Placement#ALTERNATIVE} kommen unter „Mehr anzeigen“
     * (beste Note zuerst), {@link Placement#HIDDEN} wird ausgeblendet.
     */
    static Selection select(List<Candidate> ranked, Map<Long, Judgement> judgements, RecommendationPolicy policy,
            int maxShown) {
        List<Entry> shown = new ArrayList<>();
        List<Entry> more = new ArrayList<>();
        List<Entry> hidden = new ArrayList<>();
        for (int i = 0; i < ranked.size(); i++) {
            Candidate candidate = ranked.get(i);
            Judgement judgement = judgements.get(candidate.customer().id());
            Integer score = judgement == null ? null : judgement.score();
            Entry entry = new Entry(i + 1, candidate, judgement, policy.level(score));
            switch (policy.placement(score)) {
                case PLAN -> (shown.size() < maxShown ? shown : more).add(entry);
                case ALTERNATIVE -> more.add(entry);
                case HIDDEN -> hidden.add(entry);
            }
        }
        more.sort(BEST_FIRST);
        return new Selection(List.copyOf(shown), List.copyOf(more), List.copyOf(hidden));
    }

    private static void save(UUID batchId, String dealerId, LocalDate deliveredOn, Selection selection) {
        QuarkusTransaction.requiringNew().run(() -> {
            selection.shown().forEach(e -> toEntity(batchId, dealerId, deliveredOn, e, Placement.PLAN).persist());
            selection.more().forEach(e -> toEntity(batchId, dealerId, deliveredOn, e, Placement.ALTERNATIVE).persist());
            selection.hidden().forEach(e -> toEntity(batchId, dealerId, deliveredOn, e, Placement.HIDDEN).persist());
        });
    }

    private static WeeklyAlert toEntity(UUID batchId, String dealerId, LocalDate deliveredOn, Entry entry,
            Placement placement) {
        WeeklyAlert a = new WeeklyAlert();
        a.batchId = batchId;
        a.dealerId = dealerId;
        a.deliveredOn = deliveredOn;
        a.customerId = entry.candidate().customer().id();
        a.kind = entry.candidate().kind();
        a.rank = entry.rank();
        a.reason = entry.candidate().reason();
        a.basedOn = BasedOn.join(entry.candidate().basedOn());
        a.score = entry.judgement() == null ? null : entry.judgement().score();
        a.judgeReason = entry.judgement() == null ? null : entry.judgement().reason();
        a.confidence = entry.level();
        a.placement = placement;
        return a;
    }

    /** Hinweise eines Platzes: sichtbare nach Rang, „Mehr anzeigen“ beste Note zuerst (wie gespeichert sortiert). */
    private static List<AlertDto> list(List<WeeklyAlert> alerts, Placement placement, Map<Long, Customer> customers) {
        Stream<WeeklyAlert> stream = alerts.stream().filter(a -> a.placement == placement);
        if (placement == Placement.ALTERNATIVE) {
            stream = stream.sorted(Comparator
                    .comparing((WeeklyAlert a) -> a.score == null ? 0 : a.score, Comparator.reverseOrder())
                    .thenComparingInt(a -> a.rank));
        }
        return stream.map(a -> toDto(a, customers.get(a.customerId))).toList();
    }

    private static AlertDto toDto(WeeklyAlert a, Customer customer) {
        return new AlertDto(a.kind.value() + "-" + a.customerId, a.kind.value(), a.kind.label(), a.customerId,
                customer == null ? null : customer.name, customer == null ? null : customer.region,
                customer != null && customer.status.isOpenLead(), a.reason, a.basedOnList(),
                a.kind.source(), new RecommendationConfidence(a.confidence.value(), a.score, a.judgeReason),
                customer == null ? null : customer.latitude, customer == null ? null : customer.longitude,
                customer == null ? null : customer.crmUrl);
    }
}
