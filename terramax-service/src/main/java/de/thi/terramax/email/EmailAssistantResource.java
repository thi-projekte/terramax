package de.thi.terramax.email;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import de.thi.terramax.ai.EmailDraftAssistant;
import de.thi.terramax.common.ApiErrors;
import de.thi.terramax.customer.Customer;
import de.thi.terramax.lead.CustomerContact;
import de.thi.terramax.protocol.VisitorProtocol;
import de.thi.terramax.security.CurrentUser;
import de.thi.terramax.security.Roles;
import io.quarkus.panache.common.Sort;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.MediaType;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@Path("/email-assistant")
@RolesAllowed(Roles.SALES_PROFESSIONAL)
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class EmailAssistantResource {

    @Inject
    CurrentUser user;

    @Inject
    EmailDraftAssistant assistant;

    @Inject
    ObjectMapper mapper;

    public record Contact(
            Long id,
            String name,
            String email) {
    }

    public record DraftRequest(
            Long customerId,
            Long contactId,
            String instructions,
            boolean useProtocol) {
    }

    public record DraftResponse(
            Long customerId,
            String customerName,
            Long contactId,
            String contactName,
            String recipient,
            String subject,
            String body,
            boolean protocolUsed) {
    }

    private Customer customer(long id) {
        return Customer.findForDealer(
                id, user.requireDealerId())
                .orElseThrow(() -> ApiErrors.notFound("Unbekannter Kunde."));
    }

    private List<CustomerContact> contactsFor(long customerId) {
        return CustomerContact.list(
                "customer.id = ?1",
                Sort.by("id"),
                customerId);
    }

    @GET
    @Path("/contacts/{id}")
    public List<Contact> contacts(@PathParam("id") long id) {
        Customer customer = customer(id);

        return contactsFor(customer.id)
                .stream()
                .map(c -> new Contact(c.id, c.name, c.email))
                .toList();
    }

    @POST
    @Path("/draft")
    public DraftResponse draft(DraftRequest request) {

        if (request == null
                || request.customerId() == null
                || request.customerId() <= 0
                || request.instructions() == null
                || request.instructions().isBlank()
                || request.instructions().length() > 2000) {
            throw ApiErrors.badRequest(
                    "Kunde oder E-Mail-Anfrage fehlt.");
        }

        user.requireSubject();

        Customer customer = customer(request.customerId());

        CustomerContact contact = null;

        if (request.contactId() != null) {
            contact = contactsFor(customer.id)
                    .stream()
                    .filter(c -> Objects.equals(
                            c.id, request.contactId()))
                    .findFirst()
                    .orElseThrow(() -> ApiErrors.notFound(
                            "Unbekannter Ansprechpartner."));
        }

        Map<String, Object> context = new LinkedHashMap<>();

        context.put("customer", customer.name);
        context.put("instructions", request.instructions());

        context.put("contactPerson",
                contact == null ? null : contact.name);

        context.put("sender", user.employee()
                .map(e -> e.name)
                .orElse("Ihr TerraMax-Vertriebsteam"));

        boolean protocolUsed = false;

        if (request.useProtocol()) {

            List<VisitorProtocol> protocols = user.employee()
                    .map(e -> VisitorProtocol
                            .listByCustomerAndEmployee(
                                    customer.id, e.id))
                    .orElse(List.of());

            if (protocols.isEmpty()) {
                throw ApiErrors.badRequest(
                        "Kein zugängliches Besuchsprotokoll vorhanden.");
            }

            VisitorProtocol latest = protocols.get(0);

            Map<String, Object> protocol = new LinkedHashMap<>();

            protocol.put("topics", limit(latest.topics));
            protocol.put("outcome", limit(latest.outcome));
            protocol.put("nextSteps", limit(latest.nextSteps));
            protocol.put("followUpDate", latest.followUpDate);

            context.put("lastProtocol", protocol);

            protocolUsed = true;
        }

        String subject;
        String body;

        try {
            String result = assistant.draft(
                    mapper.writeValueAsString(context));

            JsonNode json = mapper.readTree(result);

            subject = requiredText(json, "subject", 200);
            body = requiredText(json, "body", 10000);

            if (subject.contains("\r") || subject.contains("\n")) {
                throw new IllegalArgumentException(
                        "Ungültiger Betreff.");
            }

        } catch (Exception e) {
            throw new WebApplicationException(
                    "Der KI-E-Mail-Entwurf konnte nicht erstellt werden.",
                    503);
        }

        return new DraftResponse(
                customer.id,
                customer.name,
                contact == null ? null : contact.id,
                contact == null ? null : contact.name,
                contact == null ? null : contact.email,
                subject,
                body,
                protocolUsed);
    }

    private static String requiredText(
            JsonNode json, String field, int maxLength) {

        if (json == null || !json.isObject()) {
            throw new IllegalArgumentException(
                    "Ungültige KI-Antwort.");
        }

        JsonNode node = json.get(field);

        if (node == null
                || !node.isString()
                || node.asString().isBlank()
                || node.asString().length() > maxLength) {
            throw new IllegalArgumentException(
                    "Ungültiger E-Mail-Entwurf.");
        }

        return node.asString().strip();
    }

    private static String limit(String value) {
        if (value == null || value.length() <= 4000) {
            return value;
        }

        return value.substring(0, 4000);
    }
}
