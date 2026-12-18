package de.thi.terramax.region;

/**
 * Was der Händler selbst über die Umgebung der Region weiß: Anzahl seiner Kunden und offenen Leads sowie der Standorte
 * von Wettbewerb und John Deere im Umkreis der Zellmitte. Nur Anzahlen, keine Namen: Die Werte gehen an das LLM.
 *
 * @param radiusKm
 *            Umkreis um die Zellmitte
 * @param customers
 *            Bestandskunden des Händlers
 * @param openLeads
 *            offene und qualifizierte Leads des Händlers
 * @param lostLeads
 *            verlorene Leads des Händlers (Hinweis auf Wettbewerb oder Preis)
 * @param competitors
 *            Standorte von Händlern anderer Marken
 * @param mixedDealers
 *            Standorte gemischter Händler (mehrere oder unbekannte Marken: Wettbewerb oder Partner)
 * @param johnDeere
 *            John-Deere-Standorte
 */
public record SalesContext(int radiusKm, long customers, long openLeads, long lostLeads, long competitors,
        long mixedDealers, long johnDeere) {
}
