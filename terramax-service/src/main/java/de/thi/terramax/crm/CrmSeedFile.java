package de.thi.terramax.crm;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import de.thi.terramax.crm.SyntheticCrmGenerator.Activity;
import de.thi.terramax.crm.SyntheticCrmGenerator.Profile;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Liest CRM-Profile aus einer JSON-Datei, die mit NVIDIA NeMo Data Designer erzeugt wurde
 * ({@code tools/crm-synth/generate_crm.py}). Aufbau: {@code customers} mit {@code customerId} (externe Kunden-ID),
 * {@code funnelStage}, {@code purchaseInterest} und {@code activities} ({@code type}, {@code daysAgo},
 * {@code summary}).
 */
public final class CrmSeedFile {

    private CrmSeedFile() {
    }

    /**
     * Profile je externer Kunden-ID, Einträge der Historie älteste zuerst.
     *
     * @throws IllegalStateException
     *             wenn die Ressource fehlt oder ein Eintrag ungültig ist
     */
    public static Map<String, Profile> read(ObjectMapper objectMapper, String resource) {
        try (InputStream in = Thread.currentThread().getContextClassLoader().getResourceAsStream(resource)) {
            if (in == null) {
                throw new IllegalStateException("Ressource nicht gefunden: " + resource);
            }
            JsonNode customers = objectMapper.readTree(in).path("customers");
            if (!customers.isArray()) {
                throw new IllegalStateException(resource + " enthält kein customers-Array");
            }
            Map<String, Profile> profiles = new LinkedHashMap<>();
            for (JsonNode c : customers) {
                profiles.put(text(c, "customerId", resource), profile(c, resource));
            }
            return profiles;
        } catch (JacksonException e) {
            throw new IllegalStateException(resource + " ist kein gültiges JSON", e);
        } catch (IOException e) {
            throw new UncheckedIOException("Konnte " + resource + " nicht lesen", e);
        }
    }

    private static Profile profile(JsonNode c, String resource) {
        List<Activity> activities = new ArrayList<>();
        for (JsonNode a : c.path("activities")) {
            int daysAgo = a.path("daysAgo").asInt(-1);
            if (daysAgo < 0) {
                throw new IllegalStateException(resource + ": daysAgo fehlt bei " + c.path("customerId").asString());
            }
            activities.add(new Activity(CrmActivityType.valueOf(text(a, "type", resource)), daysAgo,
                    text(a, "summary", resource)));
        }
        activities.sort((x, y) -> Integer.compare(y.daysAgo(), x.daysAgo()));
        return new Profile(FunnelStage.valueOf(text(c, "funnelStage", resource)),
                PurchaseInterest.valueOf(text(c, "purchaseInterest", resource)), List.copyOf(activities));
    }

    private static String text(JsonNode node, String field, String resource) {
        String value = node.path(field).asString("");
        if (value.isBlank()) {
            throw new IllegalStateException(resource + ": Feld " + field + " fehlt");
        }
        return value;
    }
}
