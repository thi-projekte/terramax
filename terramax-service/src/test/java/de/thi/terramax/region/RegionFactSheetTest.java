package de.thi.terramax.region;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import de.thi.terramax.ai.RegionAssessor.Fact;
import de.thi.terramax.ai.RegionAssessor.Level;
import jakarta.ws.rs.BadRequestException;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;

class RegionFactSheetTest {

    static final String H3 = "871e15b2dffffff";

    static RegionFacts full() {
        return new RegionFacts(H3, 48.2, 14.1, "Oberösterreich", new RegionFacts.Market(72.44, 1, 34.2, false),
                new RegionFacts.Agriculture(1234.5, 42.0, 3.0, 12.0, 250.0, 10.0,
                        List.of(new RegionFacts.Crop("Mais", 100.0, 0.081), new RegionFacts.Crop("Weinbau", 312.5,
                                0.253), new RegionFacts.Crop("Leer", 0.0, 0.0))),
                new RegionFacts.Site(320.0, 2.5, 9.8, 800.0, 1900.0),
                new RegionFacts.Machines(40.0, 120.0, 3.0, 20.0, 30.0, 50.0, 20.0, 0.125, 8.0),
                List.of(new RegionFacts.Product("6M", "Mittelklasse", "arable_mixed", 9.0, 64.0, 55.0),
                        new RegionFacts.Product("5GF", "Schmalspur", "orchard_vineyard", 14.0, 81.25, 40.0),
                        new RegionFacts.Product("5ML", "Obstbau", "orchard_specialty_crops", 6.0, 70.0, 82.5),
                        new RegionFacts.Product("6R", "Mittelklasse", "arable_mixed", 3.0, 90.0, 20.0),
                        new RegionFacts.Product("8R", "Großtraktor", null, 0.0, 99.0, 99.0)),
                new RegionFacts.MapLayers(true, "Korneuburg", false, false, true, 3, 42, 3400,
                        new RegionFacts.CropFocus("Obst", 64.25, 0.4, 250.0)));
    }

    private static Map<String, String> asMap(List<Fact> facts) {
        return facts.stream().collect(Collectors.toMap(Fact::label, Fact::value));
    }

    @Test
    void factsAreFormattedWithUnitsAndSources() {
        Map<String, String> facts = asMap(RegionFactSheet.of(full(), new SalesContext(15, 2, 1, 4, 3, 2, 0)));

        assertEquals("72,4 von 100", facts.get("Marktpotenzial-Index"));
        assertEquals("1 von 3 (Kunde, Gebiet, Fahrzeitzone)", facts.get("Marktabdeckung"));
        assertEquals("312,5 ha, 25,3 % der Agrarfläche", facts.get("Kultur Weinbau"));
        assertEquals("12,5 % (synthetisch, Modell)", facts.get("Anteil Präzisionslandwirtschaft"));
        assertEquals("2", facts.get("Eigene Kunden im Umkreis von 15 km"));
        assertEquals("3", facts.get("Wettbewerber-Standorte im Umkreis von 15 km"));
        assertEquals("nein", facts.get("Bekannter Kunde in der Zelle"));
        assertTrue(!facts.containsKey("Kultur Leer"), "Kulturen ohne Fläche fallen weg");
        assertTrue(!facts.containsKey(RegionFactSheet.MISSING));
        assertEquals("Anlass Ersatz (Regel: 80 modellierte Traktoren der Leistungsklasse 41 bis 100 kW in der Zelle, "
                + "auch anderer Marken); Segment Schmalspur, Einsatz orchard_vineyard, 14 modellierte Betriebe, "
                + "Produktpotenzial 40 von 100, Affinität 81,3 von 100 (synthetisch, Modell)",
                facts.get("Produkt John Deere 5GF"));
        assertTrue(!facts.containsKey("Produkt John Deere 8R"), "Baureihen ohne Betriebe fallen weg");
    }

    @Test
    void factsIncludeEveryMapLayer() {
        Map<String, String> facts = asMap(RegionFactSheet.of(full(), new SalesContext(15, 2, 1, 4, 3, 2, 0)));

        assertEquals("ja, Gebiet des Standorts Korneuburg", facts.get("Vertriebsgebiet"));
        assertEquals("nein, Versorgungslücke", facts.get("In 60 Minuten Fahrzeit von einem John-Deere-Standort"));
        assertEquals("ja (hohes Potenzial, kein Kunde, höchstens einfach abgedeckt)",
                facts.get("Potenzielle Marktlücke"));
        assertEquals("Platz 3 von 10", facts.get("Top-10-Empfehlung der Karte"));
        assertEquals("42 von 3400 Zellen", facts.get("Rang nach Vertriebspotenzial"));
        assertEquals("Kulturpotenzial 64,3 von 100, 250 ha, 40 % der Agrarfläche", facts.get("Gewählte Kultur Obst"));
        assertEquals("4", facts.get("Verlorene Leads im Umkreis von 15 km"));
        assertTrue(facts.get("Gemischte Händler im Umkreis von 15 km").startsWith("2 "));
    }

    @Test
    void seriesSelectedInTheProductLayerAlwaysComesFirst() {
        RegionFacts f = full();
        RegionFacts selected = new RegionFacts(f.h3Index(), f.latitude(), f.longitude(), f.state(), f.market(),
                f.agriculture(), f.site(), f.machines(), f.products(),
                new RegionFacts.MapLayers(null, null, null, null, null, null, null, null, null, "6r"));
        List<String> products = RegionFactSheet.of(selected, null).stream().map(Fact::label)
                .filter(l -> l.startsWith("Produkt ")).toList();

        // 6R zuerst, dann 6M (gleiches Segment wie 6R) vor 5ML; Ersatz vor Neukunden
        assertEquals(List.of("Produkt John Deere 6R", "Produkt John Deere 6M", "Produkt John Deere 5ML",
                "Produkt John Deere 5GF"), products);
        assertEquals("6r", asMap(RegionFactSheet.of(selected, null)).get("In der Produktebene gewählte Baureihe"));
    }

    @Test
    void occasionFollowsTheTractorFleetAndOwnCustomers() {
        RegionFacts f = full();
        Map<String, String> withCustomers = asMap(RegionFactSheet.of(f, new SalesContext(15, 2, 0, 0, 0, 0, 0)));
        assertTrue(withCustomers.get("Produkt John Deere 5ML").startsWith("Anlass Upsell"),
                "eigene Kunden und Baureihe über der häufigsten Klasse (61 bis 100 kW)");
        assertTrue(withCustomers.get("Produkt John Deere 5GF").startsWith("Anlass Ersatz"));

        Map<String, String> noCustomers = asMap(RegionFactSheet.of(f, new SalesContext(15, 0, 0, 0, 0, 0, 0)));
        assertTrue(noCustomers.get("Produkt John Deere 5ML").startsWith("Anlass Ersatz (Regel: 70 "));

        RegionFacts noFleet = new RegionFacts(f.h3Index(), f.latitude(), f.longitude(), f.state(), f.market(),
                f.agriculture(), f.site(), null, f.products(), f.layers());
        assertTrue(asMap(RegionFactSheet.of(noFleet, null)).get("Produkt John Deere 6M")
                .startsWith("Anlass Neukunden"));
    }

    @Test
    void allThreeOccasionsWithAtMostTwoEachWhenTheCellSupportsThem() {
        RegionFacts f = full();
        List<RegionFacts.Product> more = new java.util.ArrayList<>(f.products());
        more.add(new RegionFacts.Product("5E", "Kompakt", null, 5.0, 50.0, 30.0));
        more.add(new RegionFacts.Product("5G", "Schmalspur", null, 5.0, 50.0, 10.0));
        more.add(new RegionFacts.Product("7R", "Großtraktor", null, 2.0, 50.0, 5.0));
        RegionFacts r = new RegionFacts(f.h3Index(), f.latitude(), f.longitude(), f.state(), f.market(),
                f.agriculture(), f.site(), f.machines(), more, f.layers());
        List<String> values = RegionFactSheet.of(r, new SalesContext(15, 2, 0, 0, 0, 0, 0)).stream()
                .filter(x -> x.label().startsWith("Produkt ")).map(Fact::value).toList();

        assertEquals(6, values.size());
        for (String occasion : List.of("Ersatz", "Upsell", "Neukunden")) {
            assertEquals(2, values.stream().filter(v -> v.startsWith("Anlass " + occasion)).count(), occasion);
        }
    }

    @Test
    void analysisTopicBecomesAFact() {
        RegionFacts f = full();
        RegionFacts r = new RegionFacts(f.h3Index(), f.latitude(), f.longitude(), f.state(), f.market(),
                f.agriculture(), f.site(), f.machines(), f.products(), new RegionFacts.MapLayers(null, null, null,
                        null, null, null, null, null, null, "5ML", "productPotential", "Produktpotenzial"));
        assertEquals("Produktpotenzial", asMap(RegionFactSheet.of(r, null)).get(RegionFactSheet.TOPIC));
    }

    @Test
    void missingMapLayersAreNamedAsLimitation() {
        RegionFacts f = full();
        RegionFacts without = new RegionFacts(f.h3Index(), f.latitude(), f.longitude(), f.state(), f.market(),
                f.agriculture(), f.site(), f.machines(), f.products());
        Map<String, String> facts = asMap(RegionFactSheet.of(without, null));

        assertTrue(facts.get(RegionFactSheet.MISSING).contains("Kartenebenen"));
        assertTrue(!facts.containsKey("Top-10-Empfehlung der Karte"));
    }

    @Test
    void mapLayersAreValidated() {
        RegionFacts f = full();
        assertThrows(BadRequestException.class, () -> RegionFactSheet.validate(new RegionFacts(f.h3Index(), null, null,
                null, null, null, null, null, null, new RegionFacts.MapLayers(null, null, null, null, null, 11, null,
                        null, null))));
        assertThrows(BadRequestException.class, () -> RegionFactSheet.validate(new RegionFacts(f.h3Index(), null, null,
                null, null, null, null, null, null, new RegionFacts.MapLayers(null, null, null, null, null, null, null,
                        null, new RegionFacts.CropFocus("Obst", 120.0, null, null)))));
        RegionFactSheet.validate(f);
    }

    @Test
    void productsFollowTheMapLayerRankingByProductPotential() {
        List<String> products = RegionFactSheet.of(full(), null).stream().map(Fact::label)
                .filter(l -> l.startsWith("Produkt ")).toList();
        // je Anlass die zwei mit dem höchsten Produktpotenzial: Ersatz 5ML, 6M; Neukunden 5GF, 6R
        assertEquals(List.of("Produkt John Deere 5ML", "Produkt John Deere 6M", "Produkt John Deere 5GF",
                "Produkt John Deere 6R"), products);
    }

    @Test
    void cropsAreSortedByArea() {
        List<String> crops = RegionFactSheet.of(full(), null).stream().map(Fact::label)
                .filter(l -> l.startsWith("Kultur ")).toList();
        assertEquals(List.of("Kultur Weinbau", "Kultur Mais"), crops);
    }

    @Test
    void missingValuesAreListed() {
        RegionFacts onlyIndex = new RegionFacts(H3, null, null, null, null, null, null, null);
        Map<String, String> facts = asMap(RegionFactSheet.of(onlyIndex, null));

        String missing = facts.get(RegionFactSheet.MISSING);
        assertTrue(missing.contains("Marktpotenzial-Index"));
        assertTrue(missing.contains("Kulturen"));
        assertTrue(missing.contains("Kunden, Leads und Wettbewerb im Umkreis"));
        assertTrue(missing.contains("John-Deere-Produktdaten"));
        assertEquals(1, facts.size());
    }

    @Test
    void dataLevelIsAtMostMedium() {
        assertEquals(Level.MITTEL, RegionFactSheet.dataLevel(full()));
        assertEquals(Level.NIEDRIG,
                RegionFactSheet.dataLevel(new RegionFacts(H3, null, null, null, null, null, null, null)));
    }

    @Test
    void invalidInputIsRejected() {
        assertThrows(BadRequestException.class, () -> RegionFactSheet.validate(null));
        assertThrows(BadRequestException.class, () -> RegionFactSheet
                .validate(new RegionFacts("nicht-h3", null, null, null, null, null, null, null)));
        assertThrows(BadRequestException.class, () -> RegionFactSheet
                .validate(new RegionFacts(H3, 48.0, null, null, null, null, null, null)));
        assertThrows(BadRequestException.class, () -> RegionFactSheet.validate(new RegionFacts(H3, null, null, null,
                new RegionFacts.Market(140.0, null, null, null), null, null, null)));
        RegionFactSheet.validate(full());
    }

    @Test
    void numbersUseGermanFormatWithoutTrailingZeros() {
        assertEquals("72", RegionFactSheet.number(72.0, 1));
        assertEquals("1234,5", RegionFactSheet.number(1234.5, 1));
        assertEquals("3,05", RegionFactSheet.number(3.05, 2));
        assertEquals("120", RegionFactSheet.number(120, 0));
    }
}
