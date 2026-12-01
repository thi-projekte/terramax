package de.thi.terramax.recommendation;

/**
 * Konfidenzstufe einer Empfehlung, gleiche Stufen wie im Frontend ({@code Konfidenzstufe} aus #20). Die Stufe ist
 * bewusst kein Rohwert: Die Note des Bewerters steht zusätzlich im API, angezeigt wird die Stufe.
 */
public enum ConfidenceLevel {

    HOCH("hoch"), MITTEL("mittel"), NIEDRIG("niedrig"),
    /** Nicht bewertet, z. B. weil der Bewerter aus ist oder nicht erreichbar war. */
    UNBEKANNT("unbekannt");

    private final String value;

    ConfidenceLevel(String value) {
        this.value = value;
    }

    /** Wert im API und im Frontend. */
    public String value() {
        return value;
    }
}
