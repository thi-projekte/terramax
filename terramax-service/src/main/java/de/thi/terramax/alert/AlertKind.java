package de.thi.terramax.alert;

/**
 * Anlass eines Wochen-Hinweises. Die Reihenfolge ist die Wichtigkeit: Hat ein Kunde mehrere Anlässe, zählt der erste.
 */
public enum AlertKind {

    /** Im Besuchsprotokoll vereinbarter Folgetermin, fällig in dieser Woche oder überfällig. */
    FOLLOW_UP("follow_up", "Folgetermin", "Besuchsprotokoll"),
    /** Halt einer Tour der letzten Woche wurde übersprungen und seitdem nicht nachgeholt. */
    SKIPPED_VISIT("skipped_visit", "Übersprungener Besuch", "Besuchstour"),
    /** Lead aus der Schnellerfassung der letzten Woche, noch nicht besucht. */
    NEW_LEAD("new_lead", "Neuer Lead", "Schnellerfassung"),
    /** Kunde lange oder noch nie besucht. */
    LONG_UNVISITED("long_unvisited", "Lange nicht besucht", "Besuchshistorie");

    private final String value;
    private final String label;
    private final String source;

    AlertKind(String value, String label, String source) {
        this.value = value;
        this.label = label;
        this.source = source;
    }

    /** Wert im API. */
    public String value() {
        return value;
    }

    /** Bezeichnung für Menschen, auch in den Fakten für den Bewerter. */
    public String label() {
        return label;
    }

    /** Datenquelle, aus der der Hinweis stammt (Anzeige „Quelle“ in der Glocke, vgl. #20). */
    public String source() {
        return source;
    }
}
