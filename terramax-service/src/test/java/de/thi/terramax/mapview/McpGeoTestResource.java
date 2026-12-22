package de.thi.terramax.mapview;

import com.sun.net.httpserver.HttpServer;
import io.quarkus.test.common.QuarkusTestResourceLifecycleManager;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Map;

public class McpGeoTestResource
        implements QuarkusTestResourceLifecycleManager {

    private HttpServer server;

    @Override
    public Map<String, String> start() {
        try {
            server = HttpServer.create(
                    new InetSocketAddress("127.0.0.1", 0), 0);

            server.createContext("/api/geo", exchange -> {

                String path = exchange.getRequestURI().getPath();
                String query = exchange.getRequestURI().getQuery();

                String body = switch (path) {

                    case "/api/geo/products" -> """
                            [{"series":"6M","segment":"utility"},
                             {"series":"5M","segment":"utility"}]
                            """;

                    case "/api/geo/h3/crops" -> """
                            ["WEIN","KÖRNERMAIS"]
                            """;

                    case "/api/geo/h3/enriched" -> """
                            [
                              {
                                "h3Index":"861e32757ffffff",
                                "state":"Oberösterreich",
                                "hasCropData":true,
                                "totalAreaHa":2600,
                                "cropCategories":{
                                  "vineyard":{"name":"Weinbau","area_ha":2}
                                }
                              },
                              {
                                "h3Index":"861e02cf7ffffff",
                                "state":"Burgenland",
                                "hasCropData":true,
                                "totalAreaHa":3000,
                                "cropCategories":{
                                  "vineyard":{"name":"Weinbau","area_ha":450}
                                }
                              },
                              {
                                "h3Index":"861e14857ffffff",
                                "state":"Niederösterreich",
                                "hasCropData":true,
                                "cropCategories":{
                                  "vineyard":{"name":"Weinbau","area_ha":0}
                                }
                              },
                              {
                                "h3Index":"861e10517ffffff",
                                "state":"Kärnten",
                                "hasCropData":false
                              }
                            ]
                            """;

                    case "/api/geo/products/potential" ->
                            "series=6M".equals(query) ? """
                                    [
                                      {
                                        "h3Index":"861e32757ffffff",
                                        "productPotentialScore":82.8,
                                        "syntheticFarmCount":30
                                      },
                                      {
                                        "h3Index":"861e02cf7ffffff",
                                        "productPotentialScore":90,
                                        "syntheticFarmCount":20
                                      },
                                      {
                                        "h3Index":"861e14857ffffff",
                                        "productPotentialScore":99,
                                        "syntheticFarmCount":50
                                      },
                                      {
                                        "h3Index":"861e10517ffffff",
                                        "productPotentialScore":95,
                                        "syntheticFarmCount":40
                                      }
                                    ]
                                    """ : null;

                    case "/api/geo/h3/861e32757ffffff/details" -> """
                            {
                              "h3Index":"861e32757ffffff",
                              "regionalProfile":{
                                "dominant_agricultural_state":"Oberösterreich",
                                "total_recorded_area_ha":2600
                              },
                              "machineProfile":{
                                "synthetic_tractor_count":233
                              },
                              "syntheticData":true,
                              "sources":{"agriculture":"INVEKOS 2024"}
                            }
                            """;

                    case "/api/geo/h3/861e32757ffffff/products" ->
                            query == null ? """
                                    {
                                      "dataType":"synthetic",
                                      "products":[
                                        {"series":"6M","productPotentialScore":82.8}
                                      ]
                                    }
                                    """ : """
                                    {
                                      "dataType":"synthetic",
                                      "cropCategory":"vineyard",
                                      "hasCropModelData":false,
                                      "products":[]
                                    }
                                    """;

                    default -> null;
                };

                int status = body == null ? 404 : 200;

                byte[] bytes = (body == null ? "{}" : body)
                        .getBytes(StandardCharsets.UTF_8);

                exchange.getResponseHeaders().set(
                        "Content-Type", "application/json");

                exchange.sendResponseHeaders(status, bytes.length);

                try (var output = exchange.getResponseBody()) {
                    output.write(bytes);
                }
            });

            server.start();

            return Map.of("terramax.mcp.geo-url",
                    "http://127.0.0.1:" + server.getAddress().getPort());

        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    @Override
    public void stop() {
        if (server != null) {
            server.stop(0);
        }
    }
}
