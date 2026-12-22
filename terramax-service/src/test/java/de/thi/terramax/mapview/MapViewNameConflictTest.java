package de.thi.terramax.mapview;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.persistence.PersistenceException;
import java.sql.SQLException;
import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.Test;

/** Erkennung des Unique-Constraints auf (owner_sub, name), unabhängig von echter Nebenläufigkeit. */
class MapViewNameConflictTest {

    private static ConstraintViolationException violation(String constraint) {
        return new ConstraintViolationException("duplicate key", new SQLException("duplicate key", "23505"),
                constraint);
    }

    @Test
    void recognisesTheConstraintDirectlyAndInTheCauseChain() {
        assertTrue(MapViewResource.isNameConflict(violation("uk_map_view_owner_name")));
        assertTrue(MapViewResource.isNameConflict(violation("UK_MAP_VIEW_OWNER_NAME")));
        assertTrue(MapViewResource
                .isNameConflict(new PersistenceException("flush", violation(MapViewResource.UNIQUE_NAME_CONSTRAINT))));
    }

    @Test
    void otherDatabaseErrorsAreNoNameConflict() {
        assertFalse(MapViewResource.isNameConflict(violation("fk_map_view_dealer")));
        assertFalse(MapViewResource.isNameConflict(violation(null)));
        assertFalse(MapViewResource.isNameConflict(new PersistenceException("Verbindung weg")));
        assertFalse(MapViewResource.isNameConflict(null));
    }
}
