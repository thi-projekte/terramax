package de.thi.terramax.recommendation;

/** Wo eine Empfehlung landet. */
public enum Placement {

    /** Im Besuchsplan. */
    PLAN,
    /** Nicht im Plan, aber unter „Mehr anzeigen“. */
    ALTERNATIVE,
    /** Ausgeblendet, weil zu schwach bewertet. Wird nur zur Nachvollziehbarkeit gespeichert. */
    HIDDEN
}
