package de.thi.terramax.mapview;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Gespeicherte Kartenansicht (#188). {@link #config} ist das JSON-Objekt des Frontends (Layer, Filter, Ausschnitt), der
 * Service prüft nur, dass es ein Objekt ist, und speichert es unverändert.
 */
@Entity
@Table(name = "map_view")
public class MapView extends PanacheEntityBase {

    /** Liste: zuerst empfohlene, dann nach Name (ohne Groß- und Kleinschreibung), bei Gleichstand älteste zuerst. */
    static final Comparator<MapView> ORDER = Comparator.comparing((MapView v) -> !v.recommended)
            .thenComparing(v -> v.name, String.CASE_INSENSITIVE_ORDER).thenComparing(v -> v.id);

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "dealer_id", nullable = false, updatable = false)
    public String dealerId;

    /** Claim {@code sub} des Erstellers. */
    @Column(name = "owner_sub", nullable = false, updatable = false)
    public String ownerSub;

    /** Anzeigename des Erstellers beim Speichern. */
    @Column(name = "owner_name")
    public String ownerName;

    @Column(name = "name", nullable = false)
    public String name;

    @Column(name = "description")
    public String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "visibility", nullable = false)
    public MapViewVisibility visibility;

    @Column(name = "recommended", nullable = false)
    public boolean recommended;

    /** JSON-Objekt als Text; jsonb in der Datenbank. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "config", nullable = false)
    public String config;

    @Column(name = "created_at", nullable = false, updatable = false)
    public OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    public OffsetDateTime updatedAt;

    @PrePersist
    void onCreate() {
        OffsetDateTime now = now();
        createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = now();
    }

    /** Auf Mikrosekunden gekürzt wie in PostgreSQL, damit Antworten vor und nach dem Lesen gleich sind. */
    private static OffsetDateTime now() {
        return OffsetDateTime.now().truncatedTo(ChronoUnit.MICROS);
    }

    /** Eigene Ansichten und die mit dem Händler geteilten, empfohlene zuerst. */
    static List<MapView> listVisible(String dealerId, String sub) {
        return MapView.<MapView> list("dealerId = ?1 and (ownerSub = ?2 or visibility = ?3)", dealerId, sub,
                MapViewVisibility.DEALER).stream().sorted(ORDER).toList();
    }

    /** Eine Ansicht, wenn der Nutzer sie sehen darf (eigene oder mit seinem Händler geteilt). */
    static Optional<MapView> findVisible(long id, String dealerId, String sub) {
        return MapView.<MapView> find("id = ?1 and dealerId = ?2 and (ownerSub = ?3 or visibility = ?4)", id, dealerId,
                sub, MapViewVisibility.DEALER).firstResultOptional();
    }

    /** Eine eigene Ansicht beim Händler aus dem Token. */
    static Optional<MapView> findOwn(long id, String dealerId, String sub) {
        return MapView.<MapView> find("id = ?1 and dealerId = ?2 and ownerSub = ?3", id, dealerId, sub)
                .firstResultOptional();
    }

    /**
     * true, wenn der Besitzer schon eine andere Ansicht mit diesem Namen hat, ohne Groß- und Kleinschreibung wie der
     * Unique-Index uk_map_view_owner_name. {@code exceptId} nimmt die eigene Ansicht beim Umbenennen aus, damit „Nord“
     * zu „NORD“ erlaubt ist.
     */
    static boolean nameTaken(String sub, String name, Long exceptId) {
        return exceptId == null ? count("ownerSub = ?1 and lower(name) = lower(?2)", sub, name) > 0
                : count("ownerSub = ?1 and lower(name) = lower(?2) and id <> ?3", sub, name, exceptId) > 0;
    }
}
