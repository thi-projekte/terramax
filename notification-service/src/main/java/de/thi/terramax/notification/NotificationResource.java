package de.thi.terramax.notification;

import io.quarkus.security.Authenticated;
import io.quarkus.security.identity.SecurityIdentity;
import io.smallrye.mutiny.Multi;
import jakarta.inject.Inject;
import jakarta.ws.rs.BadRequestException;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.jwt.JsonWebToken;
import org.jboss.resteasy.reactive.ResponseHeader;
import org.jboss.resteasy.reactive.RestStreamElementType;

import java.time.Instant;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Liefert die Benachrichtigungen des angemeldeten Benutzers. Nur mit gültigem Bearer-Token erreichbar, sonst 401.
 * <p>
 * Ein Dealer Principal (Rolle {@value #DEALER_PRINCIPAL}, Claim {@code dealer_id}) bekommt zusätzlich die
 * Benachrichtigungen an seinen Händler, z. B. neue Leads seiner Sales Professionals. Was er selbst ausgelöst hat, steht
 * dort nicht noch einmal. Alle mit Claim {@code dealer_id} bekommen außerdem die Hinweise der Woche ihres Händlers
 * (#191).
 */
@Path("/notifications")
@Authenticated
public class NotificationResource {

    static final String DEALER_PRINCIPAL = "dealer_principal";

    @Inject
    JsonWebToken jwt;

    @Inject
    SecurityIdentity identity;

    @Inject
    NotificationStore store;

    @Inject
    NotificationStream stream;

    @Inject
    StatusStore statusStore;

    @Inject
    StatusEvents statusEvents;

    /** Höchstzahl IDs je Aufruf („Alle gelesen“ schickt alle sichtbaren auf einmal). */
    static final int MAX_IDS = 500;

    /** Mitteilung mit dem Status des angemeldeten Users (#193). */
    public record NotificationView(String id, String type, Instant time, String subject, String actor,
            Map<String, Object> data, boolean read, boolean archived) {
    }

    /** Neuer Status für eine oder mehrere Mitteilungen; null lässt den Wert unverändert (#193). */
    public record StatusRequest(List<String> ids, Boolean read, Boolean archived) {
    }

    @GET
    @Produces(MediaType.APPLICATION_JSON)
    public List<NotificationView> list() {
        String sub = jwt.getSubject();
        return visible(sub).stream().map(n -> view(sub, n)).toList();
    }

    /**
     * Setzt den Status je User (#193): gelesen/ungelesen, archiviert/zurückgeholt. Nur für Mitteilungen, die der User
     * sieht; andere IDs werden übergangen. Ändert sich nichts, wird auch kein Event geschrieben.
     */
    @POST
    @Path("/status")
    @Consumes(MediaType.APPLICATION_JSON)
    public Response status(StatusRequest request) {
        if (request == null || request.ids() == null || request.ids().isEmpty() || request.ids().size() > MAX_IDS
                || (request.read() == null && request.archived() == null)) {
            throw new BadRequestException("ids (1 bis " + MAX_IDS + ") und read oder archived angeben");
        }
        String sub = jwt.getSubject();
        Set<String> sichtbar = visible(sub).stream().map(Notification::id).collect(Collectors.toSet());
        for (String id : new LinkedHashSet<>(request.ids())) {
            if (!sichtbar.contains(id)) {
                continue; // fremde oder unbekannte Mitteilung: nichts tun
            }
            NotificationStatus alt = statusStore.get(sub, id);
            NotificationStatus neu = alt.with(request.read(), request.archived());
            if (!neu.equals(alt)) {
                statusEvents.publish(sub, id, neu);
            }
        }
        return Response.noContent().build();
    }

    private NotificationView view(String sub, Notification n) {
        NotificationStatus status = statusStore.get(sub, n.id());
        return new NotificationView(n.id(), n.type(), n.time(), n.subject(), n.actor(), n.data(), status.read(),
                status.archived());
    }

    /** Alle Mitteilungen, die der User sehen darf: eigene und, als Dealer Principal, die seines Händlers. */
    private List<Notification> visible(String sub) {
        Stream<Notification> own = store.forUser(sub).stream();
        String dealerKey = dealerKey();
        Stream<Notification> all = dealerKey == null ? own
                : Stream.concat(own, store.forUser(dealerKey).stream().filter(n -> !Objects.equals(n.actor(), sub)));
        String teamKey = teamKey();
        if (teamKey != null) {
            all = Stream.concat(all, store.forUser(teamKey).stream());
        }
        Map<String, Notification> byId = new LinkedHashMap<>();
        all.forEach(n -> byId.putIfAbsent(n.id(), n));
        return byId.values().stream()
                .sorted(Comparator.comparing(Notification::time,
                        Comparator.nullsFirst(Comparator.<Instant> naturalOrder())))
                .toList();
    }

    @GET
    @Path("/stream")
    @Produces(MediaType.SERVER_SENT_EVENTS)
    @RestStreamElementType(MediaType.APPLICATION_JSON)
    // Nginx Proxy Manager puffert Antworten sonst; dann kämen die Ereignisse nicht live an (#190)
    @ResponseHeader(name = "X-Accel-Buffering", value = "no")
    public Multi<Notification> stream() {
        String sub = jwt.getSubject();
        Multi<Notification> all = stream.forUser(sub);
        String dealerKey = dealerKey();
        if (dealerKey != null) {
            all = Multi.createBy().merging().streams(all,
                    stream.forUser(dealerKey).filter(n -> !Objects.equals(n.actor(), sub)));
        }
        String teamKey = teamKey();
        if (teamKey != null) {
            all = Multi.createBy().merging().streams(all, stream.forUser(teamKey));
        }
        return all;
    }

    /** Team des eigenen Händlers: alle mit Claim {@code dealer_id}, Sales und Dealer Principals (#191). */
    private String teamKey() {
        Object dealerId = jwt.getClaim("dealer_id");
        return dealerId == null || dealerId.toString().isBlank() ? null
                : NotificationStore.teamKey(dealerId.toString());
    }

    /** Schlüssel des eigenen Händlers, nur für Dealer Principals mit Claim {@code dealer_id}. */
    private String dealerKey() {
        Object dealerId = jwt.getClaim("dealer_id");
        if (!identity.hasRole(DEALER_PRINCIPAL) || dealerId == null || dealerId.toString().isBlank()) {
            return null;
        }
        return NotificationStore.dealerKey(dealerId.toString());
    }
}
