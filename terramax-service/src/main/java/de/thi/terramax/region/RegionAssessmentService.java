package de.thi.terramax.region;

import de.thi.terramax.ai.RegionAssessmentException;
import de.thi.terramax.ai.RegionAssessor;
import de.thi.terramax.ai.RegionAssessor.Assessment;
import de.thi.terramax.ai.RegionAssessor.Fact;
import de.thi.terramax.ai.RegionAssessor.Level;
import de.thi.terramax.common.ClockProducer;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

/**
 * Einschätzung einer Region: Fakten zusammenstellen, Cache fragen, sonst {@link RegionAssessor}. Die Konfidenz ist die
 * niedrigere Stufe aus der Angabe des Modells und der Datenlage ({@link RegionFactSheet#dataLevel}).
 */
@ApplicationScoped
public class RegionAssessmentService {

    static final String DATA_LIMITED = "Begrenzt durch die Datenlage: Modell-, Schätz- und Testdaten";

    private final RegionAssessor assessor;
    private final RegionAssessmentCache cache;

    @Inject
    public RegionAssessmentService(RegionAssessor assessor, RegionAssessmentCache cache) {
        this.assessor = assessor;
        this.cache = cache;
    }

    /**
     * @return leer, wenn die Einschätzung ausgeschaltet ist
     *
     * @throws RegionAssessmentException
     *             wenn keine verwertbare Einschätzung zustande kommt
     */
    public Optional<RegionAssessmentDto> assess(RegionFacts region, SalesContext sales) {
        List<Fact> facts = RegionFactSheet.of(region, sales);
        Optional<RegionAssessmentCache.Cached> hit = cache.get(facts);
        if (hit.isPresent()) {
            return Optional.of(toDto(region, facts, hit.get(), true));
        }
        return assessor.assess(facts).map(a -> toDto(region, facts, cache.put(facts, a), false));
    }

    private static RegionAssessmentDto toDto(RegionFacts region, List<Fact> facts, RegionAssessmentCache.Cached entry,
            boolean cached) {
        Assessment a = entry.assessment();
        Map<String, String> values = facts.stream()
                .collect(Collectors.toMap(Fact::label, Fact::value, (x, y) -> x));
        List<String> basedOn = a.basedOn().stream().map(label -> label + ": " + values.getOrDefault(label, ""))
                .toList();
        Level data = RegionFactSheet.dataLevel(region);
        Level level = a.confidence().min(data);
        String reason = level == a.confidence() && !a.confidenceReason().isBlank() ? a.confidenceReason()
                : DATA_LIMITED;
        return new RegionAssessmentDto(region.h3Index(), a.potentialLevel().value(), a.potential(), a.hypothesis(),
                a.action(), a.limitation(), basedOn, new RegionAssessmentDto.Confidence(level.value(), reason),
                entry.createdAt().atZone(ClockProducer.ZONE).toOffsetDateTime(), cached,
                a.products().stream().map(p -> new RegionAssessmentDto.Product(p.series(), p.occasion().value(),
                        p.reason(), p.check())).toList());
    }
}
