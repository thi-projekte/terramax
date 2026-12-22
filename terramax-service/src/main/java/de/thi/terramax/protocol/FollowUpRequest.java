package de.thi.terramax.protocol;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * Follow-up eines Protokolls erledigen oder neu terminieren. Ohne {@code done} bleibt der Status, ohne
 * {@code followUpDate} das Datum.
 */
@Schema(name = "FollowUpRequest", description = "Follow-up erledigen, wieder öffnen oder verschieben")
public record FollowUpRequest(@Schema(description = "true: erledigt, false: offen", example = "true") Boolean done,
        @Schema(description = "Neues Datum (verschieben), optional", example = "2026-12-18") LocalDate followUpDate) {

    /** Verschieben öffnet ein erledigtes Follow-up wieder. */
    void applyTo(VisitorProtocol protocol, OffsetDateTime now) {
        if (followUpDate != null) {
            protocol.followUpDate = followUpDate;
        }
        if (Boolean.TRUE.equals(done)) {
            if (protocol.followUpDoneAt == null) {
                protocol.followUpDoneAt = now;
            }
        } else if (Boolean.FALSE.equals(done) || followUpDate != null) {
            protocol.followUpDoneAt = null;
        }
    }
}
