package de.thi.terramax.region;

import de.thi.terramax.ai.RegionAssessmentException;
import de.thi.terramax.common.ApiErrors;
import de.thi.terramax.common.ErrorResponse;
import de.thi.terramax.common.TerraMaxApplication;
import de.thi.terramax.security.CurrentUser;
import de.thi.terramax.security.Roles;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.ServiceUnavailableException;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response.Status;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.security.SecurityRequirement;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

/**
 * KI-Einschätzung einer Region der Marktkarte (#186). Das Frontend schickt die Daten der Zelle, der Service ergänzt
 * Kunden, Leads und Wettbewerb des Händlers im Umkreis und fragt das LLM. Ohne verwertbare Antwort kommt 503, und das
 * Frontend zeigt die regelbasierten Texte.
 * <p>
 * POST statt GET, weil die Daten der Zelle aus dem geo-service kommen und der Service sie nicht selbst lädt. Die
 * Antwort hängt nur von diesen Daten ab und wird je Datenstand gecacht ({@link RegionAssessmentCache}).
 */
@Path("/regions/assessment")
@RolesAllowed({ Roles.SALES_PROFESSIONAL, Roles.DEALER_PRINCIPAL })
@Consumes(MediaType.APPLICATION_JSON)
@Produces(MediaType.APPLICATION_JSON)
@Tag(name = "Regionen")
@SecurityRequirement(name = TerraMaxApplication.BEARER_SCHEME)
@APIResponse(responseCode = "401", description = "Kein oder ungültiger Token")
@APIResponse(responseCode = "403", description = "Keine passende Rolle oder kein dealer_id im Token", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
public class RegionAssessmentResource {

    static final String OFF = "KI-Einschätzung ist ausgeschaltet";

    @Inject
    CurrentUser user;

    @Inject
    SalesContextQuery salesContext;

    @Inject
    RegionAssessmentService service;

    @POST
    @Operation(summary = "Potenzial und Hypothese zur Region (KI)", description = "Erstellt per LLM eine "
            + "Potenzialeinschätzung, Geschäftshypothese, empfohlene Aktion und Einschränkung zur H3-Zelle. Grundlage "
            + "sind nur die übergebenen Daten und die Anzahl eigener Kunden, offener Leads und Standorte im Umkreis "
            + "von 15 km. Zahlen, die nicht in den Daten stehen, führen zu 503 statt zu einer Anzeige.")
    @APIResponse(responseCode = "200", description = "Einschätzung", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = RegionAssessmentDto.class)))
    @APIResponse(responseCode = "400", description = "Ungültige Daten, z. B. kein H3-Index", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    @APIResponse(responseCode = "503", description = "KI ausgeschaltet, nicht erreichbar oder Antwort unbrauchbar; das Frontend zeigt dann die regelbasierten Texte", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    public RegionAssessmentDto assess(RegionFacts region) {
        String dealerId = user.requireDealerId();
        RegionFactSheet.validate(region);
        SalesContext sales = salesContext.around(dealerId, region.latitude(), region.longitude()).orElse(null);
        try {
            return service.assess(region, sales).orElseThrow(() -> unavailable(OFF));
        } catch (RegionAssessmentException e) {
            throw unavailable(e.getMessage());
        }
    }

    private static ServiceUnavailableException unavailable(String message) {
        return new ServiceUnavailableException(ApiErrors.response(Status.SERVICE_UNAVAILABLE, message));
    }
}
