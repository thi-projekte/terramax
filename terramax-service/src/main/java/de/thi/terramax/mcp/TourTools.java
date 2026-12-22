package de.thi.terramax.mcp;

import de.thi.terramax.security.Roles;
import de.thi.terramax.tour.TourResource;
import de.thi.terramax.tour.TourPlanResource;
import de.thi.terramax.tour.TourDto;
import de.thi.terramax.tour.TourSummaryDto;
import de.thi.terramax.recommendation.TourRecommendationResource;
import de.thi.terramax.recommendation.TourRecommendationsDto;
import io.quarkiverse.mcp.server.Tool;
import io.quarkiverse.mcp.server.ToolArg;
import io.quarkiverse.mcp.server.ToolCallException;
import jakarta.annotation.security.RolesAllowed;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import tools.jackson.databind.ObjectMapper;

import java.time.Clock;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

@ApplicationScoped
@RolesAllowed({
        Roles.SALES_PROFESSIONAL,
        Roles.DEALER_PRINCIPAL
})
public class TourTools {

    @Inject
    TourResource tours;

    @Inject
    TourPlanResource planner;

    @Inject
    TourRecommendationResource recommendations;

    @Inject
    ObjectMapper mapper;

    @Inject
    Clock clock;

    @Tool(name = "list_tours", description = "Listet alle sichtbaren Besuchstouren des angemeldeten Benutzers auf.")
    @Transactional
    public String listTours() {
        return json(Map.of("tours", tours.list()));
    }

    @Tool(name = "tour_details", description = "Lädt eine Besuchstour mit Kunden, Besuchsreihenfolge und Status.")
    @Transactional
    public String tourDetails(
            @ToolArg(description = "Tour-ID", required = false) Long tourId) {

        return json(tours.get(resolveTour(tourId)));
    }

    @Tool(name = "visit_results", description = "Zeigt die Besuchsergebnisse einer sichtbaren Tour mit Koordinaten, Status und Protokoll-IDs. Ohne ID: letzte abgeschlossene Tour.")
    @Transactional
    public String visitResults(
            @ToolArg(description = "Tour-ID", required = false) Long tourId) {
        long id = tourId != null ? tourId : latestCompletedTour(tours.list());
        TourDto tour = tours.get(id);
        return json(Map.of(
                "tourId", tour.id(),
                "tourDate", tour.tourDate(),
                "status", tour.status(),
                "customers", tour.customers(),
                "overview", tours.overview(id)));
    }

    static long latestCompletedTour(List<TourSummaryDto> visible) {
        return visible.stream()
                .filter(t -> "completed".equals(t.status()))
                .max(Comparator.comparing(TourSummaryDto::tourDate)
                        .thenComparing(TourSummaryDto::id))
                .orElseThrow(() -> new ToolCallException(
                        "Keine abgeschlossene sichtbare Tour. Bitte Tour-ID angeben."))
                .id();
    }

    @Tool(name = "next_visit", description = "Ermittelt den nächsten offenen Besuch in der bestehenden Tourreihenfolge.")
    @Transactional
    public String nextVisit(
            @ToolArg(description = "Tour-ID", required = false) Long tourId) {

        TourDto tour = tours.get(resolveTour(tourId));
        List<TourDto.Stop> remaining = remainingStops(tour);

        Map<String, Object> result = new LinkedHashMap<>();

        result.put("tourId", tour.id());
        result.put("status", tour.status());
        result.put("remaining", remaining);
        result.put("next", remaining.isEmpty()
                ? null
                : remaining.getFirst());

        result.put("note",
                "Bestehende Besuchsreihenfolge. Keine neue Straßenroute berechnet.");

        return json(result);
    }

    @Tool(name = "recommend_visits", description = "Lädt gespeicherte Besuchsempfehlungen, Prioritätsränge, Begründungen und Alternativen.")
    @Transactional
    public String recommendVisits(
            @ToolArg(description = "Tour-ID", required = false) Long tourId) {

        TourDto tour = tours.get(resolveTour(tourId));

        var openIds = remainingStops(tour).stream()
                .map(TourDto.Stop::customerId)
                .collect(Collectors.toSet());

        TourRecommendationsDto data = recommendations.get(tour.id());

        var ranked = data.visits().stream()
                .filter(r -> openIds.contains(r.customerId()))
                .sorted(Comparator.comparingInt(
                        TourRecommendationsDto.Recommendation::rank))
                .toList();

        var existingIds = tour.customers().stream()
                .map(TourDto.Stop::customerId)
                .collect(Collectors.toSet());

        var alternatives = data.alternatives().stream()
                .filter(r -> !existingIds.contains(r.customerId()))
                .toList();

        return json(Map.of(
                "tourId", tour.id(),
                "hasPlan", data.planId() != null,
                "judged", data.judged(),
                "recommendations", ranked,
                "alternatives", active(tour.status())
                        ? alternatives
                        : List.of(),
                "note",
                "Gespeicherte Empfehlungen. Priorität und Fahrreihenfolge sind unterschiedlich."));
    }

    @Tool(name = "plan_tour", description = "Erstellt einen unverbindlichen Besuchsplan für einen Tag. Legt keine Tour an.")
    @RolesAllowed(Roles.SALES_PROFESSIONAL)
    public String planTour(
            @ToolArg(description = "Datum YYYY-MM-DD", required = false) String date,

            @ToolArg(description = "Anzahl Kunden zwischen 2 und 10", required = false) Integer maxVisits) {

        return json(Map.of(
                "plan", planner.plan(date, maxVisits),
                "note",
                "Unverbindlicher Tourenvorschlag. Entfernungen sind Luftlinien, keine Straßenkilometer."));
    }

    @Tool(name = "preview_cancellation", description = "Zeigt die verbleibenden offenen Halte ohne einen abgesagten Kunden. Verändert die Tour nicht.")
    @Transactional
    public String previewCancellation(
            @ToolArg(description = "Tour-ID", required = false) Long tourId,

            @ToolArg(description = "Eindeutige Kunden-ID des abgesagten Besuchs") long customerId) {

        TourDto tour = tours.get(resolveTour(tourId));

        List<TourDto.Stop> open = remainingStops(tour);

        TourDto.Stop cancelled = open.stream()
                .filter(s -> Objects.equals(s.customerId(), customerId))
                .findFirst()
                .orElseThrow(() -> new ToolCallException(
                        "Der Kunde ist kein offener Halt dieser Tour."));

        List<TourDto.Stop> remaining = open.stream()
                .filter(s -> !Objects.equals(s.customerId(), customerId))
                .toList();

        Map<String, Object> result = new LinkedHashMap<>();

        result.put("tourId", tour.id());
        result.put("excludedCustomer", cancelled);
        result.put("remaining", remaining);
        result.put("next", remaining.isEmpty()
                ? null
                : remaining.getFirst());
        result.put("saved", false);
        result.put("note",
                "Nur Vorschlag. Die Tour wurde nicht verändert. Keine Straßenroute neu berechnet.");

        return json(result);
    }

    static boolean active(String status) {
        return "planned".equals(status)
                || "in_progress".equals(status);
    }

    static List<TourDto.Stop> remainingStops(TourDto tour) {
        if (!active(tour.status())) {
            return List.of();
        }

        return tour.customers().stream()
                .filter(s -> "OFFEN".equals(s.status()))
                .sorted(Comparator.comparingInt(TourDto.Stop::position))
                .toList();
    }

    private long resolveTour(Long tourId) {
        if (tourId != null) {
            return tourId;
        }

        List<TourSummaryDto> visible = tours.list();

        List<TourSummaryDto> running = visible.stream()
                .filter(t -> "in_progress".equals(t.status()))
                .toList();

        if (running.size() == 1) {
            return running.getFirst().id();
        }

        if (running.size() > 1) {
            throw new ToolCallException(
                    "Mehrere laufende Touren. Bitte Tour-ID angeben.");
        }

        List<TourSummaryDto> today = visible.stream()
                .filter(t -> "planned".equals(t.status()))
                .filter(t -> LocalDate.now(clock).equals(t.tourDate()))
                .toList();

        if (today.size() == 1) {
            return today.getFirst().id();
        }

        throw new ToolCallException(
                "Keine eindeutige heutige Tour. Bitte list_tours verwenden und eine Tour auswählen.");
    }

    private String json(Object result) {
        return mapper.writeValueAsString(result);
    }
}
