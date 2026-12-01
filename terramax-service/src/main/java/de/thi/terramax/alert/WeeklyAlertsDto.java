package de.thi.terramax.alert;

import de.thi.terramax.recommendation.TourRecommendationsDto.RecommendationConfidence;
import java.time.LocalDate;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * Antwort von {@code GET /alerts/weekly}: die Hinweise der Woche für die Glocke, mit Konfidenz. Ausgeblendete Hinweise
 * fehlen, nur ihre Anzahl steht in {@code hidden}.
 */
@Schema(name = "WeeklyAlerts", description = "Wochen-Hinweise mit Konfidenz (#24, #131)")
public record WeeklyAlertsDto(@Schema(example = "D-100") String dealerId,
        @Schema(example = "Landtechnik Wels GmbH") String dealerName,
        @Schema(description = "Zustelltag, mit dem die Woche beginnt", example = "2026-11-30") LocalDate deliveredOn,
        @Schema(description = "Ob ein Bewerter die Hinweise benotet hat. false: Konfidenz überall unbekannt") boolean judged,
        @Schema(description = "Sichtbare Hinweise, wichtigster zuerst (höchstens 5)") List<AlertDto> alerts,
        @Schema(description = "Weitere Hinweise für \"Mehr anzeigen\", beste Note zuerst") List<AlertDto> more,
        @Schema(description = "Anzahl ausgeblendeter (zu schwach bewerteter) Hinweise", example = "1") int hidden) {

    @Schema(name = "Alert", description = "Ein Wochen-Hinweis")
    public record AlertDto(@Schema(description = "Stabil innerhalb der Woche", example = "follow_up-3") String id,
            @Schema(enumeration = {
                    "follow_up", "skipped_visit", "new_lead",
                    "long_unvisited" }, example = "follow_up") String kind,
            @Schema(example = "Folgetermin") String label, @Schema(example = "3") long customerId,
            @Schema(example = "Testbetrieb 03 (fiktiv)") String customerName,
            @Schema(example = "Mostviertel") String region,
            @Schema(description = "true bei Leads aus der Schnellerfassung") boolean lead,
            @Schema(description = "Was zu tun ist und warum", example = "Folgetermin am 02.12.2026: Angebot Mähwerk") String reason,
            @Schema(description = "Angaben, auf die sich der Hinweis stützt", example = "[\"Besuchsprotokoll vom 04.11.2026\"]") List<String> basedOn,
            @Schema(description = "Datenquelle", example = "Besuchsprotokoll") String source,
            RecommendationConfidence confidence,
            @Schema(description = "Für „Auf der Karte zeigen“, null ohne Koordinaten", example = "48.2") Double latitude,
            @Schema(description = "Für „Auf der Karte zeigen“, null ohne Koordinaten", example = "14.1") Double longitude,
            @Schema(description = "Link ins CRM, null ohne Link", example = "https://crm.example.com/kunden/3") String crmUrl){
    }
}
