package de.thi.terramax.crm;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.ObjectMapper;
import de.thi.terramax.crm.SyntheticCrmGenerator.Activity;
import de.thi.terramax.crm.SyntheticCrmGenerator.Profile;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/**
 * Die mit NVIDIA NeMo Data Designer erzeugte Datei {@code data/synthetic_crm.json} hält dieselben Regeln ein wie
 * {@link SyntheticCrmGenerator}.
 */
class CrmSeedFileTest {

    private static final String FILE = "data/synthetic_crm.json";

    private static final Map<String, Profile> PROFILES = CrmSeedFile.read(new ObjectMapper(), FILE);

    @Test
    void containsEveryMockCustomer() {
        assertEquals(18, PROFILES.size());
        for (int i = 1; i <= 18; i++) {
            assertTrue(PROFILES.containsKey(String.format("MOCK-%03d", i)));
        }
    }

    @Test
    void historyIsWithinOneYearAndFitsTheColumn() {
        PROFILES.forEach((id, p) -> {
            assertFalse(p.activities().isEmpty(), id);
            assertTrue(p.activities().stream().anyMatch(a -> a.type() == CrmActivityType.KONTAKT), id);
            for (Activity a : p.activities()) {
                assertTrue(a.daysAgo() >= 1 && a.daysAgo() <= SyntheticCrmGenerator.HISTORY_DAYS, id);
                assertTrue(a.summary().length() <= 255, id);
            }
        });
    }

    @Test
    void activitiesAreOldestFirst() {
        PROFILES.forEach((id, p) -> {
            List<Integer> days = p.activities().stream().map(Activity::daysAgo).toList();
            List<Integer> sorted = new ArrayList<>(days);
            sorted.sort((a, b) -> b - a);
            assertEquals(sorted, days, id);
        });
    }

    @Test
    void offerFromStageAngebotAndLostCustomersHaveLowInterest() {
        PROFILES.forEach((id, p) -> {
            boolean hasOffer = p.activities().stream().anyMatch(a -> a.type() == CrmActivityType.ANGEBOT);
            assertEquals(p.funnelStage().isAtLeast(FunnelStage.ANGEBOT), hasOffer, id);
            if (p.funnelStage() == FunnelStage.VERLOREN) {
                assertEquals(PurchaseInterest.NIEDRIG, p.purchaseInterest(), id);
            }
        });
    }
}
