package de.thi.terramax.recommendation;

import de.thi.terramax.common.ErrorResponse;
import de.thi.terramax.common.TerraMaxApplication;
import de.thi.terramax.customer.Customer;
import de.thi.terramax.customer.CustomerStatus;
import de.thi.terramax.recommendation.TourRecommendationsDto.Recommendation;
import de.thi.terramax.recommendation.TourRecommendationsDto.RecommendationConfidence;
import de.thi.terramax.security.Roles;
import de.thi.terramax.tour.Tour;
import de.thi.terramax.tour.TourAccess;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.ExampleObject;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.security.SecurityRequirement;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

/**
 * Begründung und Konfidenz zu den Kunden einer Tour (#131). Wer die Tour sieht ({@link TourAccess}), sieht auch ihre
 * Empfehlungen.
 * <p>
 * Die Tour speichert nicht, aus welchem Plan sie entstanden ist; {@code GET /tours/plan} und {@code POST /tours} sind
 * getrennte Aufrufe der process-engine, und deren Format bleibt unverändert. Zugeordnet wird deshalb der neueste Plan
 * desselben Händlers für denselben Tourtag, der vor der Tour entstand und alle Kunden der Tour im Plan hat. Kunden
 * können beim Prüfen des Plans nur entfernt, nicht hinzugefügt werden, daher passt diese Regel auch danach.
 */
@Path("/tours/{tourId}/recommendations")
@RolesAllowed({ Roles.SALES_PROFESSIONAL, Roles.DEALER_PRINCIPAL, Roles.PROCESS_ENGINE })
@Produces(MediaType.APPLICATION_JSON)
@Tag(name = "Empfehlungen")
@SecurityRequirement(name = TerraMaxApplication.BEARER_SCHEME)
@APIResponse(responseCode = "401", description = "Kein oder ungültiger Token")
@APIResponse(responseCode = "403", description = "Keine passende Rolle oder (für Nutzer) kein dealer_id im Token", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
@APIResponse(responseCode = "404", description = "Unbekannte oder nicht sichtbare Tour", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
public class TourRecommendationResource {

    /** So viele Pläne desselben Tages werden höchstens geprüft (jeder Klick auf „Tour starten“ erzeugt einen). */
    static final int PLANS_TO_CHECK = 20;

    private static final Comparator<VisitRecommendation> BEST_FIRST = Comparator
            .comparing((VisitRecommendation r) -> r.score == null ? 0 : r.score, Comparator.reverseOrder())
            .thenComparingInt(r -> r.rank);

    @Inject
    TourAccess access;

    @GET
    @Operation(summary = "Empfehlungen zur Tour", description = "Begründung, Grundlage und Konfidenz zu jedem Kunden "
            + "der Tour, dazu die Alternativen für \"Mehr anzeigen\". Ausgeblendete (zu schwach bewertete) "
            + "Empfehlungen fehlen, nur ihre Anzahl steht in hidden. Gibt es keinen passenden Plan, sind beide Listen leer.")
    @APIResponse(responseCode = "200", description = "Empfehlungen", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = TourRecommendationsDto.class), examples = @ExampleObject(name = "Bewertet", value = """
            {"tourId": 1, "planId": "5b0e6c1e-4c8a-4d8e-9a57-0f7c3f1b2a10", "judged": true,
             "visits": [
               {"customerId": 3, "name": "Testbetrieb 03 (fiktiv)", "region": "Mostviertel", "rank": 1,
                "reason": "Noch nie besucht, daher zuerst.", "basedOn": ["letzter Besuch: nie"],
                "confidence": {"level": "hoch", "score": 9, "reason": "Die Fakten stützen die Empfehlung klar."}}],
             "alternatives": [
               {"customerId": 8, "name": "Testbetrieb 08 (fiktiv)", "region": "Weinviertel", "rank": 6,
                "reason": "Letzter Besuch liegt einige Wochen zurück.",
                "basedOn": ["letzter Besuch: 2026-10-02 (53 Tage vor dem Tourtag)"],
                "confidence": {"level": "mittel", "score": 5, "reason": "Plausibel, aber kein dringender Anlass."}}],
             "hidden": 1}""")))
    public TourRecommendationsDto get(
            @Parameter(description = "ID der Tour", example = "1") @PathParam("tourId") long tourId) {
        Tour tour = access.visibleTour(tourId);
        // Manuell hinzugefügte Leads stehen in keinem Plan, sie sollen die Begründungen der übrigen Halte nicht
        // ausblenden
        Set<Long> stops = tour.stops.stream().filter(s -> s.customer.status == CustomerStatus.CUSTOMER)
                .map(s -> s.customer.id).collect(Collectors.toSet());
        if (stops.isEmpty()) {
            return TourRecommendationsDto.empty(tour.id);
        }
        for (UUID planId : VisitRecommendation.planIdsBefore(tour.dealer.id, tour.tourDate, tour.createdAt,
                PLANS_TO_CHECK)) {
            List<VisitRecommendation> rows = VisitRecommendation.listByPlan(planId);
            Set<Long> planned = rows.stream().filter(r -> r.placement == Placement.PLAN).map(r -> r.customerId)
                    .collect(Collectors.toSet());
            if (planned.containsAll(stops)) {
                return toDto(tour, planId, rows);
            }
        }
        return TourRecommendationsDto.empty(tour.id);
    }

    private static TourRecommendationsDto toDto(Tour tour, UUID planId, List<VisitRecommendation> rows) {
        Map<Long, Integer> positions = tour.stops.stream()
                .collect(Collectors.toMap(s -> s.customer.id, s -> s.position, (a, b) -> a));
        List<VisitRecommendation> visits = rows.stream()
                .filter(r -> r.placement == Placement.PLAN && positions.containsKey(r.customerId))
                .sorted(Comparator.comparing(r -> positions.get(r.customerId))).toList();
        List<VisitRecommendation> alternatives = rows.stream().filter(r -> r.placement == Placement.ALTERNATIVE)
                .sorted(BEST_FIRST).toList();

        Set<Long> ids = rows.stream().map(r -> r.customerId).collect(Collectors.toSet());
        Map<Long, Customer> customers = Customer.<Customer> list("id in ?1", ids).stream()
                .collect(Collectors.toMap(c -> c.id, Function.identity()));
        boolean judged = rows.stream().anyMatch(r -> r.score != null);
        return new TourRecommendationsDto(tour.id, planId, judged,
                visits.stream().map(r -> toRecommendation(r, customers.get(r.customerId))).toList(),
                alternatives.stream().map(r -> toRecommendation(r, customers.get(r.customerId))).toList(),
                (int) rows.stream().filter(r -> r.placement == Placement.HIDDEN).count());
    }

    private static Recommendation toRecommendation(VisitRecommendation r, Customer customer) {
        return new Recommendation(r.customerId, customer == null ? null : customer.name,
                customer == null ? null : customer.region, r.rank, r.reason, r.basedOnList(),
                new RecommendationConfidence(r.confidence.value(), r.score, r.judgeReason));
    }
}
