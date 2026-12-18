package de.thi.terramax.region;

import static de.thi.terramax.ai.RegionAssessor.OCCASION_PREFIX;

import de.thi.terramax.ai.RegionAssessor.Occasion;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * Ordnet die Baureihen einer Zelle den Anlässen zu, statt das dem LLM zu überlassen: je Anlass höchstens
 * {@value #PER_OCCASION} Baureihen, die besten nach Produktpotenzial, jede Baureihe nur einmal. Ein Anlass kommt nur
 * vor, wenn die Daten der Zelle ihn tragen; passen alle drei, stehen alle drei da, sonst weniger.
 * <ul>
 * <li>Upsell: Es gibt eigene Kunden (in der Zelle oder im Umkreis), und die Baureihe liegt über der häufigsten
 * Leistungsklasse der Zelle.</li>
 * <li>Ersatz: Die Zelle hat modellierte Traktoren in der Leistungsklasse der Baureihe (auch anderer Marken).</li>
 * <li>Neukunden: Die Zelle hat mehr Betriebe als eigene Kunden in der Nähe, also Betriebe ohne Kundenbeziehung.</li>
 * </ul>
 * Vergeben wird in dieser Reihenfolge (der genaueste Anlass zuerst). Die in der Karte gewählte Baureihe ist immer
 * dabei, beim ersten Anlass, der passt. Die Leistungsklassen je Baureihe sind dieselben wie im Produktmodell des
 * geo-service ({@code product_segment_rules.csv}): 1 bis 40 kW, 2 41 bis 60 kW, 3 61 bis 100 kW, 4 ab 101 kW.
 */
final class ProductOccasionRule {

    static final int PER_OCCASION = 2;

    private static final List<Occasion> ASSIGNMENT_ORDER = List.of(Occasion.UPSELL, Occasion.ERSATZ,
            Occasion.NEUKUNDEN);

    private static final Map<String, int[]> POWER_CLASSES = Map.ofEntries(Map.entry("5E", new int[] { 1, 2 }),
            Map.entry("5EN", new int[] { 2, 3 }), Map.entry("5G", new int[] { 2, 3 }),
            Map.entry("5GF", new int[] { 2, 3 }), Map.entry("5GN", new int[] { 2, 3 }),
            Map.entry("5GV", new int[] { 2, 3 }), Map.entry("5ML", new int[] { 3, 4 }),
            Map.entry("5M", new int[] { 2, 3, 4 }), Map.entry("6M", new int[] { 3, 4 }),
            Map.entry("6R", new int[] { 3, 4 }), Map.entry("7R", new int[] { 4 }), Map.entry("8R", new int[] { 4 }),
            Map.entry("8RT", new int[] { 4 }), Map.entry("8RX", new int[] { 4 }), Map.entry("9R", new int[] { 4 }),
            Map.entry("9RT", new int[] { 4 }), Map.entry("9RX", new int[] { 4 }));

    private static final String[] CLASS_LABELS = { "bis 40 kW", "41 bis 60 kW", "61 bis 100 kW", "ab 101 kW" };
    private static final int[] LOWER_KW = { 0, 41, 61, 101 };
    private static final int[] UPPER_KW = { 40, 60, 100, Integer.MAX_VALUE };

    /**
     * Anlass und Regeltext einer Baureihe.
     *
     * @param text
     *            Text für den Produkt-Fakt, beginnt mit {@link de.thi.terramax.ai.RegionAssessor#OCCASION_PREFIX}
     */
    record Rule(Occasion occasion, String text) {
    }

    private ProductOccasionRule() {
    }

    /** Leistungsklassen 1 bis 4 der Baureihe; leer, wenn unbekannt. */
    static int[] powerClasses(String series) {
        String key = series.strip().toUpperCase(Locale.ROOT);
        int[] known = POWER_CLASSES.get(key);
        if (known != null) {
            return known;
        }
        return switch (key.isEmpty() ? ' ' : key.charAt(0)) {
            case '3', '4' -> new int[] { 1, 2 };
            case '5' -> new int[] { 2, 3 };
            case '6' -> new int[] { 3, 4 };
            case '7', '8', '9' -> new int[] { 4 };
            default -> new int[0];
        };
    }

    /**
     * @param ranked
     *            Baureihen, beste zuerst (gewählte Baureihe vorn)
     * @param selected
     *            in der Karte gewählte Baureihe oder {@code null}
     *
     * @return gewählte Baureihe zuerst, dann Ersatz, Upsell, Neukunden, je Anlass in der Reihenfolge von {@code ranked}
     */
    static Map<RegionFacts.Product, Rule> assign(List<RegionFacts.Product> ranked, RegionFacts r, SalesContext sales,
            String selected) {
        Cell cell = new Cell(r, sales);
        Map<RegionFacts.Product, Rule> chosen = new LinkedHashMap<>();
        Map<Occasion, Integer> count = new EnumMap<>(Occasion.class);
        Set<String> used = new HashSet<>();

        for (RegionFacts.Product p : ranked) {
            if (selected != null && key(p.series()).equals(key(selected)) && used.add(key(p.series()))) {
                ASSIGNMENT_ORDER.stream().map(o -> cell.rule(o, p.series())).filter(Objects::nonNull).findFirst()
                        .ifPresent(rule -> {
                            chosen.put(p, rule);
                            count.merge(rule.occasion(), 1, Integer::sum);
                        });
            }
        }
        for (Occasion occasion : ASSIGNMENT_ORDER) {
            for (RegionFacts.Product p : ranked) {
                if (count.getOrDefault(occasion, 0) >= PER_OCCASION) {
                    break;
                }
                if (used.contains(key(p.series()))) {
                    continue;
                }
                Rule rule = cell.rule(occasion, p.series());
                if (rule != null) {
                    used.add(key(p.series()));
                    chosen.put(p, rule);
                    count.merge(occasion, 1, Integer::sum);
                }
            }
        }

        Comparator<Map.Entry<RegionFacts.Product, Rule>> order = Comparator
                .comparing((Map.Entry<RegionFacts.Product, Rule> e) -> selected == null
                        || !key(e.getKey().series()).equals(key(selected)))
                .thenComparing(e -> e.getValue().occasion().ordinal())
                .thenComparing(e -> ranked.indexOf(e.getKey()));
        Map<RegionFacts.Product, Rule> result = new LinkedHashMap<>();
        chosen.entrySet().stream().sorted(order).forEach(e -> result.put(e.getKey(), e.getValue()));
        return result;
    }

    private static String key(String series) {
        return series.strip().toUpperCase(Locale.ROOT);
    }

    /** Was die Zelle für die Regeln hergibt. */
    private static final class Cell {
        final Double[] fleet;
        final int dominant;
        final boolean relationship;
        final long customers;
        final Double farms;

        Cell(RegionFacts r, SalesContext sales) {
            fleet = fleet(r.machines());
            dominant = dominant(fleet);
            customers = sales == null ? 0 : sales.customers();
            relationship = (r.market() != null && Boolean.TRUE.equals(r.market().knownCustomer())) || customers > 0;
            Double estimated = r.agriculture() == null ? null : r.agriculture().farms();
            farms = estimated != null ? estimated : r.machines() == null ? null : r.machines().modeledFarms();
        }

        /** Regel, wenn der Anlass für die Baureihe passt, sonst {@code null}. */
        Rule rule(Occasion occasion, String series) {
            int[] classes = powerClasses(series);
            return switch (occasion) {
                case UPSELL -> relationship && classes.length > 0 && dominant > 0
                        && classes[classes.length - 1] > dominant
                                ? text(occasion,
                                        "eigene Kunden in der Nähe, Baureihe über der häufigsten Leistungsklasse "
                                                + CLASS_LABELS[dominant - 1] + " der Zelle")
                                : null;
                case ERSATZ -> {
                    Double matching = matching(fleet, classes);
                    yield matching != null && matching > 0
                            ? text(occasion, RegionFactSheet.number(matching, 0)
                                    + " modellierte Traktoren der Leistungsklasse " + classLabel(classes)
                                    + " in der Zelle, auch anderer Marken")
                            : null;
                }
                case NEUKUNDEN -> {
                    if (farms == null) {
                        yield relationship ? null
                                : text(occasion, "keine eigenen Kunden in der Nähe, Zahl der Betriebe unbekannt");
                    }
                    yield farms > customers
                            ? text(occasion, RegionFactSheet.number(farms, 0) + " Betriebe in der Zelle, " + customers
                                    + " eigene Kunden im Umkreis")
                            : null;
                }
            };
        }
    }

    private static Rule text(Occasion occasion, String rule) {
        return new Rule(occasion, OCCASION_PREFIX + occasion.value() + " (Regel: " + rule + ")");
    }

    private static Double[] fleet(RegionFacts.Machines m) {
        if (m == null) {
            return null;
        }
        Double[] f = { m.tractorsUpTo40Kw(), m.tractors41To60Kw(), m.tractors61To100Kw(), m.tractors101PlusKw() };
        for (Double d : f) {
            if (d != null) {
                return f;
            }
        }
        return null;
    }

    private static Double matching(Double[] fleet, int[] classes) {
        if (fleet == null || classes.length == 0) {
            return null;
        }
        double sum = 0;
        for (int c : classes) {
            sum += fleet[c - 1] == null ? 0 : fleet[c - 1];
        }
        return sum;
    }

    /** Leistungsklasse mit den meisten Traktoren, 0 ohne Daten. */
    private static int dominant(Double[] fleet) {
        if (fleet == null) {
            return 0;
        }
        int best = 0;
        double max = 0;
        for (int i = 0; i < fleet.length; i++) {
            if (fleet[i] != null && fleet[i] > max) {
                max = fleet[i];
                best = i + 1;
            }
        }
        return best;
    }

    private static String classLabel(int[] classes) {
        int lo = classes[0];
        int hi = classes[classes.length - 1];
        if (lo == hi) {
            return CLASS_LABELS[lo - 1];
        }
        if (hi == 4) {
            return "ab " + LOWER_KW[lo - 1] + " kW";
        }
        return lo == 1 ? "bis " + UPPER_KW[hi - 1] + " kW" : LOWER_KW[lo - 1] + " bis " + UPPER_KW[hi - 1] + " kW";
    }
}
