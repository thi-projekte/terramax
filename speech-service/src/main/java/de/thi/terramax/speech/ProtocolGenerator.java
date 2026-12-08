package de.thi.terramax.speech;

import java.time.LocalDate;

/**
 * Erstellt aus einem Transkript ein Besuchsprotokoll. Die Resource kennt nur dieses Interface, damit Tests ohne LLM
 * auskommen.
 */
public interface ProtocolGenerator {

    /**
     * @param customer
     *            Name und Ort des besuchten Kunden als Kontext, null wenn unbekannt
     * @param today
     *            Bezugsdatum für relative Angaben wie "nächste Woche"
     *
     * @throws ProtocolGenerationException
     *             wenn das LLM nicht erreichbar ist oder unbrauchbar antwortet
     */
    VisitProtocol generate(String transcript, String customer, LocalDate today);
}
