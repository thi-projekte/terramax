package de.thi.terramax.lead;

import de.thi.terramax.customer.Customer;
import de.thi.terramax.customer.CustomerSource;
import de.thi.terramax.customer.CustomerStatus;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * Ein erfasster Lead: der Kunde, dazu der Ansprechpartner und der Kommentar der (neuesten) Erfassung.
 */
@Schema(name = "Lead", description = "Erfasster Lead mit Ansprechpartner, Kommentar und Follow-up")
public record LeadDto(@Schema(description = "ID des Kunden", example = "7") Long customerId,
        @Schema(description = "true, wenn bei der Erfassung ein neuer Kunde entstanden ist") boolean newCustomer,
        @Schema(description = "LEAD, QUALIFIED oder LOST; CUSTOMER nach der Umwandlung zum Kunden", example = "LEAD") CustomerStatus status,
        @Schema(example = "Hof Maier GbR") String name, @Schema(example = "MESSE") CustomerSource source,
        String street, String postalCode, String city, Double latitude, Double longitude,
        @Schema(description = "Nächster Kontakt, null ohne Follow-up", example = "2026-12-10") LocalDate followUpOn,
        @Schema(example = "Angebot 8R 410 besprechen") String followUpNote,
        @Schema(description = "Nur bei LOST", example = "Kauft beim Mitbewerber") String lostReason,
        @Schema(description = "Letzter Statuswechsel, null, solange der Status nie geändert wurde") OffsetDateTime statusChangedAt,
        ContactDto contact, NoteDto note) {

    @Schema(name = "LeadContactDto", description = "Ansprechpartner")
    public record ContactDto(Long id, String name, String role, String phone, String email) {

        static ContactDto from(CustomerContact c) {
            return c == null ? null : new ContactDto(c.id, c.name, c.role, c.phone, c.email);
        }
    }

    @Schema(name = "LeadNoteDto", description = "Kommentar zur Erfassung")
    public record NoteDto(Long id, String comment, String transcript, String eventName, CustomerSource source,
            @Schema(description = "Claim sub des Erstellers") String createdBy,
            @Schema(description = "Name des Erstellers, null, wenn er nicht als Mitarbeiter bekannt ist", example = "Sam Sales") String createdByName,
            OffsetDateTime createdAt) {

        static NoteDto from(LeadNote n, String createdByName) {
            return n == null ? null
                    : new NoteDto(n.id, n.comment, n.transcript, n.eventName, n.source, n.createdBy, createdByName,
                            n.createdAt);
        }
    }

    /** {@code createdByName}: Name zum {@code createdBy} der Erfassung, null, wenn unbekannt. */
    static LeadDto of(Customer customer, boolean newCustomer, LeadNote note, String createdByName) {
        CustomerContact contact = note == null ? null : note.contact;
        return new LeadDto(customer.id, newCustomer, customer.status, customer.name, customer.source,
                customer.street, customer.postalCode, customer.city, customer.latitude, customer.longitude,
                customer.followUpOn, customer.followUpNote, customer.lostReason, customer.statusChangedAt,
                ContactDto.from(contact), NoteDto.from(note, createdByName));
    }
}
