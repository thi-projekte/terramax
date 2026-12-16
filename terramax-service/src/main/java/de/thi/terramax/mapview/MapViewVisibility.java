package de.thi.terramax.mapview;

import de.thi.terramax.common.ApiErrors;
import java.util.Arrays;

/**
 * Wer eine gespeicherte Kartenansicht sieht.
 */
public enum MapViewVisibility {

    /** Nur der Ersteller. */
    PRIVATE,
    /** Alle Nutzer desselben Händlers (lesen); ändern und löschen darf nur der Ersteller. */
    DEALER;

    /**
     * @throws jakarta.ws.rs.BadRequestException
     *             bei einem anderen Wert als PRIVATE oder DEALER
     */
    static MapViewVisibility parse(String value) {
        return Arrays.stream(values()).filter(v -> v.name().equals(value)).findFirst()
                .orElseThrow(() -> ApiErrors.badRequest("visibility muss PRIVATE oder DEALER sein"));
    }
}
