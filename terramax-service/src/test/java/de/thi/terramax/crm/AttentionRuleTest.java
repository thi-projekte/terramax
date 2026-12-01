package de.thi.terramax.crm;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import de.thi.terramax.crm.AttentionRule.Attention;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

/**
 * Kriterium "zu wenig Aufmerksamkeit" ohne Datenbank.
 */
class AttentionRuleTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 11, 28);

    @Test
    void highInterestNeedsContactWithin30Days() {
        CrmStatus status = status(FunnelStage.ANGEBOT, PurchaseInterest.HOCH);

        assertFalse(AttentionRule.evaluate(status, TODAY.minusDays(30), TODAY).needed());

        Attention attention = AttentionRule.evaluate(status, TODAY.minusDays(31), TODAY);
        assertTrue(attention.needed());
        assertEquals(31L, attention.daysSinceLastContact());
        assertEquals("Seit 31 Tagen kein Kontakt bei Kaufinteresse HOCH (Grenze 30 Tage)", attention.reason());
    }

    @Test
    void lowInterestAllowsLongerBreaks() {
        CrmStatus status = status(FunnelStage.BEDARF, PurchaseInterest.NIEDRIG);

        assertFalse(AttentionRule.evaluate(status, TODAY.minusDays(120), TODAY).needed());
        assertTrue(AttentionRule.evaluate(status, TODAY.minusDays(121), TODAY).needed());
    }

    @Test
    void customerWithoutContactNeedsAttention() {
        Attention attention = AttentionRule.evaluate(status(FunnelStage.ERSTKONTAKT, PurchaseInterest.MITTEL), null,
                TODAY);

        assertTrue(attention.needed());
        assertNull(attention.daysSinceLastContact());
        assertEquals("Noch kein Kontakt im CRM", attention.reason());
    }

    @Test
    void lostCustomerNeverNeedsAttention() {
        Attention attention = AttentionRule.evaluate(status(FunnelStage.VERLOREN, PurchaseInterest.HOCH),
                TODAY.minusDays(300), TODAY);

        assertFalse(attention.needed());
        assertNull(attention.reason());
        assertEquals(300L, attention.daysSinceLastContact());
    }

    @Test
    void contactWithoutCrmStatusNeedsNoAttention() {
        assertFalse(AttentionRule.evaluate(null, TODAY.minusDays(300), TODAY).needed());
        assertTrue(AttentionRule.evaluate(null, null, TODAY).needed());
    }

    @Test
    void contactInTheFutureCountsAsToday() {
        assertEquals(0L, AttentionRule.evaluate(null, TODAY.plusDays(2), TODAY).daysSinceLastContact());
    }

    private static CrmStatus status(FunnelStage stage, PurchaseInterest interest) {
        CrmStatus status = new CrmStatus();
        status.funnelStage = stage;
        status.purchaseInterest = interest;
        return status;
    }
}
