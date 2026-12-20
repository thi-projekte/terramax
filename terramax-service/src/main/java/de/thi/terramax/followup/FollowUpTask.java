package de.thi.terramax.followup;

import de.thi.terramax.protocol.VisitorProtocol;
import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.OffsetDateTime;

@Entity
@Table(name = "follow_up_task")
public class FollowUpTask extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "protocol_id", nullable = false)
    public VisitorProtocol protocol;

    @Column(name = "customer_id", nullable = false)
    public Long customerId;

    @Column(name = "customer_name", nullable = false)
    public String customerName;

    @Column(name = "owner_subject", nullable = false)
    public String ownerSubject;

    @Column(nullable = false, length = 500)
    public String title;

    @Column(name = "due_on")
    public LocalDate dueOn;

    @Column(name = "created_at", nullable = false)
    public OffsetDateTime createdAt;

    @Column(name = "completed_at")
    public OffsetDateTime completedAt;
}
