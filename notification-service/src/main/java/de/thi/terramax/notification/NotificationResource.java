package de.thi.terramax.notification;

import io.quarkus.security.Authenticated;
import io.quarkus.security.identity.SecurityIdentity;
import io.smallrye.mutiny.Multi;
import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import org.eclipse.microprofile.jwt.JsonWebToken;
import org.jboss.resteasy.reactive.ResponseHeader;
import org.jboss.resteasy.reactive.RestStreamElementType;

import java.time.Instant;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Stream;

/**
 * Liefert die Benachrichtigungen des angemeldeten Benutzers. Nur mit gültigem Bearer-Token erreichbar, sonst 401.
 * <p>
 * Ein Dealer Principal (Rolle {@value #DEALER_PRINCIPAL}, Claim {@code dealer_id}) bekommt zusätzlich die
 * Benachrichtigungen an seinen Händler, z. B. neue Leads seiner Sales Professionals. Was er selbst ausgelöst hat, steht
 * dort nicht noch einmal.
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

    @GET
    @Produces(MediaType.APPLICATION_JSON)
    public List<Notification> list() {
        String sub = jwt.getSubject();
        Stream<Notification> own = store.forUser(sub).stream();
        String dealerKey = dealerKey();
        Stream<Notification> all = dealerKey == null ? own
                : Stream.concat(own, store.forUser(dealerKey).stream().filter(n -> !Objects.equals(n.actor(), sub)));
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
        Multi<Notification> own = stream.forUser(sub);
        String dealerKey = dealerKey();
        if (dealerKey == null) {
            return own;
        }
        Multi<Notification> dealer = stream.forUser(dealerKey).filter(n -> !Objects.equals(n.actor(), sub));
        return Multi.createBy().merging().streams(own, dealer);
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
