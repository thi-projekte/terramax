package de.thi.terramax.mapview;

import com.fasterxml.jackson.databind.JsonNode;
import org.eclipse.microprofile.openapi.annotations.enums.SchemaType;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * Neue Kartenansicht.
 */
@Schema(name = "CreateMapViewRequest", description = "Kartenansicht speichern")
public record CreateMapViewRequest(
        @Schema(required = true, maxLength = MapViewInput.NAME_MAX, example = "Abdeckung Gebiet Nord") String name,
        @Schema(maxLength = MapViewInput.DESCRIPTION_MAX, example = "Vertriebsgebiete, Kunden und Fahrzeit 60 Min.") String description,
        @Schema(enumeration = {
                "PRIVATE", "DEALER" }, description = "Standard PRIVATE", example = "DEALER") String visibility,
        @Schema(description = "Vom Händler empfohlen; nur Dealer Principal, nur mit visibility DEALER") Boolean recommended,
        @Schema(required = true, type = SchemaType.OBJECT, description = "JSON-Objekt des Frontends, höchstens 32 KB") JsonNode config){
}
