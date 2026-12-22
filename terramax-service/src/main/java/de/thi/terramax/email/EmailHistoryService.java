package de.thi.terramax.email;

import de.thi.terramax.customer.Customer;
import de.thi.terramax.common.ApiErrors;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

@ApplicationScoped
public class EmailHistoryService {

    @Transactional
    public void validateCustomer(Long customerId, String dealerId) {
        Customer.findForDealer(customerId, dealerId)
                .orElseThrow(() -> ApiErrors.notFound("Unbekannter Kunde."));
    }

    @Transactional(Transactional.TxType.REQUIRES_NEW)
    public Long begin(
            Long customerId,
            String dealerId,
            String senderUserId,
            String senderName,
            String senderEmail,
            String recipient,
            String subject,
            String body,
            String attachmentName, String correlationId) {

        Customer customer = Customer.findForDealer(customerId, dealerId)
                .orElseThrow(() -> ApiErrors.notFound("Unbekannter Kunde."));

        EmailHistory entry = new EmailHistory();
        entry.customerId = customer.id;
        entry.customerName = customer.name;
        entry.dealerId = dealerId;
        entry.senderUserId = senderUserId;
        entry.senderName = senderName;
        entry.senderEmail = senderEmail;
        entry.recipient = recipient;
        entry.subject = subject;
        entry.body = body;
        entry.attachmentName = attachmentName;
        entry.outlookCorrelationId = correlationId;
        entry.createdAt = OffsetDateTime.now(ZoneOffset.UTC);
        entry.status = "PENDING";

        entry.persistAndFlush();
        return entry.id;
    }

    @Transactional(Transactional.TxType.REQUIRES_NEW)
    public void finish(Long id, String status, Integer graphStatus) {
        EmailHistory entry = EmailHistory.findById(id);

        if (entry == null || !"PENDING".equals(entry.status)) {
            throw new IllegalStateException("Versandeintrag nicht verfügbar.");
        }

        entry.status = status;
        entry.graphStatus = graphStatus;

        if ("ACCEPTED".equals(status)) {
            entry.acceptedAt = OffsetDateTime.now(ZoneOffset.UTC);
        }
    }

    @Transactional
    public EmailHistory forReplies(
            Long id, String dealerId, String sender) {

        EmailHistory entry = EmailHistory.<EmailHistory> find(
                "id = ?1 and dealerId = ?2 and senderUserId = ?3",
                id, dealerId, sender)
                .firstResultOptional()
                .orElseThrow(() -> ApiErrors.notFound("Unbekannte E-Mail."));

        Customer.findForDealer(entry.customerId, dealerId)
                .orElseThrow(() -> ApiErrors.notFound("Unbekannter Kunde."));

        return entry;
    }
}
