package de.thi.terramax.crm;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import de.thi.terramax.crm.SyntheticCrmGenerator.Activity;
import de.thi.terramax.crm.SyntheticCrmGenerator.Profile;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

/**
 * Erzeugen der synthetischen CRM-Daten ohne Datenbank.
 */
class SyntheticCrmGeneratorTest {

    private static final List<Profile> PROFILES = IntStream.range(0, 500)
            .mapToObj(i -> SyntheticCrmGenerator.generate(128, "CRM-" + i)).toList();

    @Test
    void sameSeedAndCustomerGiveSameData() {
        assertEquals(SyntheticCrmGenerator.generate(128, "MOCK-001"), SyntheticCrmGenerator.generate(128, "MOCK-001"));
        assertNotEquals(SyntheticCrmGenerator.generate(128, "MOCK-001"),
                SyntheticCrmGenerator.generate(129, "MOCK-001"));
    }

    @Test
    void everyCustomerHasAtLeastOneContactWithinHistory() {
        for (Profile p : PROFILES) {
            assertFalse(p.activities().isEmpty());
            assertTrue(p.activities().stream().anyMatch(a -> a.type() == CrmActivityType.KONTAKT));
            for (Activity a : p.activities()) {
                assertTrue(a.daysAgo() >= 2 && a.daysAgo() <= SyntheticCrmGenerator.HISTORY_DAYS, a.toString());
            }
        }
    }

    @Test
    void activitiesAreOldestFirstAndLastOneIsAContact() {
        for (Profile p : PROFILES) {
            List<Integer> days = p.activities().stream().map(Activity::daysAgo).toList();
            List<Integer> sorted = new ArrayList<>(days);
            sorted.sort((a, b) -> b - a);
            assertEquals(sorted, days);
            int newest = days.get(days.size() - 1);
            assertTrue(newest <= SyntheticCrmGenerator.MAX_DAYS_SINCE_LAST_CONTACT);
            assertTrue(p.activities().stream()
                    .anyMatch(a -> a.type() == CrmActivityType.KONTAKT && a.daysAgo() == newest));
        }
    }

    @Test
    void offerFromStageAngebotAndNoneBefore() {
        for (Profile p : PROFILES) {
            boolean hasOffer = p.activities().stream().anyMatch(a -> a.type() == CrmActivityType.ANGEBOT);
            assertEquals(p.funnelStage().isAtLeast(FunnelStage.ANGEBOT), hasOffer, p.toString());
        }
    }

    @Test
    void lostCustomersHaveLowInterest() {
        PROFILES.stream().filter(p -> p.funnelStage() == FunnelStage.VERLOREN)
                .forEach(p -> assertEquals(PurchaseInterest.NIEDRIG, p.purchaseInterest()));
    }

    @Test
    void allStagesAndInterestsOccur() {
        Set<FunnelStage> stages = EnumSet.noneOf(FunnelStage.class);
        Set<PurchaseInterest> interests = EnumSet.noneOf(PurchaseInterest.class);
        PROFILES.forEach(p -> {
            stages.add(p.funnelStage());
            interests.add(p.purchaseInterest());
        });
        assertEquals(EnumSet.allOf(FunnelStage.class), stages);
        assertEquals(EnumSet.allOf(PurchaseInterest.class), interests);
    }
}
