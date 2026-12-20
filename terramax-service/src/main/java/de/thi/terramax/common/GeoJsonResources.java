package de.thi.terramax.common;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;

/**
 * Liest die {@code features} einer GeoJSON-FeatureCollection aus einer Classpath-Ressource (für die Importe beim
 * Start).
 */
public final class GeoJsonResources {

    private GeoJsonResources() {
    }

    /**
     * @throws IllegalStateException
     *             wenn die Ressource fehlt, kein gültiges JSON ist oder kein {@code features}-Array enthält
     * @throws UncheckedIOException
     *             wenn die Ressource nicht gelesen werden kann
     */
    public static JsonNode readFeatures(ObjectMapper objectMapper, String resource) {
        try (InputStream in = Thread.currentThread().getContextClassLoader().getResourceAsStream(resource)) {
            if (in == null) {
                throw new IllegalStateException("Ressource nicht gefunden: " + resource);
            }
            JsonNode features = objectMapper.readTree(in).path("features");
            if (!features.isArray()) {
                throw new IllegalStateException(resource + " enthält kein features-Array");
            }
            return features;
        } catch (JacksonException e) {
            throw new IllegalStateException(resource + " ist kein gültiges JSON", e);
        } catch (IOException e) {
            throw new UncheckedIOException("Konnte " + resource + " nicht lesen", e);
        }
    }
}
