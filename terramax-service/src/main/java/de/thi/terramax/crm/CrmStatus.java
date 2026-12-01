package de.thi.terramax.crm;

import de.thi.terramax.customer.Customer;
import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.util.Optional;

/**
 * Stand eines Kunden im Vertrieb: Funnel-Stufe und Kaufinteresse. Höchstens ein Eintrag je Kunde.
 */
@Entity
@Table(name = "crm_status")
public class CrmStatus extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false, unique = true)
    public Customer customer;

    @Enumerated(EnumType.STRING)
    @Column(name = "funnel_stage", nullable = false)
    public FunnelStage funnelStage;

    @Enumerated(EnumType.STRING)
    @Column(name = "purchase_interest", nullable = false)
    public PurchaseInterest purchaseInterest;

    /** {@code true}, wenn von {@link CrmSeedImporter} erzeugt und nicht aus einem echten CRM. */
    @Column(name = "synthetic", nullable = false)
    public boolean synthetic;

    @Column(name = "updated_at", nullable = false)
    public OffsetDateTime updatedAt;

    @PrePersist
    @PreUpdate
    void touch() {
        updatedAt = OffsetDateTime.now();
    }

    public static Optional<CrmStatus> findByCustomer(long customerId) {
        return find("customer.id", customerId).firstResultOptional();
    }
}
