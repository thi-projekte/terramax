package de.thi.terramax.recommendation;

import java.util.List;
import java.util.UUID;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * Antwort von {@code GET /tours/{id}/recommendations}: Begründung, Grundlage und Konfidenz zu den Kunden der Tour und
 * die Alternativen („Mehr anzeigen“). Ausgeblendete Empfehlungen fehlen absichtlich, nur ihre Anzahl steht in
 * {@code hidden}.
 */
@Schema(name = "TourRecommendations", description = "Empfehlungen zur Tour mit Konfidenz (#131)")
public record TourRecommendationsDto(@Schema(example = "1") long tourId,
        @Schema(description = "Plan, aus dem die Tour entstanden ist; null, wenn keiner gefunden wurde (z. B. Tour älter als die Funktion)") UUID planId,
        @Schema(description = "Ob ein Bewerter die Empfehlungen benotet hat. false: Konfidenz überall unbekannt") boolean judged,
        @Schema(description = "Kunden der Tour, in Fahrreihenfolge") List<Recommendation> visits,
        @Schema(description = "Alternativen, beste Note zuerst. Nicht auf der Tour") List<Recommendation> alternatives,
        @Schema(description = "Anzahl ausgeblendeter (zu schwach bewerteter) Empfehlungen", example = "1") int hidden) {

    @Schema(name = "Recommendation", description = "Eine Empfehlung")
    public record Recommendation(@Schema(example = "3") long customerId,
            @Schema(example = "Testbetrieb 03 (fiktiv)") String name, @Schema(example = "Mostviertel") String region,
            @Schema(description = "Rang laut Erstellung, 1 = wichtigster", example = "1") int rank,
            @Schema(description = "Begründung der Empfehlung", example = "Noch nie besucht, daher zuerst.") String reason,
            @Schema(description = "Angaben, auf die sich die Begründung stützt", example = "[\"letzter Besuch: nie\"]") List<String> basedOn,
            RecommendationConfidence confidence) {
    }

    @Schema(name = "RecommendationConfidence", description = "Konfidenz aus der unabhängigen Bewertung")
    public record RecommendationConfidence(
            @Schema(description = "Stufe wie im Frontend", enumeration = {
                    "hoch", "mittel", "niedrig",
                    "unbekannt" }, example = "hoch") String level,
            @Schema(description = "Note des Bewerters 1 bis 10, null ohne Bewertung", example = "9") Integer score,
            @Schema(description = "Begründung der Note, null ohne Bewertung", example = "Die Fakten stützen die Empfehlung klar.") String reason){
    }

    static TourRecommendationsDto empty(long tourId) {
        return new TourRecommendationsDto(tourId, null, false, List.of(), List.of(), 0);
    }
}
