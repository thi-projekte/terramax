package de.thi.terramax.ai;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Instance;
import jakarta.enterprise.inject.Produces;
import java.util.function.Supplier;
import org.eclipse.microprofile.config.inject.ConfigProperty;

/**
 * Wählt den {@link RegionAssessor} über {@code terramax.region-assessment.mode}: {@code llm} (Standard) oder
 * {@code off}. Ein unbekannter Wert führt beim ersten Zugriff zu einer IllegalStateException.
 */
@ApplicationScoped
public class RegionAssessorProducer {

    static final String MODE_PROPERTY = "terramax.region-assessment.mode";

    @Produces
    @ApplicationScoped
    RegionAssessor assessor(@ConfigProperty(name = MODE_PROPERTY, defaultValue = "llm") String mode,
            Instance<NoRegionAssessor> off, Instance<LlmRegionAssessor> llm) {
        return select(mode, off::get, llm::get);
    }

    static RegionAssessor select(String mode, Supplier<? extends RegionAssessor> off,
            Supplier<? extends RegionAssessor> llm) {
        return switch (mode.strip()) {
            case "off" -> off.get();
            case "llm" -> llm.get();
            default -> throw new IllegalStateException(MODE_PROPERTY + " muss llm oder off sein, ist aber: " + mode);
        };
    }
}
