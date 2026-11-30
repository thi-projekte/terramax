package de.thi.terramax.alert;

import de.thi.terramax.recommendation.BasedOn;
import de.thi.terramax.recommendation.ConfidenceLevel;
import de.thi.terramax.recommendation.Placement;
import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import io.quarkus.panache.common.Sort;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Ein Wochen-Hinweis samt Bewertung. {@link Placement#PLAN} heißt hier: in der Glocke sichtbar. Siehe
 * {@code V8__weekly_alert.sql}.
 */
@Entity
@Table(name = "weekly_alert")
public class WeeklyAlert extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "batch_id", nullable = false, updatable = false)
    public UUID batchId;

    @Column(name = "dealer_id", nullable = false, updatable = false)
    public String dealerId;

    @Column(name = "delivered_on", nullable = false, updatable = false)
    public LocalDate deliveredOn;

    @Column(name = "customer_id", nullable = false, updatable = false)
    public Long customerId;

    @Enumerated(EnumType.STRING)
    @Column(name = "kind", nullable = false)
    public AlertKind kind;

    @Column(name = "rank", nullable = false)
    public int rank;

    @Column(name = "reason", nullable = false)
    public String reason;

    /** Eine Angabe pro Zeile. */
    @Column(name = "based_on")
    public String basedOn;

    @Column(name = "score")
    public Integer score;

    @Column(name = "judge_reason")
    public String judgeReason;

    @Enumerated(EnumType.STRING)
    @Column(name = "confidence", nullable = false)
    public ConfidenceLevel confidence;

    @Enumerated(EnumType.STRING)
    @Column(name = "placement", nullable = false)
    public Placement placement;

    @Column(name = "created_at", nullable = false, updatable = false)
    public OffsetDateTime createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = OffsetDateTime.now();
        }
    }

    /** Grundlage als Liste (gleiches Format wie bei den Empfehlungen zum Besuchsplan). */
    public List<String> basedOnList() {
        return BasedOn.split(basedOn);
    }

    /** Neueste Liste eines Händlers für einen Zustelltag. */
    public static Optional<UUID> latestBatch(String dealerId, LocalDate deliveredOn) {
        return getEntityManager().createQuery("select a.batchId from WeeklyAlert a "
                + "where a.dealerId = :dealer and a.deliveredOn = :date "
                + "group by a.batchId order by max(a.createdAt) desc", UUID.class).setParameter("dealer", dealerId)
                .setParameter("date", deliveredOn).setMaxResults(1).getResultStream().findFirst();
    }

    /** Alle Hinweise einer Liste, nach Rang. */
    public static List<WeeklyAlert> listByBatch(UUID batchId) {
        return list("batchId", Sort.by("rank"), batchId);
    }
}
