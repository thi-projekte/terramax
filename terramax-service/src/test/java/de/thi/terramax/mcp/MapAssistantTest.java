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

    private static class TestMapTools extends MapViewTools {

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

            return """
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
                    """;
        }
    }
}
