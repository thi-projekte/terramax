package de.thi.terramax.lead;

import java.util.List;

/**
 * Baut aus Leads eine CSV-Datei, die Excel öffnen und ein CRM importieren kann (Stakeholder-Feedback 24.11.2026).
 * Trennzeichen ist das Semikolon, weil deutsches Excel es erwartet. Das BOM am Anfang sorgt dafür, dass Excel die Datei
 * als UTF-8 liest und Umlaute richtig anzeigt.
 */
final class LeadCsv {

    private static final String BOM = "\uFEFF";
    private static final String HEADER = "Kunden-ID;Name;Status;Quelle;Straße;PLZ;Ort;Ansprechpartner;Rolle;"
            + "Telefon;E-Mail;Messe;Kommentar;Erfasst am";

    private LeadCsv() {
    }

    static String write(List<LeadDto> leads) {
        StringBuilder csv = new StringBuilder(BOM).append(HEADER).append("\r\n");
        for (LeadDto lead : leads) {
            LeadDto.ContactDto c = lead.contact();
            LeadDto.NoteDto n = lead.note();
            csv.append(String.join(";",
                    cell(lead.customerId()), cell(lead.name()), cell(lead.status()), cell(lead.source()),
                    cell(lead.street()), cell(lead.postalCode()), cell(lead.city()),
                    cell(c == null ? null : c.name()), cell(c == null ? null : c.role()),
                    cell(c == null ? null : c.phone()), cell(c == null ? null : c.email()),
                    cell(n == null ? null : n.eventName()), cell(n == null ? null : n.comment()),
                    cell(n == null ? null : n.createdAt())))
                    .append("\r\n");
        }
        return csv.toString();
    }

    /**
     * Ein Feld: leer bei null, sonst escaped, damit Semikolon, Anführungszeichen und Zeilenumbrüche nichts verschieben.
     */
    static String cell(Object value) {
        if (value == null) {
            return "";
        }
        String text = value.toString();
        if (!text.isEmpty() && "=+-@\t\r".indexOf(text.charAt(0)) >= 0) {
            text = "'" + text;
        }
        if (text.contains(";") || text.contains("\"") || text.contains("\n") || text.contains("\r")) {
            text = "\"" + text.replace("\"", "\"\"") + "\"";
        }
        return text;
    }
}
