package de.thi.terramax.notification;

import tools.jackson.databind.ObjectMapper;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.reactive.messaging.Incoming;
import org.jboss.logging.Logger;
import tools.jackson.core.JacksonException;

/**
 * Liest die Events aus den beiden Kafka-Topics und legt sie als Benachrichtigung beim Empfänger (userid) ab. Events mit
 * {@code audience = "dealer"} gehen zusätzlich an den Händler {@code dealerid}; dort lesen sie dessen Dealer Principals
 * ({@link NotificationResource}).
 */
@ApplicationScoped
public class EventConsumer {

    private static final Logger LOG = Logger.getLogger(EventConsumer.class);

    @Inject
    ObjectMapper mapper;

    @Inject
    NotificationStore store;

    @Inject
    NotificationStream stream;

    @Incoming("process-events")
    public void onProcessEvent(String json) {
        handle(json);
    }

    @Incoming("speech-events")
    public void onSpeechEvent(String json) {
        handle(json);
    }

    @Incoming("alert-events")
    public void onAlertEvent(String json) {
        handle(json);
    }

    void handle(String json) {
        try {
            CloudEvent event = mapper.readValue(json, CloudEvent.class);
            if (event.id() != null && event.forTeam()) {
                // Hinweise der Woche (#191): an das ganze Team, kein einzelner Empfänger
                deliver(NotificationStore.teamKey(event.dealerid()),
                        new Notification(event.id(), event.type(), event.time(), event.subject(), null, event.data()));
                return;
            }
            if (event.id() == null || event.userid() == null) {
                LOG.warn("Event ohne id oder userid übersprungen");
                return;
            }
            Notification notification = new Notification(event.id(), event.type(), event.time(), event.subject(),
                    event.userid(), event.data());
            deliver(event.userid(), notification);
            if (event.forDealer()) {
                deliver(NotificationStore.dealerKey(event.dealerid()), notification);
            }
        } catch (JacksonException e) {
            LOG.warn("Ungültiges Event übersprungen");
        }
    }

    private void deliver(String recipient, Notification notification) {
        if (store.add(recipient, notification)) {
            stream.publish(recipient, notification);
        }
    }
}
