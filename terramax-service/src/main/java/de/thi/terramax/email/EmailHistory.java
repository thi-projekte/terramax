package de.thi.terramax.email;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@Table(name = "email_history")
public class EmailHistory extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "customer_id")
    public Long customerId;

    @Column(name = "outlook_correlation_id")
    public String outlookCorrelationId;

    @Column(name = "customer_name", columnDefinition = "text")
    public String customerName;

    @Column(name = "dealer_id", columnDefinition = "text")
    public String dealerId;

    @Column(name = "sender_user_id", columnDefinition = "text")
    public String senderUserId;

    @Column(name = "sender_name", columnDefinition = "text")
    public String senderName;

    @Column(name = "sender_email", columnDefinition = "text")
    public String senderEmail;

    @Column(columnDefinition = "text")
    public String recipient;

    @Column(columnDefinition = "text")
    public String subject;

    @Column(columnDefinition = "text")
    public String body;

    @Column(name = "attachment_name", columnDefinition = "text")
    public String attachmentName;

    @Column(name = "created_at")
    public OffsetDateTime createdAt;

    @Column(name = "accepted_at")
    public OffsetDateTime acceptedAt;

    @Column(name = "graph_status")
    public Integer graphStatus;

    @Column(length = 20)
    public String status;
}
