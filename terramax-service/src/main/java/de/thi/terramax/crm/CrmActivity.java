package de.thi.terramax.crm;

import de.thi.terramax.customer.Customer;
import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import io.quarkus.panache.common.Sort;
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
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * Eintrag in der Kontakthistorie eines Kunden: Kontakt, Angebot oder Vorführung.
 */
@Entity
@Table(name = "crm_activity")
public class CrmActivity extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    public Customer customer;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false)
    public CrmActivityType type;

    @Column(name = "occurred_at", nullable = false)
    public OffsetDateTime occurredAt;

    @Column(name = "summary")
    public String summary;

    /** {@code true}, wenn von {@link CrmSeedImporter} erzeugt und nicht aus einem echten CRM. */
    @Column(name = "synthetic", nullable = false)
    public boolean synthetic;

    /** Kontakthistorie eines Kunden, neueste zuerst. */
    public static List<CrmActivity> listByCustomer(long customerId) {
        return list("customer.id", Sort.descending("occurredAt").and("id", Sort.Direction.Descending), customerId);
    }
}
