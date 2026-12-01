package de.thi.terramax.crm;

/**
 * Stufe eines Kunden im Vertriebs-Funnel, in dieser Reihenfolge. Die Namen stehen so in der Datenbank
 * ({@code crm_status.funnel_stage}) und in der API. {@link #GEWONNEN} und {@link #VERLOREN} sind Endstufen.
 */
public enum FunnelStage {

    ERSTKONTAKT, BEDARF, ANGEBOT, VERHANDLUNG, GEWONNEN, VERLOREN;

    /** {@code true} ab der Stufe {@code other} (Endstufen zählen nicht als weiter). */
    public boolean isAtLeast(FunnelStage other) {
        return this != VERLOREN && ordinal() >= other.ordinal();
    }
}
