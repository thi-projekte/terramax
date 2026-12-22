package de.thi.terramax.email;

import de.thi.terramax.customer.Customer;
import de.thi.terramax.common.ApiErrors;
import de.thi.terramax.security.CurrentUser;
import de.thi.terramax.security.Roles;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import java.time.*;
import java.util.*;

@Path("/email-history")
@RolesAllowed(Roles.SALES_PROFESSIONAL)
@Produces(MediaType.APPLICATION_JSON)
public class EmailHistoryResource {

    @Inject
    CurrentUser user;

    public record CustomerOption(Long id, String name) {
    }

    public record Entry(
            Long id,
            Long customerId,
            String customerName,
            String senderEmail,
            String recipient,
            String subject,
            String body,
            String attachmentName,
            OffsetDateTime createdAt,
            OffsetDateTime acceptedAt,
            String status) {
    }

    @GET
    @Path("/customers")
    @Transactional
    public List<CustomerOption> customers() {
        String dealerId = user.requireDealerId();

        return Customer.<Customer> list("dealer.id = ?1", dealerId)
                .stream()
                .map(c -> new CustomerOption(c.id, c.name))
                .sorted(Comparator.comparing(CustomerOption::name))
                .toList();
    }

    @GET
    @Transactional
    public List<Entry> history(
            @QueryParam("customerId") Long customerId,
            @QueryParam("from") String from,
            @QueryParam("to") String to,
            @QueryParam("offersOnly") boolean offersOnly,
            @DefaultValue("100") @QueryParam("limit") int limit) {

        String dealerId = user.requireDealerId();
        String sender = user.requireSubject();

        Map<String, Object> params = new HashMap<>();
        params.put("dealer", dealerId);
        params.put("sender", sender);

        String query = "dealerId = :dealer and senderUserId = :sender "
                + "and customerId in (select c.id from Customer c where c.dealer.id = :dealer)";

        if (customerId != null) {
            Customer.findForDealer(customerId, dealerId)
                    .orElseThrow(() -> ApiErrors.notFound("Unbekannter Kunde."));

            query += " and customerId = :customer";
            params.put("customer", customerId);
        }

        try {
            ZoneId zone = ZoneId.of("Europe/Vienna");

            if (from != null && !from.isBlank()) {
                query += " and createdAt >= :from";
                params.put("from", LocalDate.parse(from)
                        .atStartOfDay(zone).toOffsetDateTime());
            }

            if (to != null && !to.isBlank()) {
                query += " and createdAt < :to";
                params.put("to", LocalDate.parse(to).plusDays(1)
                        .atStartOfDay(zone).toOffsetDateTime());
            }
        } catch (DateTimeException e) {
            throw ApiErrors.badRequest("Ungültiges Datum.");
        }

        if (offersOnly) {
            query += " and (lower(subject) like '%angebot%' "
                    + "or lower(attachmentName) like '%angebot%')";
        }

        query += " order by createdAt desc, id desc";

        return EmailHistory.<EmailHistory> find(query, params)
                .page(0, Math.max(1, Math.min(101, limit)))
                .list()
                .stream()
                .map(e -> new Entry(
                        e.id, e.customerId, e.customerName,
                        e.senderEmail, e.recipient, e.subject,
                        e.body, e.attachmentName,
                        e.createdAt, e.acceptedAt, e.status))
                .toList();
    }
}
