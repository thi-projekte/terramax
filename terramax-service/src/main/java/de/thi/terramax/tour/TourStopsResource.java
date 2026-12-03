package de.thi.terramax.tour;

import de.thi.terramax.common.ApiErrors;
import de.thi.terramax.common.ErrorResponse;
import de.thi.terramax.common.TerraMaxApplication;
import de.thi.terramax.customer.Customer;
import de.thi.terramax.customer.CustomerStatus;
import de.thi.terramax.security.Roles;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.ExampleObject;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter;
import org.eclipse.microprofile.openapi.annotations.parameters.RequestBody;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.security.SecurityRequirement;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import org.jboss.logging.Logger;

/**
 * Halt zu einer geplanten Tour hinzufügen, für "Besuchsplan prüfen": So kommen auch Leads, die der Planer nicht
 * vorschlägt, auf die Tour.
 */
@Path("/tours/{tourId}/stops")
@RolesAllowed({ Roles.SALES_PROFESSIONAL, Roles.DEALER_PRINCIPAL, Roles.PROCESS_ENGINE })
@Produces(MediaType.APPLICATION_JSON)
@Tag(name = "Touren: Halte")
@SecurityRequirement(name = TerraMaxApplication.BEARER_SCHEME)
@APIResponse(responseCode = "401", description = "Kein oder ungültiger Token")
@APIResponse(responseCode = "403", description = "Keine passende Rolle oder (für Nutzer) kein dealer_id im Token", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
@APIResponse(responseCode = "404", description = "Unbekannte oder nicht sichtbare Tour", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
public class TourStopsResource {

    private static final Logger LOG = Logger.getLogger(TourStopsResource.class);

    @Inject
    TourAccess access;

    @POST
    @Consumes(MediaType.APPLICATION_JSON)
    @Transactional
    @Operation(summary = "Halt hinzufügen", description = "Für \"Besuchsplan prüfen\": hängt einen Kunden oder "
            + "offenen Lead des Händlers als letzten Halt an eine Tour im Status planned an. Idempotent: Steht der "
            + "Kunde schon auf der Tour, kommt der bestehende Halt zurück. 409 bei verlorenen Leads (LOST) oder einer "
            + "Tour, die nicht mehr geplant ist.")
    @RequestBody(required = true, content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = TourRequests.AddStop.class), examples = @ExampleObject(name = "Lead hinzufügen", value = "{\"customerId\": 42}")))
    @APIResponse(responseCode = "200", description = "Halt nach dem Aufruf", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = TourDto.Stop.class)))
    @APIResponse(responseCode = "400", description = "customerId fehlt oder unbekannter Kunde", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    @APIResponse(responseCode = "409", description = "Tour nicht mehr geplant oder Lead verloren", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    public TourDto.Stop add(@Parameter(description = "ID der Tour", example = "1") @PathParam("tourId") long tourId,
            TourRequests.AddStop request) {
        Tour tour = access.visibleTour(tourId);
        if (request == null || request.customerId() == null) {
            throw ApiErrors.badRequest("customerId fehlt.");
        }
        long customerId = request.customerId();
        TourCustomer existing = tour.stop(customerId).orElse(null);
        if (existing != null) {
            return TourDto.Stop.from(existing);
        }
        if (tour.status != TourStatus.PLANNED) {
            throw ApiErrors.conflict("Halte lassen sich nur zu einer geplanten Tour hinzufügen (Tour ist "
                    + tour.status.getDbValue() + ").");
        }
        Customer customer = Customer.findForDealer(customerId, tour.dealer.id)
                .orElseThrow(() -> ApiErrors.badRequest("Unbekannter Kunde: " + customerId));
        if (customer.status == CustomerStatus.LOST) {
            throw ApiErrors.conflict("Lead " + customerId + " ist verloren und kann nicht eingeplant werden.");
        }
        TourCustomer stop = TourCustomer.of(tour, customer, tour.stops.size() + 1);
        tour.stops.add(stop);
        stop.persist();
        LOG.infof("Halt %d (%s) zu Tour %d hinzugefügt", customerId, customer.status, tour.id);
        return TourDto.Stop.from(stop);
    }
}
