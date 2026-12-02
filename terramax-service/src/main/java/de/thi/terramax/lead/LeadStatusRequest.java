package de.thi.terramax.lead;

import static de.thi.terramax.lead.CreateLeadRequest.maxLength;

import de.thi.terramax.common.ApiErrors;
import de.thi.terramax.customer.CustomerStatus;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** Status eines Leads ändern ({@code PUT /leads/{id}/status}). */
@Schema(name = "LeadStatusRequest", description = "Lead qualifizieren, als verloren markieren, wieder öffnen oder zum Kunden machen")
public record LeadStatusRequest(@Schema(required = true, example = "QUALIFIED") CustomerStatus status,
        @Schema(description = "Nur bei LOST: warum der Lead verloren ist", example = "Kauft beim Mitbewerber") String lostReason) {

    void validate() {
        if (status == null) {
            throw ApiErrors.badRequest("Der Status fehlt.");
        }
        if (lostReason != null && !lostReason.isBlank() && status != CustomerStatus.LOST) {
            throw ApiErrors.badRequest("Einen Grund gibt es nur bei Status LOST.");
        }
        maxLength(lostReason, UpdateLeadRequest.MAX_NOTE_LENGTH, "Der Grund");
    }
}
