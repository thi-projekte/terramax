package de.thi.terramax.customer;

import java.util.Set;

/**
 * Status eines Kunden. Die Namen stehen so in der Datenbank ({@code customer.status}) und in der API.
 * <ul>
 * <li>{@link #CUSTOMER}: Bestandskunde; erscheint in der Kundenliste, auf der Karte und in der Tourplanung</li>
 * <li>{@link #LEAD}: schnell erfasster Interessent (z. B. Visitenkarte auf einer Messe), noch nicht bewertet</li>
 * <li>{@link #QUALIFIED}: Lead mit echtem Bedarf, wird weiter verfolgt</li>
 * <li>{@link #LOST}: Lead ohne Aussicht; bekommt keine Hinweise mehr, lässt sich wieder öffnen</li>
 * </ul>
 * Leads (alle außer {@code CUSTOMER}) stehen nur unter {@code /leads}, Kundenliste, Karte und der Tourplaner zeigen sie
 * nicht; offene Leads lassen sich aber von Hand zu einer geplanten Tour hinzufügen.
 */
public enum CustomerStatus {

    CUSTOMER, LEAD, QUALIFIED, LOST;

    /** Alle Status eines Leads, auch verlorene. */
    public static final Set<CustomerStatus> LEADS = Set.of(LEAD, QUALIFIED, LOST);

    /** Lead, der noch verfolgt wird. */
    public boolean isOpenLead() {
        return this == LEAD || this == QUALIFIED;
    }

    /** Erlaubte Wechsel über {@code PUT /leads/{id}/status}. Zum Kunden geht es nur von einem offenen Lead aus. */
    public boolean canChangeTo(CustomerStatus next) {
        return switch (this) {
            case LEAD, QUALIFIED -> next != this;
            case LOST -> next == LEAD || next == QUALIFIED;
            case CUSTOMER -> false;
        };
    }
}
