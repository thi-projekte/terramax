package de.thi.terramax.crm;

/**
 * Art eines Eintrags in der Kontakthistorie. Die Namen stehen so in der Datenbank ({@code crm_activity.type}) und in
 * der API.
 * <ul>
 * <li>{@link #KONTAKT}: Anruf, Besuch oder E-Mail</li>
 * <li>{@link #ANGEBOT}: Angebot geschickt</li>
 * <li>{@link #DEMO}: Vorführung einer Maschine oder Lösung</li>
 * </ul>
 */
public enum CrmActivityType {

    KONTAKT, ANGEBOT, DEMO
}
