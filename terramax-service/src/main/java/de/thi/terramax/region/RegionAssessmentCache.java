package de.thi.terramax.region;

import de.thi.terramax.ai.RegionAssessor.Assessment;
import de.thi.terramax.ai.RegionAssessor.Fact;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.eclipse.microprofile.config.inject.ConfigProperty;

/**
 * Merkt sich Einschätzungen je Region und Datenstand im Speicher (#186: „wird je Region gecacht“). Schlüssel ist ein
 * Hash über alle Fakten: Ändern sich Daten der Zelle, Kunden oder Leads im Umkreis, entsteht ein neuer Eintrag. Ältere
 * Einträge fallen nach {@code terramax.region-assessment.cache-ttl} weg, bei mehr als {@code cache-size} Einträgen
 * zuerst die am längsten nicht genutzten.
 * <p>
 * Gespeichert werden nur gelungene Einschätzungen, damit ein kurzer Ausfall des LLM nicht hängen bleibt.
 */
@ApplicationScoped
public class RegionAssessmentCache {

    record Cached(Assessment assessment, Instant createdAt) {
    }

    private final Clock clock;
    private final Duration ttl;
    private final Map<String, Cached> entries;

    @Inject
    public RegionAssessmentCache(Clock clock,
            @ConfigProperty(name = "terramax.region-assessment.cache-ttl", defaultValue = "PT24H") Duration ttl,
            @ConfigProperty(name = "terramax.region-assessment.cache-size", defaultValue = "500") int size) {
        this.clock = clock;
        this.ttl = ttl;
        this.entries = new LinkedHashMap<>(16, 0.75f, true) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<String, Cached> eldest) {
                return size() > size;
            }
        };
    }

    synchronized Optional<Cached> get(List<Fact> facts) {
        String key = key(facts);
        Cached entry = entries.get(key);
        if (entry == null) {
            return Optional.empty();
        }
        if (entry.createdAt().plus(ttl).isBefore(clock.instant())) {
            entries.remove(key);
            return Optional.empty();
        }
        return Optional.of(entry);
    }

    synchronized Cached put(List<Fact> facts, Assessment assessment) {
        Cached entry = new Cached(assessment, clock.instant());
        entries.put(key(facts), entry);
        return entry;
    }

    synchronized void clear() {
        entries.clear();
    }

    static String key(List<Fact> facts) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            for (Fact fact : facts) {
                digest.update(fact.label().getBytes(StandardCharsets.UTF_8));
                digest.update((byte) 0);
                digest.update(fact.value().getBytes(StandardCharsets.UTF_8));
                digest.update((byte) 1);
            }
            return HexFormat.of().formatHex(digest.digest());
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
