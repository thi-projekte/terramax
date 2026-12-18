package de.thi.terramax.region;

import java.time.OffsetDateTime;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * Antwort von {@code POST /regions/assessment}: KI-Einschätzung einer Region (#186).
 */
@Schema(name = "RegionAssessment", description = "KI-generierte Potenzialeinschätzung und Hypothese zu einer H3-Zelle")
public record RegionAssessmentDto(@Schema(example = "871e15b2dffffff") String h3Index,
        @Schema(description = "Vertriebspotenzial als Stufe", enumeration = {
                "hoch", "mittel",
                "niedrig" }, example = "hoch") String potentialLevel,
        @Schema(description = "Potenzialeinschätzung", example = "Hoher Weinbauanteil bei geringer Marktabdeckung.") String potential,
        @Schema(description = "Geschäftshypothese für die Region") String hypothesis,
        @Schema(description = "Empfohlene Vertriebsmaßnahme") String action,
        @Schema(description = "Einschränkungen und Unsicherheit") String limitation,
        @Schema(description = "Fakten, auf die sich die Einschätzung stützt, als \"Bezeichnung: Wert\"", example = "[\"Kultur Weinbau: 312,5 ha, 25 % der Agrarfläche\"]") List<String> basedOn,
        Confidence confidence,
        @Schema(description = "Zeitpunkt der Erstellung durch das LLM") OffsetDateTime generatedAt,
        @Schema(description = "true: aus dem Cache, das LLM wurde nicht erneut gefragt") boolean cached,
        @Schema(description = "Zwei bis drei passende John-Deere-Baureihen, beste zuerst; leer ohne Produktdaten") List<Product> products){

    @Schema(name = "RegionProductSuggestion", description = "KI-Produktvorschlag, nur aus den Baureihen der Zelle")
    public record Product(@Schema(example = "6M") String series,
            @Schema(enumeration = {
                    "Ersatz", "Upsell", "Neukunden" }, example = "Ersatz") String occasion,
            @Schema(description = "Warum die Baureihe passt, aufbauend auf Potenzial oder Hypothese") String reason,
            @Schema(description = "Was der Händler zuerst prüfen sollte") String check){
    }

    @Schema(name = "RegionAssessmentConfidence", description = "Konfidenz: die niedrigere Stufe aus Einschätzung des Modells und Datenlage")
    public record Confidence(@Schema(enumeration = {
            "hoch", "mittel", "niedrig" }, example = "mittel") String level,
            @Schema(example = "Kulturdaten amtlich, Maschinenbestand nur modelliert.") String reason){
    }
}
