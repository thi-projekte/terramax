package de.thi.terramax.crm;

import java.time.OffsetDateTime;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * CRM-Daten eines Kunden mit dem Kriterium "zu wenig Aufmerksamkeit" ({@link AttentionRule}). Funnel-Stufe und
 * Kaufinteresse sind leer, wenn es für den Kunden keinen CRM-Stand gibt; {@code lastContactAt} und
 * {@code daysSinceLastContact} sind leer ohne Kontakthistorie.
 */
@Schema(name = "CustomerCrm", description = "CRM-Daten eines Kunden")
public record CrmDto(@Schema(example = "1") Long customerId, @Schema(example = "ANGEBOT") FunnelStage funnelStage,
        @Schema(example = "HOCH") PurchaseInterest purchaseInterest,
        @Schema(description = "true, wenn synthetisch erzeugt (kein echtes CRM)") boolean synthetic,
        @Schema(description = "Letzter Eintrag der Kontakthistorie") OffsetDateTime lastContactAt,
        @Schema(example = "45") Long daysSinceLastContact,
        @Schema(description = "true, wenn dem Kunden Aufmerksamkeit fehlt") boolean needsAttention,
        @Schema(example = "Seit 45 Tagen kein Kontakt bei Kaufinteresse HOCH (Grenze 30 Tage)") String attentionReason,
        @Schema(description = "Kontakthistorie, neueste zuerst") List<Activity> activities) {

    /** Eintrag der Kontakthistorie. */
    @Schema(name = "CrmActivity", description = "Eintrag der Kontakthistorie")
    public record Activity(@Schema(example = "1") Long id, @Schema(example = "ANGEBOT") CrmActivityType type,
            OffsetDateTime occurredAt, @Schema(example = "Angebot Traktor 6R 150") String summary) {

        static Activity from(CrmActivity a) {
            return new Activity(a.id, a.type, a.occurredAt, a.summary);
        }
    }
}
