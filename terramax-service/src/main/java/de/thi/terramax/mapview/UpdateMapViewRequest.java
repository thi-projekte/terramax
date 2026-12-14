package de.thi.terramax.mapview;

import com.fasterxml.jackson.databind.JsonNode;
import org.eclipse.microprofile.openapi.annotations.enums.SchemaType;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * Änderung einer eigenen Kartenansicht. Felder ohne Angabe (null) bleiben, wie sie sind; so reicht zum Umbenennen der
 * Name. Eine leere Beschreibung löscht sie.
 */
@Schema(name = "UpdateMapViewRequest", description = "Kartenansicht ändern; nicht angegebene Felder bleiben")
public record UpdateMapViewRequest(
        @Schema(maxLength = MapViewInput.NAME_MAX, example = "Abdeckung Gebiet Nord (Herbst)") String name,
        @Schema(maxLength = MapViewInput.DESCRIPTION_MAX, description = "Leer löscht die Beschreibung") String description,
        @Schema(enumeration = {
                "PRIVATE", "DEALER" }, description = "PRIVATE setzt recommended zurück") String visibility,
        @Schema(description = "Vom Händler empfohlen; nur Dealer Principal, nur mit visibility DEALER") Boolean recommended,
        @Schema(type = SchemaType.OBJECT, description = "JSON-Objekt des Frontends, höchstens 32 KB") JsonNode config){
}
