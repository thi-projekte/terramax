package de.thi.terramax.crm;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/**
 * Kriterium "zu wenig Aufmerksamkeit" aus dem CRM (#128, genutzt von #139): Ein Kunde braucht Aufmerksamkeit, wenn der
 * letzte Kontakt länger her ist, als sein Kaufinteresse erlaubt ({@link PurchaseInterest#maxDaysWithoutContact()}),
 * oder wenn es noch gar keinen Kontakt gibt. Verlorene Kunden ({@link FunnelStage#VERLOREN}) brauchen keine.
 */
public final class AttentionRule {

    private AttentionRule() {
    }

    /**
     * Ergebnis der Prüfung. {@code reason} ist die Begründung für die Anzeige und {@code null}, wenn keine
     * Aufmerksamkeit nötig ist; {@code daysSinceLastContact} ist {@code null}, wenn es keinen Kontakt gibt.
     */
    public record Attention(boolean needed, String reason, Long daysSinceLastContact) {
    }

    /**
     * Prüft einen Kunden. {@code status} ist sein Stand im CRM und {@code lastContact} der Tag des letzten Eintrags der
     * Kontakthistorie; beide sind {@code null}, wenn es keinen gibt.
     */
    public static Attention evaluate(CrmStatus status, LocalDate lastContact, LocalDate today) {
        Long days = lastContact == null ? null : Math.max(0, ChronoUnit.DAYS.between(lastContact, today));
        if (status != null && status.funnelStage == FunnelStage.VERLOREN) {
            return new Attention(false, null, days);
        }
        if (days == null) {
            return new Attention(true, "Noch kein Kontakt im CRM", null);
        }
        if (status == null) {
            return new Attention(false, null, days);
        }
        int max = status.purchaseInterest.maxDaysWithoutContact();
        if (days > max) {
            return new Attention(true, "Seit " + days + " Tagen kein Kontakt bei Kaufinteresse "
                    + status.purchaseInterest + " (Grenze " + max + " Tage)", days);
        }
        return new Attention(false, null, days);
    }
}
