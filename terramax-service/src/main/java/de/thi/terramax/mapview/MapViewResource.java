package de.thi.terramax.mapview;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;
import de.thi.terramax.common.ApiErrors;
import de.thi.terramax.common.ErrorResponse;
import de.thi.terramax.common.TerraMaxApplication;
import de.thi.terramax.dealer.Dealer;
import de.thi.terramax.security.CurrentUser;
import de.thi.terramax.security.Roles;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.persistence.PersistenceException;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.ClientErrorException;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.core.UriInfo;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.enums.SchemaType;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.ExampleObject;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter;
import org.eclipse.microprofile.openapi.annotations.parameters.RequestBody;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.security.SecurityRequirement;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import org.hibernate.exception.ConstraintViolationException;
import org.jboss.logging.Logger;

/**
 * Gespeicherte Kartenansichten (#188): Layer, Filter und Ausschnitt der Karte unter einem Namen speichern, laden,
 * umbenennen, löschen und mit dem eigenen Händler teilen. Ändern und Löschen darf nur der Ersteller; fremde Ansichten,
 * die man nicht sehen darf, ergeben 404 statt 403, damit IDs nichts verraten. Die Konfiguration wird nicht geloggt.
 */
@Path("/map-views")
@RolesAllowed({ Roles.SALES_PROFESSIONAL, Roles.DEALER_PRINCIPAL })
@Produces(MediaType.APPLICATION_JSON)
@Tag(name = "Kartenansichten")
@SecurityRequirement(name = TerraMaxApplication.BEARER_SCHEME)
@APIResponse(responseCode = "401", description = "Kein oder ungültiger Token")
@APIResponse(responseCode = "403", description = "Keine passende Rolle, kein dealer_id oder sub im Token", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
public class MapViewResource {

    private static final Logger LOG = Logger.getLogger(MapViewResource.class);

    /** Unique-Index (owner_sub, lower(name)) aus V10__map_view.sql. */
    static final String UNIQUE_NAME_CONSTRAINT = "uk_map_view_owner_name";

    private static final String EXAMPLE = """
            {"id": 7, "name": "Abdeckung Gebiet Nord", "description": "Vertriebsgebiete, Kunden und Fahrzeit 60 Min.",
             "visibility": "DEALER", "recommended": true, "own": true, "ownerName": "Dana Dealer",
             "config": {"version": 1, "layers": {"territories": true, "customers": true, "isochrones": true},
                        "analysis": null, "camera": {"center": [14.3, 48.2], "zoom": 8.5, "bearing": 0, "pitch": 0}},
             "createdAt": "2026-12-14T10:15:00+01:00", "updatedAt": "2026-12-14T10:15:00+01:00"}""";

    @Inject
    CurrentUser user;

    @Inject
    ObjectMapper mapper;

    @GET
    @Operation(summary = "Kartenansichten auflisten", description = "Eigene Ansichten und die mit dem eigenen Händler "
            + "geteilten (visibility DEALER). Vom Händler empfohlene zuerst, dann nach Name.")
    @APIResponse(responseCode = "200", description = "Ansichten", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(type = SchemaType.ARRAY, implementation = MapViewDto.class)))
    public List<MapViewDto> list() {
        String dealerId = user.requireDealerId();
        String sub = user.requireSubject();
        return MapView.listVisible(dealerId, sub).stream().map(v -> toDto(v, sub)).toList();
    }

    @GET
    @Path("/{id}")
    @Operation(summary = "Kartenansicht laden")
    @APIResponse(responseCode = "200", description = "Ansicht", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = MapViewDto.class), examples = @ExampleObject(name = "Empfohlen", value = EXAMPLE)))
    @APIResponse(responseCode = "404", description = "Unbekannt, oder weder eigene noch mit dem Händler geteilt", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    public MapViewDto get(@Parameter(description = "ID der Ansicht", example = "7") @PathParam("id") long id) {
        String dealerId = user.requireDealerId();
        String sub = user.requireSubject();
        return MapView.findVisible(id, dealerId, sub).map(v -> toDto(v, sub)).orElseThrow(() -> notFound(id));
    }

    @POST
    @Consumes(MediaType.APPLICATION_JSON)
    @Transactional
    @Operation(summary = "Kartenansicht speichern", description = "Ohne visibility privat. recommended darf nur ein "
            + "Dealer Principal setzen, und nur zusammen mit visibility DEALER. Der Name ist je Nutzer eindeutig, "
            + "ohne Groß- und Kleinschreibung.")
    @RequestBody(required = true, content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = CreateMapViewRequest.class), examples = @ExampleObject(name = "Geteilt", value = """
            {"name": "Abdeckung Gebiet Nord", "description": "Vertriebsgebiete, Kunden und Fahrzeit 60 Min.",
             "visibility": "DEALER",
             "config": {"version": 1, "layers": {"territories": true, "customers": true, "isochrones": true},
                        "analysis": null, "camera": {"center": [14.3, 48.2], "zoom": 8.5, "bearing": 0, "pitch": 0}}}""")))
    @APIResponse(responseCode = "201", description = "Gespeichert, Header Location zeigt auf die Ansicht", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = MapViewDto.class)))
    @APIResponse(responseCode = "400", description = "Ungültige Angaben", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    @APIResponse(responseCode = "404", description = "Händler noch nicht angelegt", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    @APIResponse(responseCode = "409", description = "Der Nutzer hat schon eine Ansicht mit diesem Namen", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    public Response create(CreateMapViewRequest request, @Context UriInfo uriInfo) {
        MapViewDto saved = createView(request);
        return Response.created(uriInfo.getAbsolutePathBuilder()
                .path(String.valueOf(saved.id())).build())
                .entity(saved).build();
    }

    @Transactional
    public MapViewDto createView(CreateMapViewRequest request) {
        String dealerId = user.requireDealerId();
        String sub = user.requireSubject();
        if (request == null) {
            throw ApiErrors.badRequest("Die Angaben fehlen.");
        }
        MapView view = new MapView();
        view.name = MapViewInput.name(request.name());
        view.description = MapViewInput.description(request.description());
        view.visibility = request.visibility() == null ? MapViewVisibility.PRIVATE
                : MapViewVisibility.parse(request.visibility());
        view.config = MapViewInput.config(mapper, request.config());
        view.recommended = recommended(request.recommended(), view.visibility, false);
        if (Dealer.findById(dealerId) == null) {
            throw ApiErrors.notFound("Unbekannter Händler: " + dealerId);
        }
        requireFreeName(sub, view.name, null);
        view.dealerId = dealerId;
        view.ownerSub = sub;
        view.ownerName = user.displayName();
        saveChecked(view, view::persistAndFlush);

        LOG.infof("Kartenansicht %d gespeichert (%s, empfohlen: %s)", view.id, view.visibility, view.recommended);
        return toDto(view, sub);
    }

    @PUT
    @Path("/{id}")
    @Consumes(MediaType.APPLICATION_JSON)
    @Transactional
    @Operation(summary = "Kartenansicht ändern", description = "Nur der Ersteller. Nicht angegebene Felder bleiben; zum "
            + "Umbenennen reicht der Name. visibility PRIVATE setzt recommended zurück.")
    @RequestBody(required = true, content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = UpdateMapViewRequest.class), examples = @ExampleObject(name = "Umbenennen", value = """
            {"name": "Abdeckung Gebiet Nord (Herbst)"}""")))
    @APIResponse(responseCode = "200", description = "Geändert", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = MapViewDto.class)))
    @APIResponse(responseCode = "400", description = "Ungültige Angaben", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    @APIResponse(responseCode = "404", description = "Unbekannt oder nicht die eigene Ansicht", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    @APIResponse(responseCode = "409", description = "Der Nutzer hat schon eine andere Ansicht mit diesem Namen", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    public MapViewDto update(@Parameter(description = "ID der Ansicht", example = "7") @PathParam("id") long id,
            UpdateMapViewRequest request) {
        String dealerId = user.requireDealerId();
        String sub = user.requireSubject();
        if (request == null) {
            throw ApiErrors.badRequest("Die Angaben fehlen.");
        }
        MapView view = MapView.findOwn(id, dealerId, sub).orElseThrow(() -> notFound(id));

        String name = request.name() == null ? view.name : MapViewInput.name(request.name());
        String description = request.description() == null ? view.description
                : MapViewInput.description(request.description());
        MapViewVisibility visibility = request.visibility() == null ? view.visibility
                : MapViewVisibility.parse(request.visibility());
        String config = request.config() == null ? view.config : MapViewInput.config(mapper, request.config());
        boolean recommended = recommended(request.recommended(), visibility, view.recommended);
        requireFreeName(sub, name, view.id);

        view.name = name;
        view.description = description;
        view.visibility = visibility;
        view.config = config;
        view.recommended = recommended;
        // Lambda statt Methodenreferenz: MapView::flush träfe PanacheEntityBase.flush statt der erzeugten Methode
        saveChecked(view, () -> MapView.flush()); // NOSONAR java:S1612
        return toDto(view, sub);
    }

    @DELETE
    @Path("/{id}")
    @Transactional
    @Operation(summary = "Kartenansicht löschen", description = "Nur der Ersteller, auch bei empfohlenen Ansichten.")
    @APIResponse(responseCode = "204", description = "Gelöscht")
    @APIResponse(responseCode = "404", description = "Unbekannt oder nicht die eigene Ansicht", content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = ErrorResponse.class)))
    public Response delete(@Parameter(description = "ID der Ansicht", example = "7") @PathParam("id") long id) {
        String dealerId = user.requireDealerId();
        String sub = user.requireSubject();
        MapView.findOwn(id, dealerId, sub).orElseThrow(() -> notFound(id)).delete();
        return Response.noContent().build();
    }

    /**
     * Neuer Wert von recommended: ohne Angabe der bisherige, außer bei PRIVATE (dann false). true nur für den Dealer
     * Principal (sonst 403) und nur mit DEALER (sonst 400).
     */
    private boolean recommended(Boolean requested, MapViewVisibility visibility, boolean current) {
        if (requested == null) {
            return current && visibility == MapViewVisibility.DEALER;
        }
        if (!requested) {
            return false;
        }
        if (!user.isDealerPrincipal()) {
            throw ApiErrors.forbidden("Nur der Dealer Principal darf Ansichten empfehlen");
        }
        if (visibility != MapViewVisibility.DEALER) {
            throw ApiErrors.badRequest("Empfohlene Ansichten müssen mit dem Händler geteilt sein (visibility DEALER)");
        }
        return true;
    }

    private static void requireFreeName(String sub, String name, Long exceptId) {
        if (MapView.nameTaken(sub, name, exceptId)) {
            throw nameConflict(name);
        }
    }

    private static ClientErrorException nameConflict(String name) {
        return ApiErrors.conflict("Es gibt schon eine Ansicht mit dem Namen „" + name + "“");
    }

    /**
     * Schreibt sofort, damit ein doppelter Name aus einer gleichzeitigen Anfrage desselben Nutzers (die Vorab-Prüfung
     * sah ihn noch nicht) als 409 statt 500 endet. Andere Datenbankfehler gehen unverändert weiter.
     */
    private static void saveChecked(MapView view, Runnable write) {
        try {
            write.run();
        } catch (PersistenceException e) {
            if (isNameConflict(e)) {
                throw nameConflict(view.name);
            }
            throw e;
        }
    }

    /** true, wenn in der Ursachenkette der Unique-Index auf (owner_sub, lower(name)) verletzt ist. */
    static boolean isNameConflict(Throwable error) {
        for (Throwable t = error; t != null; t = t.getCause()) {
            if (t instanceof ConstraintViolationException violation
                    && UNIQUE_NAME_CONSTRAINT.equalsIgnoreCase(violation.getConstraintName())) {
                return true;
            }
        }
        return false;
    }

    private static jakarta.ws.rs.NotFoundException notFound(long id) {
        return ApiErrors.notFound("Unbekannte Kartenansicht: " + id);
    }

    private MapViewDto toDto(MapView view, String sub) {
        return MapViewDto.of(view, sub, readConfig(view.config));
    }

    private ObjectNode readConfig(String json) {
        try {
            JsonNode node = mapper.readTree(json);
            if (node instanceof ObjectNode object) {
                return object;
            }
            throw new IllegalStateException("config ist kein JSON-Objekt");
        } catch (JacksonException e) {
            throw new IllegalStateException("config ist kein gültiges JSON", e);
        }
    }
}
