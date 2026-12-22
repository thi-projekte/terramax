package de.thi.terramax.mcp;

import io.quarkiverse.mcp.server.Tool;
import jakarta.annotation.security.RolesAllowed;
import jakarta.enterprise.context.ApplicationScoped;

@ApplicationScoped
@RolesAllowed({ "sales_professional", "dealer_principal" })
public class MapTools {

    @Tool(name = "list_layers", description = "Listet die verfügbaren Kartenebenen und ihre technischen Schlüssel auf.")
    public String listLayers() {
        return """
                territories: Vertriebsgebiete (Beispieldaten)
                customers: Kunden (synthetische Testdaten)
                leads: Offene und qualifizierte Leads
                leadsLost: Verlorene Leads
                whiteSpots: Potenzielle Marktlücken (Modell)
                marketGrid: H3-Marktraster (INVEKOS 2024)
                competitor: Wettbewerber
                mixedCompetitor: Mehrmarken-Händler
                johnDeere: John-Deere-Standorte (Beispieldaten)
                isochrones: Fahrzeitzonen (60 Minuten)
                coverageGaps: Versorgungslücken (Modell)
                """;
    }
}
