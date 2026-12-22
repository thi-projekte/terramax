package de.thi.terramax.mcp;

import de.thi.terramax.tour.TourSummaryDto;
import io.quarkiverse.mcp.server.ToolCallException;
import io.vertx.core.json.JsonObject;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

class VisitResultsTest {
    @Test
    void recognizesNaturalLanguageWithoutAi() {
        var intent = VisitResultsIntent.parse("Zeige mir die Ergebnisse meiner letzten Besuchstour auf der Karte.");
        assertEquals("visit_results", intent.getString("action"));
        assertFalse(intent.containsKey("tourId"));
        assertEquals(42L, VisitResultsIntent.parse("Zeige Besuchsergebnisse der Tour 42").getLong("tourId"));
        assertNull(VisitResultsIntent.parse("Zeige die Top-Regionen für Weinbau"));
    }

    @Test
    void selectsLatestCompletedVisibleTour() {
        var older = new TourSummaryDto(1L, LocalDate.of(2026, 12, 17), "completed", null, 2);
        var latest = new TourSummaryDto(2L, LocalDate.of(2026, 12, 18), "completed", null, 3);
        var planned = new TourSummaryDto(3L, LocalDate.of(2026, 12, 19), "planned", null, 3);
        assertEquals(2L, TourTools.latestCompletedTour(List.of(planned, older, latest)));
        assertThrows(ToolCallException.class, () -> TourTools.latestCompletedTour(List.of(planned)));
    }

    @Test
    void assistantShowsStoredVisitResultsAndIgnoresUnrelatedOldTourContext() {
        MapAssistantResource assistant = new MapAssistantResource();
        assistant.apiKey = Optional.empty();
        assistant.tourChat = new TourChat();
        assistant.tourChat.tools = new TourTools() {
            @Override
            public String visitResults(Long tourId) {
                assertNull(tourId);
                return """
                        {"tourId":2,"tourDate":"2026-12-18","status":"completed",
                         "customers":[{"customerId":1,"status":"DOKUMENTIERT"}],
                         "overview":{"anzahlDokumentiert":1,"anzahlUebersprungen":0,"anzahlOffen":0}}
                        """;
            }
        };
        JsonObject response = assistant.processWithAi("Zeige die Besuchsergebnisse meiner letzten Tour",
                new JsonObject().put("tourId", 99L));
        assertEquals("visit_results", response.getString("action"));
        assertTrue(response.getJsonObject("data").getBoolean("showRoute"));
        assertTrue(response.getString("message").contains("Dokumentiert: 1"));
    }
}
