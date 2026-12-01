package de.thi.terramax.crm;

import de.thi.terramax.common.ApiErrors;
import de.thi.terramax.common.ErrorResponse;
import de.thi.terramax.common.TerraMaxApplication;
import de.thi.terramax.customer.Customer;
import de.thi.terramax.security.CurrentUser;
import de.thi.terramax.security.Roles;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.security.SecurityRequirement;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

/**
 * CRM-Daten eines Kunden (#128): Funnel-Stufe, Kaufinteresse, Kontakthistorie und ob dem Kunden Aufmerksamkeit fehlt.
 */
@Path("/customers/{customerId}/crm")
@RolesAllowed({ Roles.SALES_PROFESSIONAL, Roles.DEALER_PRINCIPAL })
@Produces(MediaType.APPLICATION_JSON)
@Tag(name = "CRM")
@SecurityRequirement(name = TerraMaxApplication.BEARER_SCHEME)
@APIResponse(responseCode = "401", description = "Kein oder ungültiger Token")
@APIResponse(responseCode = "403", description = "Keine TerraMax-Rolle oder kein dealer_id im Token", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
public class CustomerCrmResource {

    @Inject
    CurrentUser user;

    @Inject
    Clock clock;

    @GET
    @Transactional
    @Operation(summary = "CRM-Daten eines Kunden", description = "Kontakthistorie neueste zuerst. Solange es kein echtes CRM gibt, sind die Daten synthetisch.")
    @APIResponse(responseCode = "200", description = "CRM-Daten", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = CrmDto.class)))
    @APIResponse(responseCode = "404", description = "Unbekannter Kunde oder Kunde eines anderen Händlers", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    public CrmDto get(
            @Parameter(description = "ID des Kunden", example = "1") @PathParam("customerId") long customerId) {
        Customer customer = Customer.findForDealer(customerId, user.requireDealerId())
                .orElseThrow(() -> ApiErrors.notFound("Unbekannter Kunde: " + customerId));
        Optional<CrmStatus> status = CrmStatus.findByCustomer(customer.id);
        List<CrmActivity> activities = CrmActivity.listByCustomer(customer.id);

        CrmActivity last = activities.isEmpty() ? null : activities.get(0);
        LocalDate lastContact = last == null ? null : last.occurredAt.atZoneSameInstant(clock.getZone()).toLocalDate();
        AttentionRule.Attention attention = AttentionRule.evaluate(status.orElse(null), lastContact,
                LocalDate.now(clock));

        return new CrmDto(customer.id, status.map(s -> s.funnelStage).orElse(null),
                status.map(s -> s.purchaseInterest).orElse(null), status.map(s -> s.synthetic).orElse(false),
                last == null ? null : last.occurredAt, attention.daysSinceLastContact(), attention.needed(),
                attention.reason(), activities.stream().map(CrmDto.Activity::from).toList());
    }
}
