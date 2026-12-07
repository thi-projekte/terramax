package de.thi.terramax.lead;

import de.thi.terramax.common.ApiErrors;
import de.thi.terramax.common.ErrorResponse;
import de.thi.terramax.common.TerraMaxApplication;
import de.thi.terramax.customer.Customer;
import de.thi.terramax.customer.CustomerStatus;
import de.thi.terramax.dealer.Dealer;
import de.thi.terramax.dealer.DealerEmployee;
import de.thi.terramax.security.CurrentUser;
import de.thi.terramax.security.Roles;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.enums.SchemaType;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.ExampleObject;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.parameters.RequestBody;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.security.SecurityRequirement;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import org.jboss.logging.Logger;

/**
 * Schnellerfassung von Leads (#134), z. B. per Visitenkarte auf einer Messe, und ihre Bearbeitung (Backlog B1). Ein
 * Lead ist ein Kunde mit Status {@code LEAD}, {@code QUALIFIED} oder {@code LOST}; Kundenliste, Karte und Tourplanung
 * zeigen ihn erst, wenn er zum Kunden ({@code CUSTOMER}) gemacht wurde (#126). Kontaktdaten und Kommentare werden nicht
 * geloggt.
 */
@Path("/leads")
@RolesAllowed({ Roles.SALES_PROFESSIONAL, Roles.DEALER_PRINCIPAL })
@Produces(MediaType.APPLICATION_JSON)
@Tag(name = "Leads")
@SecurityRequirement(name = TerraMaxApplication.BEARER_SCHEME)
@APIResponse(responseCode = "401", description = "Kein oder ungültiger Token")
@APIResponse(responseCode = "403", description = "Keine TerraMax-Rolle oder kein dealer_id im Token", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
public class LeadResource {

    private static final Logger LOG = Logger.getLogger(LeadResource.class);
    static final String LEADS_CSV = "text/csv; charset=UTF-8";

    @Inject
    CurrentUser user;

    @GET
    @Operation(summary = "Leads auflisten", description = "Leads des eigenen Händlers, zuletzt erfasste zuerst, "
            + "jeweils mit Ansprechpartner und Kommentar der neuesten Erfassung.")
    @APIResponse(responseCode = "200", description = "Leads", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = LeadDto.class, type = SchemaType.ARRAY)))
    public List<LeadDto> list() {
        List<Customer> leads = Customer.listLeadsByDealer(user.requireDealerId());
        Map<Long, LeadNote> latest = new LinkedHashMap<>();
        for (LeadNote note : LeadNote.listForCustomers(leads.stream().map(c -> c.id).toList())) {
            latest.putIfAbsent(note.customer.id, note);
        }
        Map<String, String> names = DealerEmployee
                .namesByKeycloakUserIds(latest.values().stream().map(n -> n.createdBy).distinct().toList());
        return leads.stream().map(c -> {
            LeadNote note = latest.get(c.id);
            return LeadDto.of(c, false, note, note == null ? null : names.get(note.createdBy));
        }).toList();
    }

    /**
     * Übergabe der erfassten Leads an das System des Händlers (CRM, Excel o. Ä.), Stakeholder-Feedback 24.11.2026.
     * Inhalt wie bei {@link #list()}, nur als CSV-Datei.
     */

    @GET
    @Path("/export")
    @Produces(LEADS_CSV)
    @Operation(summary = "Leads exportieren", description = "Liefert die Leads des eigenen Händlers als CSV-Datei "
            + "(Semikolon, UTF-8 mit BOM), die Excel öffnen und ein CRM importieren kann.")
    @APIResponse(responseCode = "200", description = "CSV-Datei mit den Leads", content = @Content(mediaType = LEADS_CSV))
    public Response export() {
        return Response.ok(LeadCsv.write(list()))
                .header("Content-Disposition", "attachment; filename=\"leads.csv\"")
                .build();
    }

    /**
     * Aufrufer ist der speech-service ({@code TerraMaxApi.createLead}). Er reicht den {@code Authorization}-Header des
     * Nutzers unverändert durch, {@code createdBy} ist also dessen {@code sub}.
     */
    @POST
    @Consumes(MediaType.APPLICATION_JSON)
    @Transactional
    @Operation(summary = "Lead erfassen", description = "Ohne existingCustomerId entsteht ein neuer Kunde mit Status "
            + "LEAD (Name = Firma, sonst Name der Person). Mit existingCustomerId werden Ansprechpartner und Kommentar "
            + "an diesen Kunden gehängt; fehlende Adresse und Koordinaten werden ergänzt, der Status bleibt.")
    @RequestBody(required = true, content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = CreateLeadRequest.class), examples = @ExampleObject(name = "Visitenkarte", value = """
            {"source": "MESSE", "eventName": "Agraria Wels 2026",
             "contact": {"name": "Josef Maier", "company": "Hof Maier GbR", "role": "Betriebsleiter",
                         "phone": "+43 664 1234567", "email": "maier@example.at",
                         "street": "Hauptstraße 1", "postalCode": "4600", "city": "Wels"},
             "latitude": 48.16, "longitude": 14.03,
             "comment": "Interesse an 8R 410, Rückruf nach der Ernte."}""")))
    @APIResponse(responseCode = "201", description = "Erfasst", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = LeadDto.class)))
    @APIResponse(responseCode = "400", description = "Ungültige Angaben", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    @APIResponse(responseCode = "404", description = "Händler noch nicht angelegt oder existingCustomerId unbekannt", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    public Response create(CreateLeadRequest request) {
        String dealerId = user.requireDealerId();
        String createdBy = user.requireSubject();
        if (request == null) {
            throw ApiErrors.badRequest("Die Angaben fehlen.");
        }
        request.validate();
        CreateLeadRequest.Contact data = request.contact();

        boolean newCustomer = request.existingCustomerId() == null;
        Customer customer;
        if (newCustomer) {
            customer = new Customer();
            customer.dealer = Dealer.<Dealer> findByIdOptional(dealerId)
                    .orElseThrow(() -> ApiErrors.notFound("Unbekannter Händler: " + dealerId));
            customer.name = request.customerName();
            customer.status = CustomerStatus.LEAD;
            customer.source = request.sourceOrDefault();
            customer.street = CreateLeadRequest.blankToNull(data.street());
            customer.postalCode = CreateLeadRequest.blankToNull(data.postalCode());
            customer.city = CreateLeadRequest.blankToNull(data.city());
            customer.latitude = request.latitude();
            customer.longitude = request.longitude();
            customer.persist();
        } else {
            customer = Customer.findForDealer(request.existingCustomerId(), dealerId)
                    .orElseThrow(() -> ApiErrors.notFound("Unbekannter Kunde: " + request.existingCustomerId()));
            fillMissing(customer, request);
        }

        CustomerContact contact = null;
        if (CreateLeadRequest.blankToNull(data.name()) != null) {
            contact = new CustomerContact();
            contact.customer = customer;
            contact.name = data.name().strip();
            contact.role = CreateLeadRequest.blankToNull(data.role());
            contact.phone = CreateLeadRequest.blankToNull(data.phone());
            contact.email = CreateLeadRequest.blankToNull(data.email());
            contact.persist();
        }

        LeadNote note = new LeadNote();
        note.customer = customer;
        note.contact = contact;
        note.comment = CreateLeadRequest.blankToNull(request.comment());
        note.transcript = CreateLeadRequest.blankToNull(request.transcript());
        note.eventName = CreateLeadRequest.blankToNull(request.eventName());
        note.source = request.sourceOrDefault();
        note.createdBy = createdBy;
        note.persist();

        LOG.infof("Lead für Kunde %d erfasst (neuer Kunde: %s)", customer.id, newCustomer);
        return Response.status(Response.Status.CREATED)
                .entity(LeadDto.of(customer, newCustomer, note, creatorName(note))).build();
    }

    @PUT
    @Path("/{id}")
    @Consumes(MediaType.APPLICATION_JSON)
    @Transactional
    @Operation(summary = "Lead bearbeiten", description = "Ersetzt Name, Adresse, Koordinaten, Follow-up und (falls "
            + "angegeben) den Ansprechpartner der neuesten Erfassung. Leere Felder werden gelöscht. Der Status bleibt.")
    @RequestBody(required = true, content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = UpdateLeadRequest.class), examples = @ExampleObject(name = "Follow-up", value = """
            {"name": "Hof Maier GbR", "street": "Hauptstraße 1", "postalCode": "4600", "city": "Wels",
             "latitude": 48.16, "longitude": 14.03,
             "contact": {"name": "Josef Maier", "role": "Betriebsleiter", "phone": "+43 664 1234567",
                         "email": "maier@example.at"},
             "followUpOn": "2026-12-10", "followUpNote": "Angebot 8R 410 besprechen"}""")))
    @APIResponse(responseCode = "200", description = "Geändert", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = LeadDto.class)))
    @APIResponse(responseCode = "400", description = "Ungültige Angaben", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    @APIResponse(responseCode = "404", description = "Kein Lead des eigenen Händlers", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    @APIResponse(responseCode = "409", description = "Schon Kunde, oder Ansprechpartner bei einem Lead ohne Erfassung", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    public LeadDto update(@PathParam("id") long id, UpdateLeadRequest request) {
        Customer customer = findLead(id);
        if (request == null) {
            throw ApiErrors.badRequest("Die Angaben fehlen.");
        }
        request.validate();
        LeadNote note = latestNote(customer);

        customer.name = request.name().strip();
        customer.street = CreateLeadRequest.blankToNull(request.street());
        customer.postalCode = CreateLeadRequest.blankToNull(request.postalCode());
        customer.city = CreateLeadRequest.blankToNull(request.city());
        customer.latitude = request.latitude();
        customer.longitude = request.longitude();
        customer.followUpOn = request.followUpOn();
        customer.followUpNote = CreateLeadRequest.blankToNull(request.followUpNote());

        UpdateLeadRequest.Contact data = request.contact();
        if (data != null) {
            if (note == null) {
                throw ApiErrors.conflict("Der Lead hat keine Erfassung, an die der Ansprechpartner gehört.");
            }
            CustomerContact contact = note.contact;
            if (contact == null) {
                contact = new CustomerContact();
                contact.customer = customer;
                note.contact = contact;
            }
            contact.name = data.name().strip();
            contact.role = CreateLeadRequest.blankToNull(data.role());
            contact.phone = CreateLeadRequest.blankToNull(data.phone());
            contact.email = CreateLeadRequest.blankToNull(data.email());
            contact.persist();
        }

        LOG.infof("Lead %d bearbeitet", customer.id);
        return LeadDto.of(customer, false, note, creatorName(note));
    }

    @PUT
    @Path("/{id}/status")
    @Consumes(MediaType.APPLICATION_JSON)
    @Transactional
    @Operation(summary = "Status eines Leads ändern", description = "LEAD und QUALIFIED können zu jedem anderen Status "
            + "wechseln, LOST nur zurück zu LEAD oder QUALIFIED. CUSTOMER macht den Lead zum Kunden: Er erscheint "
            + "dann in Kundenliste, Karte und Tourplanung und lässt sich hier nicht mehr ändern. Bei LOST und "
            + "CUSTOMER wird das Follow-up gelöscht. Derselbe Status noch einmal ändert nichts außer dem Grund.")
    @RequestBody(required = true, content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = LeadStatusRequest.class), examples = {
            @ExampleObject(name = "Qualifizieren", value = "{\"status\": \"QUALIFIED\"}"),
            @ExampleObject(name = "Verloren", value = "{\"status\": \"LOST\", \"lostReason\": \"Kauft beim Mitbewerber\"}"),
            @ExampleObject(name = "Zum Kunden", value = "{\"status\": \"CUSTOMER\"}") }))
    @APIResponse(responseCode = "200", description = "Geändert", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = LeadDto.class)))
    @APIResponse(responseCode = "400", description = "Status fehlt oder Grund ohne LOST", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    @APIResponse(responseCode = "404", description = "Kein Lead des eigenen Händlers", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    @APIResponse(responseCode = "409", description = "Wechsel nicht erlaubt, z. B. schon Kunde oder von LOST direkt zu CUSTOMER", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    public LeadDto changeStatus(@PathParam("id") long id, LeadStatusRequest request) {
        Customer customer = findLead(id);
        if (request == null) {
            throw ApiErrors.badRequest("Die Angaben fehlen.");
        }
        request.validate();
        CustomerStatus next = request.status();

        if (next != customer.status) {
            if (!customer.status.canChangeTo(next)) {
                throw ApiErrors.conflict("Ein Lead mit Status " + customer.status + " kann nicht zu " + next
                        + " wechseln. Verlorene Leads zuerst wieder öffnen.");
            }
            customer.status = next;
            customer.statusChangedAt = OffsetDateTime.now();
        }
        customer.lostReason = next == CustomerStatus.LOST ? CreateLeadRequest.blankToNull(request.lostReason())
                : null;
        if (!next.isOpenLead()) {
            customer.followUpOn = null;
            customer.followUpNote = null;
        }

        LOG.infof("Lead %d hat jetzt Status %s", customer.id, next);
        LeadNote note = latestNote(customer);
        return LeadDto.of(customer, false, note, creatorName(note));
    }

    /** Lead des eigenen Händlers; 404 für fremde und unbekannte, 409 für Bestandskunden. */
    private Customer findLead(long id) {
        Customer customer = Customer.findForDealer(id, user.requireDealerId())
                .orElseThrow(() -> ApiErrors.notFound("Unbekannter Lead: " + id));
        if (customer.status == CustomerStatus.CUSTOMER) {
            throw ApiErrors.conflict("Der Kunde ist kein Lead (mehr). Kunden werden in der Kundenliste bearbeitet.");
        }
        return customer;
    }

    /** Name des Erstellers der Erfassung, null ohne Erfassung oder Mitarbeiter. */
    private static String creatorName(LeadNote note) {
        if (note == null) {
            return null;
        }
        return DealerEmployee.findByKeycloakUserId(note.createdBy).map(e -> e.name).orElse(null);
    }

    private static LeadNote latestNote(Customer customer) {
        List<LeadNote> notes = LeadNote.listForCustomers(List.of(customer.id));
        return notes.isEmpty() ? null : notes.get(0);
    }

    /** Ergänzt beim bestehenden Kunden nur, was noch fehlt; vorhandene Daten bleiben unverändert. */
    private static void fillMissing(Customer customer, CreateLeadRequest request) {
        CreateLeadRequest.Contact data = request.contact();
        if (customer.street == null && customer.postalCode == null && customer.city == null) {
            customer.street = CreateLeadRequest.blankToNull(data.street());
            customer.postalCode = CreateLeadRequest.blankToNull(data.postalCode());
            customer.city = CreateLeadRequest.blankToNull(data.city());
        }
        if (customer.latitude == null && customer.longitude == null) {
            customer.latitude = request.latitude();
            customer.longitude = request.longitude();
        }
    }
}
