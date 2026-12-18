package de.thi.terramax.region;

import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * Strukturierte Daten einer Region der Marktkarte (H3-Zelle), wie sie das Frontend aus dem regionalen Marktprofil
 * (geo-service) und dem Popup der Karte zusammenstellt (#186). Bewusst ein eigenes, flaches Format statt der Rohdaten
 * des geo-service, damit es auch der MCP-Server (#189, {@code region_profile}) nutzen kann.
 * <p>
 * Jede Angabe außer {@code h3Index} ist optional; was fehlt, steht in der Einschätzung als Einschränkung. Kunden, Leads
 * und Wettbewerb ergänzt der Service selbst ({@link SalesContext}).
 */
@Schema(name = "RegionFacts", description = "Daten einer H3-Zelle für die KI-Einschätzung (#186)")
public record RegionFacts(@Schema(description = "H3-Index der Zelle", example = "871e15b2dffffff") String h3Index,
        @Schema(description = "Mitte der Zelle, Breitengrad (WGS84). Ohne Koordinaten keine Kunden und Wettbewerber", example = "48.21") Double latitude,
        @Schema(description = "Mitte der Zelle, Längengrad (WGS84)", example = "16.37") Double longitude,
        @Schema(description = "Überwiegendes Bundesland", example = "Niederösterreich") String state,
        Market market, Agriculture agriculture, Site site, Machines machines,
        @Schema(description = "John-Deere-Baureihen mit synthetischer Produktaffinität in der Zelle (geo-service, /h3/{h3Index}/products)") List<Product> products,
        @Schema(description = "Was die übrigen Ebenen der Karte zur Zelle zeigen") MapLayers layers) {

    /** Ohne Produktdaten und Kartenebenen. */
    public RegionFacts(String h3Index, Double latitude, Double longitude, String state, Market market,
            Agriculture agriculture, Site site, Machines machines) {
        this(h3Index, latitude, longitude, state, market, agriculture, site, machines, null, null);
    }

    /** Ohne Kartenebenen. */
    public RegionFacts(String h3Index, Double latitude, Double longitude, String state, Market market,
            Agriculture agriculture, Site site, Machines machines, List<Product> products) {
        this(h3Index, latitude, longitude, state, market, agriculture, site, machines, products, null);
    }

    @Schema(name = "RegionMarket", description = "Marktsicht der Karte")
    public record Market(
            @Schema(description = "Marktpotenzial-Index 0 bis 100", example = "72.4") Double potentialScore,
            @Schema(description = "Marktabdeckung 0 bis 3 (Kunde, Gebiet, Fahrzeitzone)", example = "1") Integer coverage,
            @Schema(description = "Luftlinie zum nächsten John-Deere-Händler in km", example = "34.2") Double nearestDealerKm,
            @Schema(description = "Bekannter Kunde in der Zelle") Boolean knownCustomer) {
    }

    @Schema(name = "RegionAgriculture", description = "Agrarfläche, Kulturen und Betriebe (INVEKOS 2024, GeDaBa, BEV)")
    public record Agriculture(@Schema(description = "Erfasste Agrarfläche in ha", example = "1234.5") Double areaHa,
            @Schema(description = "Geschätzte Hauptbetriebe", example = "42") Double farms,
            @Schema(description = "Geschätzte Bergbauernbetriebe") Double mountainFarms,
            @Schema(description = "Geschätzte Rinderbetriebe") Double cattleFarms,
            @Schema(description = "Geschätzter Rinderbestand in GVE") Double cattleLivestockUnits,
            @Schema(description = "Geschätzte bewässerbare Fläche in ha") Double irrigableAreaHa,
            @Schema(description = "Kulturen, größte zuerst") List<Crop> crops) {
    }

    @Schema(name = "RegionCrop")
    public record Crop(@Schema(example = "Weinbau") String name, @Schema(example = "312.5") Double areaHa,
            @Schema(description = "Anteil an der Agrarfläche 0 bis 1", example = "0.25") Double share) {
    }

    @Schema(name = "RegionSite", description = "Gelände (DGM) und Klima (GeoSphere Austria 2015–2024)")
    public record Site(Double elevationM, Double slopeDeg, Double temperatureC, Double precipitationMm,
            Double sunshineHours) {
    }

    @Schema(name = "RegionMachines", description = "Synthetisches Maschinenmodell (Statistik Austria 2023), keine realen Bestände")
    public record Machines(Double modeledFarms, Double tractors, Double tractorsPerFarm, Double tractorsUpTo40Kw,
            Double tractors41To60Kw, Double tractors61To100Kw, Double tractors101PlusKw,
            @Schema(description = "Anteil Präzisionslandwirtschaft 0 bis 1") Double precisionFarmingRate,
            Double gpsFarms) {
    }

    @Schema(name = "RegionProduct", description = "Synthetische Produktaffinität, keine realen Kaufabsichten")
    public record Product(@Schema(example = "6M") String series,
            @Schema(example = "Mittelklasse-Traktor") String segment,
            @Schema(example = "arable_mixed") String application,
            @Schema(description = "Modellierte Betriebe, denen die Baureihe zugeordnet ist", example = "12") Double modeledFarms,
            @Schema(description = "Mittlere Produktaffinität 0 bis 100", example = "78.5") Double affinity,
            @Schema(description = "Produktpotenzial 0 bis 100, der Wert, nach dem die Produktebene der Karte färbt", example = "72.3") Double potentialScore) {

        /** Ohne Produktpotenzial. */
        public Product(String series, String segment, String application, Double modeledFarms, Double affinity) {
            this(series, segment, application, modeledFarms, affinity, null);
        }
    }

    @Schema(name = "RegionMapLayers", description = "Ebenen der Karte: Vertriebsgebiete, Fahrzeitzonen, Marktlücken, Empfehlungen und Kulturanalyse")
    public record MapLayers(
            @Schema(description = "Zellmitte liegt in einem Vertriebsgebiet") Boolean inTerritory,
            @Schema(description = "Ort des Standorts, dem das Vertriebsgebiet zugeordnet ist. Nie den Namen des Verkäufers senden", example = "Korneuburg") String territoryOutlet,
            @Schema(description = "Zellmitte in einer 60-Minuten-Fahrzeitzone eines John-Deere-Standorts") Boolean within60Min,
            @Schema(description = "true, wenn die Fahrzeitzone nur über 60 km Luftlinie angenähert ist") Boolean travelTimeApproximated,
            @Schema(description = "Zelle ist eine potenzielle Marktlücke (Ebene Potenzielle Marktlücken)") Boolean marketGap,
            @Schema(description = "Platz unter den Top-10-Empfehlungen; leer, wenn keine", example = "3") Integer recommendationRank,
            @Schema(description = "Rang der Zelle nach gewichtetem Vertriebspotenzial", example = "42") Integer potentialRank,
            @Schema(description = "Anzahl der Zellen in dieser Rangliste", example = "3400") Integer rankedCells,
            @Schema(description = "Kultur, die in der Analyse der Karte gewählt ist") CropFocus cropFocus,
            @Schema(description = "In der Produktebene der Karte gewählte Baureihe; steht bei den Produkten immer zuerst", example = "5ML") String selectedSeries,
            @Schema(description = "Kennung des Themenbereichs der Analyse in der Karte", example = "productPotential") String analysisMetric,
            @Schema(description = "Themenbereich der Analyse, wie er in der Karte heißt; danach richtet sich der Schwerpunkt der Einschätzung", example = "Produktpotenzial") String analysisTopic) {

        /** Ohne Themenbereich. */
        public MapLayers(Boolean inTerritory, String territoryOutlet, Boolean within60Min,
                Boolean travelTimeApproximated, Boolean marketGap, Integer recommendationRank, Integer potentialRank,
                Integer rankedCells, CropFocus cropFocus, String selectedSeries) {
            this(inTerritory, territoryOutlet, within60Min, travelTimeApproximated, marketGap, recommendationRank,
                    potentialRank, rankedCells, cropFocus, selectedSeries, null, null);
        }

        /** Ohne gewählte Baureihe und Themenbereich. */
        public MapLayers(Boolean inTerritory, String territoryOutlet, Boolean within60Min,
                Boolean travelTimeApproximated, Boolean marketGap, Integer recommendationRank, Integer potentialRank,
                Integer rankedCells, CropFocus cropFocus) {
            this(inTerritory, territoryOutlet, within60Min, travelTimeApproximated, marketGap, recommendationRank,
                    potentialRank, rankedCells, cropFocus, null, null, null);
        }
    }

    @Schema(name = "RegionCropFocus", description = "Kulturpotenzial der Zelle für die gewählte Kultur")
    public record CropFocus(@Schema(example = "Getreide") String crop,
            @Schema(description = "Kulturpotenzial 0 bis 100", example = "64.2") Double points,
            @Schema(description = "Anteil der Kultur an der Agrarfläche 0 bis 1", example = "0.4") Double share,
            @Schema(description = "Fläche der Kultur in ha", example = "250") Double areaHa) {
    }
}
