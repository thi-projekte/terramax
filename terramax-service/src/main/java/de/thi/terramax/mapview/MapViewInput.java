package de.thi.terramax.mapview;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import de.thi.terramax.common.ApiErrors;
import java.nio.charset.StandardCharsets;

/**
 * Prüfung der Eingaben; Fehler als 400 mit {@link de.thi.terramax.common.ErrorResponse}.
 */
final class MapViewInput {

    static final int NAME_MAX = 120;
    static final int DESCRIPTION_MAX = 500;
    /** Obergrenze für config in Bytes (UTF-8); Layer-Keys, Filter und Ausschnitt brauchen nur wenige hundert. */
    static final int CONFIG_MAX_BYTES = 32 * 1024;

    private MapViewInput() {
    }

    static String name(String value) {
        String name = value == null ? "" : value.strip();
        if (name.isEmpty()) {
            throw ApiErrors.badRequest("name darf nicht leer sein");
        }
        if (name.length() > NAME_MAX) {
            throw ApiErrors.badRequest("name darf höchstens " + NAME_MAX + " Zeichen haben");
        }
        return name;
    }

    /** Leer oder nur Leerzeichen ergibt null. */
    static String description(String value) {
        String description = value == null ? "" : value.strip();
        if (description.length() > DESCRIPTION_MAX) {
            throw ApiErrors.badRequest("description darf höchstens " + DESCRIPTION_MAX + " Zeichen haben");
        }
        return description.isEmpty() ? null : description;
    }

    /** config als kompakter JSON-Text; muss ein Objekt sein. */
    static String config(ObjectMapper mapper, JsonNode value) {
        if (value == null || !value.isObject()) {
            throw ApiErrors.badRequest("config muss ein JSON-Objekt sein");
        }
        String json;
        try {
            json = mapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw ApiErrors.badRequest("config ist kein gültiges JSON");
        }
        if (json.getBytes(StandardCharsets.UTF_8).length > CONFIG_MAX_BYTES) {
            throw ApiErrors.badRequest("config darf höchstens 32 KB groß sein");
        }
        return json;
    }
}
