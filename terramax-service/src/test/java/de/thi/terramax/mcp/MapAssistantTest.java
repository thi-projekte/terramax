package de.thi.terramax.mcp;

import de.thi.terramax.ai.MapIntentAssistant;
import io.vertx.core.json.JsonObject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

class MapAssistantTest {

    private MapAssistantResource assistant;

    @BeforeEach
    void setUp() {
        assistant = new MapAssistantResource();
        assistant.apiKey = Optional.empty();
        assistant.tools = new TestMapTools();
    }

    @Test
    void stopIsNotTopRegions() {
        assertEquals("help",
                assistant.process("Stopp 6M").getString("action"));
    }

    @Test
    void explicitTopRegionsStillWorks() {
        assertEquals("top_regions",
                assistant.process("Top-Regionen für Mais mit 6M").getString("action"));
    }

    @Test
    void withoutKeyUsesRules() {
        JsonObject result = assistant.processWithAi(
                "Erstelle eine Karte für Mais mit John Deere 6M",
                new JsonObject());

        assertEquals("rules", result.getString("mode"));
        assertEquals("map", result.getString("action"));

        JsonObject analysis = result.getJsonObject("data")
                .getJsonObject("config").getJsonObject("analysis");

        assertEquals("maize", analysis.getString("crop"));
        assertEquals("6M", analysis.getString("series"));
    }

    @Test
    void explanationUsesPreviousRanking() {
        JsonObject context = new JsonObject()
                .put("action", "top_regions")
                .put("metric", "productPotential")
                .put("series", "6M")
                .put("crop", "maize");

        JsonObject result = assistant.processWithAi(
                "Warum sind die so bewertet?", context);

        assertEquals("explain", result.getString("action"));

        String message = result.getString("message");

        assertTrue(message.contains("83,4"));
        assertTrue(message.contains("921,2"));
        assertTrue(message.contains("\n"));
        assertFalse(message.contains("\\n"));
    }

    @Test
    void configuredAiInterpretsRequest() {
        assistant.apiKey = Optional.of("test-key");

        assistant.ai = new MapIntentAssistant() {
            @Override
            public String interpret(String request) {
                return """
                        {"action":"map",
                         "metric":"productPotential",
                         "crop":"vineyard",
                         "series":"5G",
                         "layers":["marketGrid"]}
                        """;
            }

            @Override
            public String explain(String facts) {
                return facts;
            }
        };

        JsonObject result = assistant.processWithAi(
                "Visualisiere geeignete Weinbauregionen",
                new JsonObject());

        assertEquals("llm", result.getString("mode"));

        JsonObject analysis = result.getJsonObject("data")
                .getJsonObject("config").getJsonObject("analysis");

        assertEquals("5G", analysis.getString("series"));
        assertEquals("vineyard", analysis.getString("crop"));
    }

    @Test
    void aiFailureFallsBackToRules() {
        assistant.apiKey = Optional.of("test-key");

        assistant.ai = new MapIntentAssistant() {
            @Override
            public String interpret(String request) {
                throw new IllegalStateException("Simulated API error");
            }

            @Override
            public String explain(String facts) {
                return facts;
            }
        };

        JsonObject result = assistant.processWithAi(
                "Erstelle eine Karte für Mais mit 6M",
                new JsonObject());

        assertEquals("rules", result.getString("mode"));
        assertEquals("map", result.getString("action"));
    }

    @Test
    void explicitRankingDoesNotBecomeMapWhenAiIsConfigured() {
        configureAiReturningMap();
        JsonObject response = assistant.processWithAi(
                "Zeige mir die Top 5 Regionen für Weinbau mit der Baureihe 5G. "
                        + "Gib mir das Produktpotenzial und die jeweilige H3-Zellen-ID an.",
                new JsonObject());
        assertEquals("top_regions", response.getString("action"));
        assertEquals("5G", response.getJsonObject("data").getString("series"));
        assertEquals("vineyard", response.getJsonObject("data").getString("crop"));
        assertEquals(5, ((TestMapTools) assistant.tools).lastLimit);
    }

    @Test
    void naturalLanguageRankingHonorsWrittenLimit() {
        configureAiReturningMap();
        JsonObject response = assistant.processWithAi(
                "Zeige mir die fünf Regionen mit dem höchsten Produktpotenzial für Weinbau mit der Baureihe 5G.",
                new JsonObject());
        assertEquals("top_regions", response.getString("action"));
        assertEquals(5, ((TestMapTools) assistant.tools).lastLimit);
    }

    @Test
    void marketProfileAcceptsIdPrefixAndBrackets() {
        configureAiReturningMap();
        JsonObject response = assistant.processWithAi(
                "Zeige mir das regionale Marktprofil für die H3-Zelle [ID861e02c07ffffff].",
                new JsonObject());
        assertEquals("region_profile", response.getString("action"));
        assertEquals("861e02c07ffffff", response.getJsonObject("data").getString("h3Index"));
    }

    @Test
    void bestRegionProfileUsesPreviousRankingFilters() {
        configureAiReturningMap();
        JsonObject context = new JsonObject()
                .put("action", "top_regions")
                .put("metric", "productPotential")
                .put("series", "5G")
                .put("crop", "vineyard");
        JsonObject response = assistant.processWithAi(
                "Zeige mir das regionale Marktprofil der Region mit dem höchsten Produktpotenzial für Weinbau.",
                context);
        assertEquals("region_profile", response.getString("action"));
        assertEquals("861e148afffffff", response.getJsonObject("data").getString("h3Index"));
        assertEquals("vineyard", response.getJsonObject("data").getString("crop"));
        assertEquals("5G", response.getJsonObject("data").getString("series"));
        assertEquals(1, ((TestMapTools) assistant.tools).lastLimit);
    }

    @Test
    void bestRegionProfileUsesPreviousMapFilters() {
        configureAiReturningMap();
        JsonObject context = new JsonObject()
                .put("action", "map")
                .put("series", "5G")
                .put("crop", "vineyard");
        JsonObject response = assistant.processWithAi(
                "Zeige mir das regionale Marktprofil der Region mit dem höchsten Produktpotenzial für Weinbau.",
                context);
        assertEquals("region_profile", response.getString("action"));
        assertEquals("5G", response.getJsonObject("data").getString("series"));
        assertEquals(1, ((TestMapTools) assistant.tools).lastLimit);
    }

    @Test
    void bestRegionProfileCanBeRequestedWithoutPriorRanking() {
        configureAiReturningMap();
        JsonObject response = assistant.processWithAi(
                "Zeige das regionale Marktprofil der besten Region für Weinbau mit 5G.",
                new JsonObject());
        assertEquals("region_profile", response.getString("action"));
        assertEquals("861e148afffffff", response.getJsonObject("data").getString("h3Index"));
    }

    @Test
    void emptyRankingDoesNotCallRegionProfile() {
        configureAiReturningMap();
        assistant.tools = new TestMapTools() {
            @Override
            public String topRegions(String metric, String series, String crop, int limit) {
                return "{\"results\":[]}";
            }

            @Override
            public String regionProfile(String h3Index, String crop) {
                fail("No region profile may be retrieved for an empty ranking");
                return null;
            }
        };
        assertEquals("help", assistant.processWithAi(
                "Zeige das regionale Marktprofil der besten Region für Weinbau mit 5G.",
                new JsonObject()).getString("action"));
    }

    @Test
    void unspecifiedProfileDoesNotInventRegion() {
        configureAiReturningMap();
        assertEquals("help", assistant.processWithAi(
                "Zeige mir ein regionales Marktprofil.", new JsonObject()).getString("action"));
        assertEquals("help", assistant.processWithAi(
                "Zeige das Marktprofil der besten Region für Weinbau.", new JsonObject()).getString("action"));
    }

    @Test
    void invalidRankingLimitDoesNotCreateMap() {
        configureAiReturningMap();
        JsonObject response = assistant.processWithAi(
                "Zeige die Top 51 Regionen für Weinbau mit 5G.", new JsonObject());
        assertEquals("help", response.getString("action"));
        assertEquals(0, ((TestMapTools) assistant.tools).lastLimit);
    }

    @Test
    void normalProductMapStillUsesAi() {
        configureAiReturningMap();
        JsonObject response = assistant.processWithAi(
                "Erstelle eine Karte für Weinbau mit 5G.", new JsonObject());
        assertEquals("map", response.getString("action"));
        assertEquals("llm", response.getString("mode"));
    }

    @Test
    void cropWordPartsDoNotTriggerWrongCrop() {
        assertEquals(
                cropFor("Weizen"),
                cropFor("Maischen und Weizen"));

        assertEquals(
                "pulses",
                cropFor("Rapsodie und Soja"));
    }

    @Test
    void agriculturalCompoundWordsStillWork() {
        assertEquals("maize", cropFor("Silomais"));
        assertEquals("maize", cropFor("Körnermais"));
        assertEquals("oilseed", cropFor("Winterraps"));
        assertEquals("pulses", cropFor("Sojabohnen"));
        assertEquals("vineyard", cropFor("Weinbauregionen"));
    }

    private String cropFor(String crop) {
        JsonObject result = assistant.process(
                "Erstelle eine Karte für " + crop + " mit 6M");

        assertEquals("map", result.getString("action"));

        return result.getJsonObject("data")
                .getJsonObject("config")
                .getJsonObject("analysis")
                .getString("crop");
    }

    private void configureAiReturningMap() {
        assistant.apiKey = Optional.of("test-key");
        assistant.ai = new MapIntentAssistant() {
            @Override
            public String interpret(String request) {
                return """
                        {"action":"map","metric":"productPotential","series":"5G","crop":"vineyard"}
                        """;
            }

            @Override
            public String explain(String facts) {
                return facts;
            }
        };
    }

    private static class TestMapTools extends MapViewTools {

        int lastLimit;

        @Override
        public String regionProfile(String h3Index, String crop) {
            return new JsonObject().put("h3Index", h3Index).put("crop", crop).encode();
        }

        @Override
        public String buildMapView(
                String metric, List<String> layers,
                String crop, String series) {

            return new JsonObject()
                    .put("config", new JsonObject()
                            .put("analysis", new JsonObject()
                                    .put("metric", metric)
                                    .put("crop", crop)
                                    .put("series", series)))
                    .encode();
        }

        @Override
        public String topRegions(
                String metric, String series,
                String crop, int limit) {

            lastLimit = limit;
            return new JsonObject("""
                    {
                      "metric":"productPotential",
                      "series":"6M",
                      "crop":"maize",
                      "results":[
                        {
                          "h3Index":"861e148afffffff",
                          "region":"Oberösterreich",
                          "rank":1,
                          "productPotentialScore":83.4,
                          "syntheticFarmCount":29,
                          "meanAffinityScore":91.2,
                          "cropAreaHa":921.207562
                        }
                      ]
                    }
                    """).put("metric", metric).put("series", series).put("crop", crop).encode();
        }
    }
}
