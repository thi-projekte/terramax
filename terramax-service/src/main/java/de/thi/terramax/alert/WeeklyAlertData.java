package de.thi.terramax.alert;

import de.thi.terramax.alert.WeeklyAlertRules.CustomerInfo;
import de.thi.terramax.alert.WeeklyAlertRules.FollowUp;
import de.thi.terramax.alert.WeeklyAlertRules.Inputs;
import de.thi.terramax.alert.WeeklyAlertRules.LeadCapture;
import de.thi.terramax.alert.WeeklyAlertRules.SkippedStop;
import de.thi.terramax.common.ClockProducer;
import de.thi.terramax.customer.Customer;
import de.thi.terramax.customer.CustomerStatus;
import de.thi.terramax.lead.LeadNote;
import de.thi.terramax.protocol.VisitorProtocol;
import de.thi.terramax.tour.LastVisits;
import de.thi.terramax.tour.StopStatus;
import de.thi.terramax.tour.TourCustomer;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Lädt die Daten eines Händlers, die {@link WeeklyAlertRules} braucht. Nur lesend. */
@ApplicationScoped
public class WeeklyAlertData {

    @Inject
    EntityManager em;

    public Inputs load(String dealerId, LocalDate deliveredOn) {
        // Verlorene Leads bekommen keine Hinweise mehr
        List<Customer> all = Customer.list("dealer.id = ?1 and status <> ?2", dealerId, CustomerStatus.LOST);
        List<CustomerInfo> customers = all.stream()
                .map(c -> new CustomerInfo(c.id, c.region, c.segment, c.status.isOpenLead())).toList();

        List<FollowUp> followUps = VisitorProtocol.<VisitorProtocol> list(
                "customer.dealer.id = ?1 and followUpDate is not null and followUpDate >= ?2", dealerId,
                deliveredOn.minusDays(WeeklyAlertRules.FOLLOW_UP_OVERDUE_DAYS)).stream()
                .filter(p -> p.followUpDoneAt == null)
                .map(p -> new FollowUp(p.customer.id, day(p.createdAt), p.followUpDate, p.nextSteps))
                .toList();

        List<SkippedStop> skipped = TourCustomer.<TourCustomer> list(
                "tour.dealer.id = ?1 and status = ?2 and tour.tourDate >= ?3 and tour.tourDate < ?4", dealerId,
                StopStatus.UEBERSPRUNGEN, deliveredOn.minusDays(WeeklyAlertRules.WEEK), deliveredOn).stream()
                .map(s -> new SkippedStop(s.customer.id, s.tour.tourDate, s.skipReason)).toList();

        List<Long> leadIds = all.stream().filter(c -> c.status.isOpenLead()).map(c -> c.id).toList();
        Set<Long> latestSeen = new HashSet<>();
        // neueste Erfassung zuerst; je Lead zählt nur sie
        List<LeadCapture> leads = LeadNote.listForCustomers(leadIds).stream()
                .filter(n -> latestSeen.add(n.customer.id))
                .map(n -> new LeadCapture(n.customer.id, day(n.createdAt), n.source, n.eventName,
                        n.comment))
                .toList();

        return new Inputs(customers, LastVisits.byCustomer(em, dealerId), followUps, skipped, leads);
    }

    /** Kalendertag in Wien, nicht in der Zeitzone, in der die Datenbank den Zeitpunkt liefert (UTC). */
    private static LocalDate day(OffsetDateTime time) {
        return time.atZoneSameInstant(ClockProducer.ZONE).toLocalDate();
    }
}
