package de.thi.terramax.alert;

import de.thi.terramax.alert.WeeklyAlertsDto.AlertDto;
import de.thi.terramax.common.ApiErrors;
import de.thi.terramax.common.ErrorResponse;
import de.thi.terramax.common.TerraMaxApplication;
import de.thi.terramax.customer.Customer;
import de.thi.terramax.dealer.Dealer;
import de.thi.terramax.recommendation.Placement;
import de.thi.terramax.recommendation.TourRecommendationsDto.RecommendationConfidence;
import de.thi.terramax.security.CurrentUser;
import de.thi.terramax.security.Roles;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.ExampleObject;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.security.SecurityRequirement;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

/**
 * Wochen-Hinweise für die Glocke (#24) mit Konfidenz (#131). Hinweise gelten für den ganzen Händler, wie die
 * Kundenliste; Sales Professional und Dealer Principal sehen dieselben.
 */
@Path("/alerts/weekly")
@RolesAllowed({ Roles.SALES_PROFESSIONAL, Roles.DEALER_PRINCIPAL })
@Produces(MediaType.APPLICATION_JSON)
@Tag(name = "Empfehlungen")
@SecurityRequirement(name = TerraMaxApplication.BEARER_SCHEME)
@APIResponse(responseCode = "401", description = "Kein oder ungültiger Token")
@APIResponse(responseCode = "403", description = "Keine passende Rolle oder kein dealer_id im Token", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
public class WeeklyAlertResource {

    /** So weit darf der Zustelltag zurückliegen; ältere Wochen werden nicht nachträglich erzeugt. */
    static final int MAX_AGE_DAYS = 6;

    @Inject
    CurrentUser user;

    @Inject
    WeeklyAlertService service;

    @Inject
    Clock clock;

    @GET
    @Operation(summary = "Hinweise der Woche", description = "Was in dieser Woche Aufmerksamkeit braucht: fällige "
            + "Folgetermine, übersprungene Besuche, neue Leads und lange nicht besuchte Kunden. Jeder Hinweis mit "
            + "Begründung, Grundlage und Konfidenz aus der unabhängigen Bewertung. Die Liste wird je Händler und "
            + "Zustelltag einmal erzeugt und bleibt dann für die Woche gleich.")
    @APIResponse(responseCode = "200", description = "Hinweise", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = WeeklyAlertsDto.class), examples = @ExampleObject(name = "Bewertet", value = """
            {"dealerId": "D-100", "dealerName": "Landtechnik Wels GmbH", "deliveredOn": "2026-11-30", "judged": true,
             "alerts": [
               {"id": "follow_up-3", "kind": "follow_up", "label": "Folgetermin", "customerId": 3,
                "customerName": "Testbetrieb 03 (fiktiv)", "region": "Mostviertel", "lead": false,
                "reason": "Folgetermin am 02.12.2026: Angebot für das Mähwerk vorstellen",
                "basedOn": ["Besuchsprotokoll vom 04.11.2026", "Folgetermin: 02.12.2026",
                            "Nächste Schritte: Angebot für das Mähwerk vorstellen"],
                "source": "Besuchsprotokoll",
                "confidence": {"level": "hoch", "score": 9, "reason": "Konkreter, belegter Termin in dieser Woche."},
                "latitude": 48.2, "longitude": 14.1, "crmUrl": null}],
             "more": [], "hidden": 1}""")))
    @APIResponse(responseCode = "400", description = "Zustelltag ungültig, in der Zukunft oder älter als 6 Tage", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    public WeeklyAlertsDto get(
            @Parameter(description = "Zustelltag (JJJJ-MM-TT), ohne Angabe heute (Europe/Vienna). Höchstens 6 Tage zurück", example = "2026-11-30") @QueryParam("deliveredOn") String deliveredOn) {
        String dealerId = user.requireDealerId();
        return service.weekly(dealerId, deliveredOn(deliveredOn));
    }

    private LocalDate deliveredOn(String value) {
        LocalDate today = LocalDate.now(clock);
        if (value == null || value.isBlank()) {
            return today;
        }
        LocalDate date;
        try {
            date = LocalDate.parse(value.strip());
        } catch (DateTimeParseException e) {
            throw ApiErrors.badRequest("deliveredOn muss ein Datum im Format JJJJ-MM-TT sein");
        }
        if (date.isAfter(today)) {
            throw ApiErrors.badRequest("deliveredOn darf nicht in der Zukunft liegen");
        }
        if (date.isBefore(today.minusDays(MAX_AGE_DAYS))) {
            throw ApiErrors.badRequest("deliveredOn darf höchstens " + MAX_AGE_DAYS + " Tage zurückliegen");
        }
        return date;
    }
}
