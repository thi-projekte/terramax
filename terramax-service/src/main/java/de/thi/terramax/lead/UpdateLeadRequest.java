package de.thi.terramax.lead;

import static de.thi.terramax.lead.CreateLeadRequest.isBlank;
import static de.thi.terramax.lead.CreateLeadRequest.maxLength;

import de.thi.terramax.common.ApiErrors;
import java.time.LocalDate;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * Lead bearbeiten ({@code PUT /leads/{id}}): ersetzt alle Felder unten. Was fehlt oder leer ist, wird gelöscht; nur
 * {@code name} ist Pflicht. Der Status ändert sich hier nicht, dafür gibt es {@code PUT /leads/{id}/status}.
 */
@Schema(name = "UpdateLeadRequest", description = "Daten und Follow-up eines Leads ändern")
public record UpdateLeadRequest(@Schema(required = true, example = "Hof Maier GbR") String name,
        @Schema(example = "Hauptstraße 1") String street, @Schema(example = "4600") String postalCode,
        @Schema(example = "Wels") String city,
        @Schema(description = "Breite in WGS84, nur zusammen mit longitude", example = "48.16") Double latitude,
        @Schema(description = "Länge in WGS84, nur zusammen mit latitude", example = "14.03") Double longitude,
        @Schema(description = "Ansprechpartner der neuesten Erfassung; ohne Angabe bleibt er unverändert") Contact contact,
        @Schema(description = "Nächster Kontakt (JJJJ-MM-TT), leer = kein Follow-up", example = "2026-12-10") LocalDate followUpOn,
        @Schema(description = "Was beim Follow-up zu tun ist", example = "Angebot 8R 410 besprechen") String followUpNote) {

    static final int MAX_NOTE_LENGTH = 500;

    @Schema(name = "UpdateLeadContact", description = "Ansprechpartner")
    public record Contact(@Schema(required = true, example = "Josef Maier") String name,
            @Schema(example = "Betriebsleiter") String role, @Schema(example = "+43 664 1234567") String phone,
            @Schema(example = "maier@example.at") String email) {
    }

    /**
     * @throws jakarta.ws.rs.BadRequestException
     *             bei fehlendem Namen, zu langen Angaben oder ungültigen Koordinaten
     */
    void validate() {
        if (isBlank(name)) {
            throw ApiErrors.badRequest("Der Name fehlt.");
        }
        maxLength(name, 255, "Der Name");
        maxLength(street, 255, "Die Straße");
        maxLength(postalCode, 16, "Die Postleitzahl");
        maxLength(city, 255, "Der Ort");
        maxLength(followUpNote, MAX_NOTE_LENGTH, "Die Notiz zum Follow-up");
        if (contact != null) {
            if (isBlank(contact.name())) {
                throw ApiErrors.badRequest("Der Name des Ansprechpartners fehlt.");
            }
            maxLength(contact.name(), 255, "Der Name des Ansprechpartners");
            maxLength(contact.role(), 255, "Die Funktion");
            maxLength(contact.phone(), 64, "Die Telefonnummer");
            maxLength(contact.email(), 255, "Die E-Mail-Adresse");
        }
        if ((latitude == null) != (longitude == null)) {
            throw ApiErrors.badRequest("latitude und longitude nur gemeinsam angeben.");
        }
        if (latitude != null && (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180)) {
            throw ApiErrors.badRequest("Koordinaten außerhalb des gültigen Bereichs.");
        }
    }
}
