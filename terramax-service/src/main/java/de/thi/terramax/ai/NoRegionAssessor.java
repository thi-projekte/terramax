package de.thi.terramax.ai;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Typed;
import java.util.List;
import java.util.Optional;

/**
 * Einschätzung ausgeschaltet ({@code terramax.region-assessment.mode=off}): Es gibt keine KI-Einschätzung, das Frontend
 * zeigt die regelbasierten Texte.
 */
@ApplicationScoped
@Typed(NoRegionAssessor.class)
public class NoRegionAssessor implements RegionAssessor {

    @Override
    public Optional<Assessment> assess(List<Fact> facts) {
        return Optional.empty();
    }
}
