package de.thi.terramax.region;

import static de.thi.terramax.ai.RegionAssessor.PRODUCT_PREFIX;

import de.thi.terramax.ai.RegionAssessor.Fact;
import de.thi.terramax.ai.RegionAssessor.Level;
import de.thi.terramax.common.ApiErrors;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Macht aus {@link RegionFacts} und {@link SalesContext} die Fakten für die Einschätzung: eine Bezeichnung und ein
 * formatierter Wert je Angabe, mit Einheit und Hinweis auf Schätz- und Modellwerte. Fehlende Angaben stehen gesammelt
 * unter {@value #MISSING}, damit das LLM sie als Einschränkung nennt statt sie zu schätzen.
 */
final class RegionFactSheet {

    static final String MISSING = "Fehlende Angaben";
    /** Bezeichnung des Fakts mit dem Themenbereich der Analyse; der Prompt richtet den Schwerpunkt danach aus. */
    static final String TOPIC = "Themenbereich der Analyse";
    static final int MAX_CROPS = 6;
    private static final int MAX_NAME_LENGTH = 80;
    private static final Pattern H3_INDEX = Pattern.compile("[0-9a-fA-F]{15}");

    private final List<Fact> facts = new ArrayList<>();
    private final List<String> missing = new ArrayList<>();

    /**
     * Wie die Produktebene der Karte: höchstes Produktpotenzial zuerst, dann höchste Affinität, dann Baureihe. Ohne
     * Produktpotenzial (z. B. ältere Daten) zählt nur die Affinität.
     */
    static final Comparator<RegionFacts.Product> PRODUCT_RANKING = Comparator
            .comparing((RegionFacts.Product p) -> p.potentialScore() == null ? -1 : p.potentialScore(),
                    Comparator.reverseOrder())
            .thenComparing(p -> p.affinity() == null ? -1 : p.affinity(), Comparator.reverseOrder())
            .thenComparing(p -> p.series().strip());

    private RegionFactSheet() {
    }

    /**
     * @throws jakarta.ws.rs.BadRequestException
     *             bei ungültigem H3-Index oder Werten außerhalb des möglichen Bereichs
     */
    static void validate(RegionFacts r) {
        if (r == null || r.h3Index() == null || !H3_INDEX.matcher(r.h3Index()).matches()) {
            throw ApiErrors.badRequest("h3Index fehlt oder ist kein H3-Index");
        }
        range(r.latitude(), -90, 90, "latitude");
        range(r.longitude(), -180, 180, "longitude");
        if ((r.latitude() == null) != (r.longitude() == null)) {
            throw ApiErrors.badRequest("latitude und longitude nur zusammen angeben");
        }
        length(r.state(), "state");
        if (r.market() != null) {
            range(r.market().potentialScore(), 0, 100, "market.potentialScore");
            range(r.market().coverage() == null ? null : r.market().coverage().doubleValue(), 0, 3, "market.coverage");
            range(r.market().nearestDealerKm(), 0, 5000, "market.nearestDealerKm");
        }
        if (r.agriculture() != null && r.agriculture().crops() != null) {
            if (r.agriculture().crops().size() > 50) {
                throw ApiErrors.badRequest("Zu viele Kulturen");
            }
            for (RegionFacts.Crop crop : r.agriculture().crops()) {
                if (crop == null || crop.name() == null || crop.name().isBlank()) {
                    throw ApiErrors.badRequest("Kultur ohne Namen");
                }
                length(crop.name(), "crops.name");
                range(crop.share(), 0, 1, "crops.share");
                range(crop.areaHa(), 0, Double.MAX_VALUE, "crops.areaHa");
            }
        }
        if (r.machines() != null) {
            range(r.machines().precisionFarmingRate(), 0, 1, "machines.precisionFarmingRate");
        }
        if (r.products() != null) {
            if (r.products().size() > 50) {
                throw ApiErrors.badRequest("Zu viele Produkte");
            }
            for (RegionFacts.Product product : r.products()) {
                if (product == null || product.series() == null || product.series().isBlank()) {
                    throw ApiErrors.badRequest("Produkt ohne Baureihe");
                }
                length(product.series(), "products.series");
                length(product.segment(), "products.segment");
                length(product.application(), "products.application");
                range(product.affinity(), 0, 100, "products.affinity");
                range(product.potentialScore(), 0, 100, "products.potentialScore");
                range(product.modeledFarms(), 0, Double.MAX_VALUE, "products.modeledFarms");
            }
        }
        RegionFacts.MapLayers l = r.layers();
        if (l != null) {
            length(l.territoryOutlet(), "layers.territoryOutlet");
            length(l.selectedSeries(), "layers.selectedSeries");
            length(l.analysisMetric(), "layers.analysisMetric");
            length(l.analysisTopic(), "layers.analysisTopic");
            range(intValue(l.recommendationRank()), 1, 10, "layers.recommendationRank");
            range(intValue(l.rankedCells()), 1, 1_000_000, "layers.rankedCells");
            range(intValue(l.potentialRank()), 1, l.rankedCells() == null ? 1_000_000 : l.rankedCells(),
                    "layers.potentialRank");
            RegionFacts.CropFocus c = l.cropFocus();
            if (c != null) {
                if (c.crop() == null || c.crop().isBlank()) {
                    throw ApiErrors.badRequest("Kulturanalyse ohne Kultur");
                }
                length(c.crop(), "layers.cropFocus.crop");
                range(c.points(), 0, 100, "layers.cropFocus.points");
                range(c.share(), 0, 1, "layers.cropFocus.share");
                range(c.areaHa(), 0, Double.MAX_VALUE, "layers.cropFocus.areaHa");
            }
        }
    }

    /** Baureihen je Anlass nach {@link ProductOccasionRule}, aus allen Baureihen der Zelle nach Produktpotenzial. */
    static Map<RegionFacts.Product, ProductOccasionRule.Rule> products(RegionFacts r, SalesContext sales) {
        if (r.products() == null) {
            return Map.of();
        }
        List<RegionFacts.Product> ranked = r.products().stream()
                .filter(p -> p.modeledFarms() == null || p.modeledFarms() > 0)
                .sorted(selectedFirst(r.layers()).thenComparing(similarTo(r.layers(), r.products()))
                        .thenComparing(PRODUCT_RANKING))
                .toList();
        String selected = r.layers() == null ? null : r.layers().selectedSeries();
        return ProductOccasionRule.assign(ranked, r, sales, selected);
    }

    /**
     * Mit gewählter Baureihe kommen ähnliche Baureihen vor den übrigen: zuerst gleiches Segment, dann gemeinsame
     * Leistungsklasse. Ohne Auswahl ändert das die Reihenfolge nicht.
     */
    private static Comparator<RegionFacts.Product> similarTo(RegionFacts.MapLayers l, List<RegionFacts.Product> all) {
        String selected = l == null || l.selectedSeries() == null ? null : l.selectedSeries().strip();
        if (selected == null) {
            return (x, y) -> 0;
        }
        RegionFacts.Product chosen = all.stream().filter(p -> p.series().strip().equalsIgnoreCase(selected))
                .findFirst().orElse(null);
        int[] chosenClasses = ProductOccasionRule.powerClasses(selected);
        return Comparator.comparingInt(p -> {
            if (chosen != null && chosen.segment() != null && chosen.segment().equalsIgnoreCase(p.segment())) {
                return 0;
            }
            for (int c : ProductOccasionRule.powerClasses(p.series())) {
                for (int d : chosenClasses) {
                    if (c == d) {
                        return 1;
                    }
                }
            }
            return 2;
        });
    }

    /** Die in der Produktebene gewählte Baureihe zuerst, damit sie nie hinter den Top 3 verschwindet. */
    private static Comparator<RegionFacts.Product> selectedFirst(RegionFacts.MapLayers l) {
        String selected = l == null || l.selectedSeries() == null ? null : l.selectedSeries().strip();
        return Comparator.comparing(p -> selected == null || !p.series().strip().equalsIgnoreCase(selected));
    }

    private static Double intValue(Integer value) {
        return value == null ? null : value.doubleValue();
    }

    static List<Fact> of(RegionFacts r, SalesContext sales) {
        RegionFactSheet s = new RegionFactSheet();
        s.add("Bundesland", r.state() == null || r.state().isBlank() ? null : r.state().strip());

        RegionFacts.Market m = r.market();
        s.add("Marktpotenzial-Index", m == null ? null : m.potentialScore(), 1, "von 100");
        s.add("Marktabdeckung", m == null || m.coverage() == null ? null
                : m.coverage() + " von 3 (Kunde, Gebiet, Fahrzeitzone)");
        s.add("Nächster John-Deere-Händler", m == null ? null : m.nearestDealerKm(), 1, "km Luftlinie");
        s.add("Bekannter Kunde in der Zelle", m == null || m.knownCustomer() == null ? null
                : m.knownCustomer() ? "ja" : "nein");

        RegionFacts.Agriculture a = r.agriculture();
        s.add("Agrarfläche", a == null ? null : a.areaHa(), 1, "ha (INVEKOS 2024)");
        List<RegionFacts.Crop> crops = a == null || a.crops() == null ? List.of()
                : a.crops().stream().filter(c -> c.areaHa() != null && c.areaHa() > 0)
                        .sorted((x, y) -> Double.compare(y.areaHa(), x.areaHa())).limit(MAX_CROPS).toList();
        if (crops.isEmpty()) {
            s.missing.add("Kulturen");
        }
        for (RegionFacts.Crop c : crops) {
            String share = c.share() == null ? "" : ", " + number(c.share() * 100, 1) + " % der Agrarfläche";
            s.facts.add(new Fact("Kultur " + c.name().strip(), number(c.areaHa(), 1) + " ha" + share));
        }
        s.add("Hauptbetriebe", a == null ? null : a.farms(), 0, "(geschätzt)");
        s.add("Bergbauernbetriebe", a == null ? null : a.mountainFarms(), 0, "(geschätzt)");
        s.add("Rinderbetriebe", a == null ? null : a.cattleFarms(), 0, "(geschätzt)");
        s.add("Rinderbestand", a == null ? null : a.cattleLivestockUnits(), 0, "GVE (geschätzt)");
        s.add("Bewässerbare Fläche", a == null ? null : a.irrigableAreaHa(), 1, "ha (geschätzt)");

        RegionFacts.Site site = r.site();
        s.add("Mittlere Höhe", site == null ? null : site.elevationM(), 0, "m");
        s.add("Mittlere Hangneigung", site == null ? null : site.slopeDeg(), 1, "Grad");
        s.add("Jahresmitteltemperatur", site == null ? null : site.temperatureC(), 1, "Grad Celsius");
        s.add("Jahresniederschlag", site == null ? null : site.precipitationMm(), 0, "mm");
        s.add("Sonnenstunden", site == null ? null : site.sunshineHours(), 0, "h pro Jahr");

        RegionFacts.Machines mc = r.machines();
        String synthetic = "(synthetisch, Modell)";
        s.add("Modellierte Betriebe", mc == null ? null : mc.modeledFarms(), 0, synthetic);
        s.add("Modellierter Traktorenbestand", mc == null ? null : mc.tractors(), 0, synthetic);
        s.add("Traktoren je Betrieb", mc == null ? null : mc.tractorsPerFarm(), 2, synthetic);
        s.add("Traktoren bis 40 kW", mc == null ? null : mc.tractorsUpTo40Kw(), 0, synthetic);
        s.add("Traktoren 41 bis 60 kW", mc == null ? null : mc.tractors41To60Kw(), 0, synthetic);
        s.add("Traktoren 61 bis 100 kW", mc == null ? null : mc.tractors61To100Kw(), 0, synthetic);
        s.add("Traktoren ab 101 kW", mc == null ? null : mc.tractors101PlusKw(), 0, synthetic);
        s.add("Anteil Präzisionslandwirtschaft",
                mc == null || mc.precisionFarmingRate() == null ? null : mc.precisionFarmingRate() * 100, 1,
                "% " + synthetic);
        s.add("Betriebe mit GPS", mc == null ? null : mc.gpsFarms(), 0, synthetic);

        Map<RegionFacts.Product, ProductOccasionRule.Rule> products = products(r, sales);
        if (products.isEmpty()) {
            s.missing.add("John-Deere-Produktdaten");
        }
        for (Map.Entry<RegionFacts.Product, ProductOccasionRule.Rule> e : products.entrySet()) {
            RegionFacts.Product p = e.getKey();
            List<String> parts = new ArrayList<>();
            if (p.segment() != null && !p.segment().isBlank()) {
                parts.add("Segment " + p.segment().strip());
            }
            if (p.application() != null && !p.application().isBlank()) {
                parts.add("Einsatz " + p.application().strip());
            }
            if (p.modeledFarms() != null) {
                parts.add(number(p.modeledFarms(), 0) + " modellierte Betriebe");
            }
            if (p.potentialScore() != null) {
                parts.add("Produktpotenzial " + number(p.potentialScore(), 1) + " von 100");
            }
            if (p.affinity() != null) {
                parts.add("Affinität " + number(p.affinity(), 1) + " von 100");
            }
            s.facts.add(new Fact(PRODUCT_PREFIX + p.series().strip(),
                    e.getValue().text() + "; " + String.join(", ", parts) + " (synthetisch, Modell)"));
        }

        s.layers(r.layers());

        if (sales == null) {
            s.missing.add("Kunden, Leads und Wettbewerb im Umkreis");
        } else {
            String radius = " im Umkreis von " + sales.radiusKm() + " km";
            s.facts.add(new Fact("Eigene Kunden" + radius, Long.toString(sales.customers())));
            s.facts.add(new Fact("Offene Leads" + radius, Long.toString(sales.openLeads())));
            s.facts.add(new Fact("Verlorene Leads" + radius, Long.toString(sales.lostLeads())));
            s.facts.add(new Fact("Wettbewerber-Standorte" + radius, Long.toString(sales.competitors())));
            s.facts.add(new Fact("Gemischte Händler" + radius,
                    sales.mixedDealers() + " (mehrere oder unbekannte Marken: Wettbewerb oder möglicher Partner)"));
            s.facts.add(new Fact("John-Deere-Standorte" + radius, Long.toString(sales.johnDeere())));
        }

        if (!s.missing.isEmpty()) {
            s.facts.add(new Fact(MISSING, String.join(", ", s.missing)));
        }
        return List.copyOf(s.facts);
    }

    /**
     * Wie belastbar die Datenlage höchstens ist. Alle Werte der Karte sind Modell-, Schätz- oder Testdaten (siehe
     * Quellenhinweis im Marktprofil), daher nie mehr als „mittel“. „niedrig“, wenn Marktpotenzial oder Kulturen fehlen
     * oder mehrere Bereiche leer sind.
     */
    static Level dataLevel(RegionFacts r) {
        int gaps = 0;
        if (r.market() == null || r.market().potentialScore() == null) {
            return Level.NIEDRIG;
        }
        if (r.agriculture() == null || r.agriculture().crops() == null || r.agriculture().crops().isEmpty()) {
            return Level.NIEDRIG;
        }
        if (r.agriculture().farms() == null) {
            gaps++;
        }
        if (r.site() == null || r.site().temperatureC() == null) {
            gaps++;
        }
        if (r.machines() == null || r.machines().tractors() == null) {
            gaps++;
        }
        return gaps >= 2 ? Level.NIEDRIG : Level.MITTEL;
    }

    /** Vertriebsgebiet, Fahrzeitzone, Marktlücke, Empfehlung und Kulturanalyse, wie die Ebenen der Karte sie zeigen. */
    private void layers(RegionFacts.MapLayers l) {
        if (l == null) {
            missing.add("Kartenebenen (Vertriebsgebiet, Fahrzeitzone, Marktlücke)");
            return;
        }
        add("Vertriebsgebiet", l.inTerritory() == null ? null
                : !l.inTerritory() ? "nein, außerhalb aller Vertriebsgebiete"
                        : l.territoryOutlet() == null || l.territoryOutlet().isBlank() ? "ja"
                                : "ja, Gebiet des Standorts " + l.territoryOutlet().strip());
        add("In 60 Minuten Fahrzeit von einem John-Deere-Standort", l.within60Min() == null ? null
                : (l.within60Min() ? "ja" : "nein, Versorgungslücke")
                        + (Boolean.TRUE.equals(l.travelTimeApproximated()) ? " (Näherung über 60 km Luftlinie)" : ""));
        add("Potenzielle Marktlücke", l.marketGap() == null ? null
                : l.marketGap() ? "ja (hohes Potenzial, kein Kunde, höchstens einfach abgedeckt)" : "nein");
        facts.add(new Fact("Top-10-Empfehlung der Karte",
                l.recommendationRank() == null ? "nein" : "Platz " + l.recommendationRank() + " von 10"));
        if (l.potentialRank() != null) {
            facts.add(new Fact("Rang nach Vertriebspotenzial", l.potentialRank()
                    + (l.rankedCells() == null ? "" : " von " + l.rankedCells() + " Zellen")));
        }
        if (l.analysisTopic() != null && !l.analysisTopic().isBlank()) {
            facts.add(new Fact(TOPIC, l.analysisTopic().strip()));
        }
        if (l.selectedSeries() != null && !l.selectedSeries().isBlank()) {
            facts.add(new Fact("In der Produktebene gewählte Baureihe", l.selectedSeries().strip()));
        }
        RegionFacts.CropFocus c = l.cropFocus();
        if (c != null) {
            List<String> parts = new ArrayList<>();
            if (c.points() != null) {
                parts.add("Kulturpotenzial " + number(c.points(), 1) + " von 100");
            }
            if (c.areaHa() != null) {
                parts.add(number(c.areaHa(), 1) + " ha");
            }
            if (c.share() != null) {
                parts.add(number(c.share() * 100, 1) + " % der Agrarfläche");
            }
            facts.add(new Fact("Gewählte Kultur " + c.crop().strip(),
                    parts.isEmpty() ? "keine Fläche in der Zelle" : String.join(", ", parts)));
        }
    }

    private void add(String label, String value) {
        if (value == null) {
            missing.add(label);
        } else {
            facts.add(new Fact(label, value));
        }
    }

    private void add(String label, Double value, int digits, String unit) {
        add(label, value == null || !Double.isFinite(value) ? null : number(value, digits) + " " + unit);
    }

    /** Deutsches Format ohne Tausenderpunkte, z. B. {@code 1234,5}. */
    static String number(double value, int digits) {
        String text = String.format(Locale.GERMANY, "%." + digits + "f", value);
        return digits > 0 && text.contains(",") ? text.replaceAll(",?0+$", "") : text;
    }

    private static void range(Double value, double min, double max, String name) {
        if (value != null && (!Double.isFinite(value) || value < min || value > max)) {
            throw ApiErrors.badRequest(name + " außerhalb des gültigen Bereichs");
        }
    }

    private static void length(String value, String name) {
        if (value != null && value.length() > MAX_NAME_LENGTH) {
            throw ApiErrors.badRequest(name + " ist zu lang");
        }
    }
}
