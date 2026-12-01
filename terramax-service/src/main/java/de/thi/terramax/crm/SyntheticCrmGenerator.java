package de.thi.terramax.crm;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Random;

/**
 * Erzeugt erfundene, aber plausible CRM-Daten für einen Kunden (#128): Funnel-Stufe, Kaufinteresse und eine
 * Kontakthistorie der letzten zwölf Monate. Gleicher Startwert und gleiche Kunden-ID ergeben immer dieselben Daten,
 * damit alle im Team und der Server dasselbe sehen.
 * <p>
 * Regeln, damit die Daten zusammenpassen: Ab der Stufe ANGEBOT gibt es ein Angebot, ab VERHANDLUNG meist auch eine
 * Vorführung. Hohes Interesse gibt es vor allem in ANGEBOT und VERHANDLUNG, verlorene Kunden haben niedriges Interesse.
 * Der letzte Kontakt liegt 2 bis 200 Tage zurück, meist eher kurz; gut ein Drittel der Kunden liegt über der Grenze von
 * {@link AttentionRule}.
 */
public final class SyntheticCrmGenerator {

    static final int MAX_DAYS_SINCE_LAST_CONTACT = 200;
    static final int HISTORY_DAYS = 365;

    private static final List<String> CONTACT_SUMMARIES = List.of("Telefonat zur Ernteplanung",
            "Kurzer Besuch am Hof", "Rückruf wegen Wartung", "E-Mail zu Finanzierungsangeboten",
            "Gespräch auf dem Feldtag", "Nachfrage zur Ersatzteillieferung");
    private static final List<String> OFFER_SUMMARIES = List.of("Angebot Traktor 6R 150", "Angebot Mähdrescher S7",
            "Angebot Ballenpresse V451R", "Angebot Lenksystem StarFire", "Angebot Servicevertrag");
    private static final List<String> DEMO_SUMMARIES = List.of("Vorführung 6R auf dem eigenen Feld",
            "Demo Precision Ag im Betrieb", "Probefahrt Teleskoplader", "Vorführung Spritze mit See & Spray");

    /** Ein Eintrag der Kontakthistorie, {@code daysAgo} Tage vor dem Erzeugen. */
    public record Activity(CrmActivityType type, int daysAgo, String summary) {
    }

    /** CRM-Daten eines Kunden; {@code activities} älteste zuerst. */
    public record Profile(FunnelStage funnelStage, PurchaseInterest purchaseInterest, List<Activity> activities) {
    }

    private SyntheticCrmGenerator() {
    }

    /** CRM-Daten für den Kunden mit der externen ID {@code customerKey}. */
    public static Profile generate(long seed, String customerKey) {
        Random random = new Random(seed * 31 + customerKey.hashCode());
        FunnelStage stage = pickStage(random);
        PurchaseInterest interest = pickInterest(random, stage);

        List<Activity> activities = new ArrayList<>();
        // Quadrat der Zufallszahl: die meisten Kunden hatten vor Kurzem Kontakt, wenige vor langer Zeit
        int lastContact = 2 + (int) (Math.pow(random.nextDouble(), 2) * (MAX_DAYS_SINCE_LAST_CONTACT - 1));
        int count = stage == FunnelStage.ERSTKONTAKT ? 1 + random.nextInt(2) : 2 + random.nextInt(5);
        int day = lastContact;
        for (int i = 0; i < count && day <= HISTORY_DAYS; i++) {
            activities.add(new Activity(CrmActivityType.KONTAKT, day, pick(random, CONTACT_SUMMARIES)));
            day += 10 + random.nextInt(50);
        }
        if (stage.isAtLeast(FunnelStage.ANGEBOT)) {
            activities.add(new Activity(CrmActivityType.ANGEBOT, between(random, lastContact, day),
                    pick(random, OFFER_SUMMARIES)));
        }
        if (stage.isAtLeast(FunnelStage.VERHANDLUNG) && random.nextInt(10) < 7) {
            activities.add(new Activity(CrmActivityType.DEMO, between(random, lastContact, day),
                    pick(random, DEMO_SUMMARIES)));
        }
        activities.sort(Comparator.comparingInt(Activity::daysAgo).reversed());
        return new Profile(stage, interest, List.copyOf(activities));
    }

    /** Verteilung der Stufen über alle Kunden, grob wie bei einem Händler mit vielen Bestandskunden. */
    private static FunnelStage pickStage(Random random) {
        int r = random.nextInt(100);
        if (r < 20) {
            return FunnelStage.ERSTKONTAKT;
        } else if (r < 45) {
            return FunnelStage.BEDARF;
        } else if (r < 65) {
            return FunnelStage.ANGEBOT;
        } else if (r < 75) {
            return FunnelStage.VERHANDLUNG;
        } else if (r < 90) {
            return FunnelStage.GEWONNEN;
        }
        return FunnelStage.VERLOREN;
    }

    private static PurchaseInterest pickInterest(Random random, FunnelStage stage) {
        int r = random.nextInt(10);
        return switch (stage) {
            case ANGEBOT, VERHANDLUNG -> r < 6 ? PurchaseInterest.HOCH : PurchaseInterest.MITTEL;
            case BEDARF -> r < 3 ? PurchaseInterest.HOCH : r < 8 ? PurchaseInterest.MITTEL : PurchaseInterest.NIEDRIG;
            case ERSTKONTAKT, GEWONNEN -> r < 5 ? PurchaseInterest.MITTEL : PurchaseInterest.NIEDRIG;
            case VERLOREN -> PurchaseInterest.NIEDRIG;
        };
    }

    /**
     * Ein Tag zwischen {@code from} (einschließlich) und {@code to} (ausschließlich), höchstens {@link #HISTORY_DAYS}.
     */
    private static int between(Random random, int from, int to) {
        int upper = Math.min(to, HISTORY_DAYS + 1);
        return upper <= from ? from : from + random.nextInt(upper - from);
    }

    private static String pick(Random random, List<String> values) {
        return values.get(random.nextInt(values.size()));
    }
}
