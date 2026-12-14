package de.thi.terramax.mapview;

import com.fasterxml.jackson.databind.node.ObjectNode;
import de.thi.terramax.common.ClockProducer;
import java.time.OffsetDateTime;
import org.eclipse.microprofile.openapi.annotations.enums.SchemaType;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * Gespeicherte Kartenansicht in der API. Die Keycloak-ID des Erstellers wird nicht ausgegeben, nur ob es die eigene
 * ist.
 */
@Schema(name = "MapView", description = "Gespeicherte Kartenansicht")
public record MapViewDto(
        @Schema(example = "7") long id,
        @Schema(example = "Abdeckung Gebiet Nord") String name,
        @Schema(example = "Vertriebsgebiete, Kunden und Fahrzeit 60 Min.") String description,
        @Schema(enumeration = {
                "PRIVATE", "DEALER" }, example = "DEALER") String visibility,
        @Schema(description = "Vom Händler empfohlen (Dealer Principal), steht in der Liste vorne") boolean recommended,
        @Schema(description = "true, wenn der angemeldete Nutzer die Ansicht angelegt hat und sie ändern darf") boolean own,
        @Schema(description = "Anzeigename des Erstellers beim Speichern", example = "Dana Dealer") String ownerName,
        @Schema(type = SchemaType.OBJECT, description = "Konfiguration des Frontends (Layer, Filter, Ausschnitt), mit Feld version") ObjectNode config,
        @Schema(description = "Zeitpunkt in Wiener Zeit") OffsetDateTime createdAt,
        @Schema(description = "Zeitpunkt in Wiener Zeit") OffsetDateTime updatedAt){

    static MapViewDto of(MapView view, String sub, ObjectNode config) {
        return new MapViewDto(view.id, view.name, view.description, view.visibility.name(), view.recommended,
                view.ownerSub.equals(sub), view.ownerName, config, vienna(view.createdAt), vienna(view.updatedAt));
    }

    /** Einheitlich in Wiener Zeit, egal ob frisch gespeichert oder aus der Datenbank (dort UTC). */
    private static OffsetDateTime vienna(OffsetDateTime time) {
        return time.atZoneSameInstant(ClockProducer.ZONE).toOffsetDateTime();
    }
}
