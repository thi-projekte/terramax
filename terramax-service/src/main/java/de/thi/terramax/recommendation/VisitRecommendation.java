package de.thi.terramax.recommendation;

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
import java.util.UUID;

/**
 * Eine Empfehlung aus einem Besuchsplan samt Bewertung (#131). Siehe {@code V7__visit_recommendation.sql}.
 */
@Entity
@Table(name = "visit_recommendation")
public class VisitRecommendation extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "plan_id", nullable = false, updatable = false)
    public UUID planId;

    @Column(name = "dealer_id", nullable = false, updatable = false)
    public String dealerId;

    @Column(name = "tour_date", nullable = false, updatable = false)
    public LocalDate tourDate;

    @Column(name = "customer_id", nullable = false, updatable = false)
    public Long customerId;

    @Column(name = "rank", nullable = false)
    public int rank;

    @Column(name = "reason")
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

    /** Grundlage als Liste. */
    public List<String> basedOnList() {
        return BasedOn.split(basedOn);
    }

    /** Grundlage als Text, eine Angabe pro Zeile (Zeilenumbrüche innerhalb einer Angabe werden zu Leerzeichen). */
    public static String joinBasedOn(List<String> basedOn) {
        return BasedOn.join(basedOn);
    }

    /**
     * Pläne eines Händlers für einen Tourtag, die bis zum angegebenen Zeitpunkt entstanden sind, neuester zuerst.
     */
    public static List<UUID> planIdsBefore(String dealerId, LocalDate tourDate, OffsetDateTime until, int limit) {
        return getEntityManager().createQuery("select r.planId from VisitRecommendation r "
                + "where r.dealerId = :dealer and r.tourDate = :date and r.createdAt <= :until "
                + "group by r.planId order by max(r.createdAt) desc", UUID.class)
                .setParameter("dealer", dealerId).setParameter("date", tourDate).setParameter("until", until)
                .setMaxResults(limit).getResultList();
    }

    /** Alle Empfehlungen eines Plans, nach Rang. */
    public static List<VisitRecommendation> listByPlan(UUID planId) {
        return list("planId", Sort.by("rank"), planId);
    }
}
