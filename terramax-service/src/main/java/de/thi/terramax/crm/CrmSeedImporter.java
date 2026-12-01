package de.thi.terramax.crm;

import com.fasterxml.jackson.databind.ObjectMapper;
import de.thi.terramax.customer.Customer;
import de.thi.terramax.seed.SeedImporter;
import io.quarkus.runtime.StartupEvent;
import jakarta.annotation.Priority;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

/**
 * Legt beim Start synthetische CRM-Daten (#128) für die Kunden des Händlers {@code terramax.crm-seed.dealer-id} an,
 * solange es kein echtes CRM gibt. Die Daten kommen aus {@code terramax.crm-seed.file} (mit NVIDIA NeMo Data Designer
 * erzeugt, siehe {@link CrmSeedFile}); Kunden, die dort fehlen, bekommen Daten aus {@link SyntheticCrmGenerator}. Alles
 * ist als {@code synthetic} markiert. Gleiches Muster wie {@link SeedImporter}: Angelegt wird nur für Kunden, die noch
 * keinen CRM-Stand haben; bestehende Einträge werden nie überschrieben. Läuft deshalb nach dem Kunden-Import.
 * <p>
 * Die Zeitpunkte zählen vom Tag des Imports zurück. Abschaltbar über {@code terramax.crm-seed.enabled=false} bzw.
 * {@code TERRAMAX_CRM_SEED_ENABLED=false}, sobald echte CRM-Daten kommen.
 */
@ApplicationScoped
public class CrmSeedImporter {

    /** Nach dem Import der Händler und Kunden. */
    public static final int STARTUP_PRIORITY = SeedImporter.STARTUP_PRIORITY + 100;

    private static final Logger LOG = Logger.getLogger(CrmSeedImporter.class);

    @ConfigProperty(name = "terramax.crm-seed.enabled", defaultValue = "true")
    boolean enabled;

    @ConfigProperty(name = "terramax.crm-seed.dealer-id", defaultValue = "D-100")
    String dealerId;

    /** Startwert des Zufallsgenerators; gleicher Wert ergibt dieselben Daten. */
    @ConfigProperty(name = "terramax.crm-seed.random-seed", defaultValue = "128")
    long randomSeed;

    /** Mit Data Designer erzeugte Profile; leer = nur {@link SyntheticCrmGenerator}. */
    @ConfigProperty(name = "terramax.crm-seed.file")
    Optional<String> seedFile;

    @Inject
    Clock clock;

    @Inject
    ObjectMapper objectMapper;

    void onStart(@Observes @Priority(STARTUP_PRIORITY) StartupEvent event) {
        if (!enabled) {
            LOG.info("Synthetisches CRM ist deaktiviert (terramax.crm-seed.enabled=false)");
            return;
        }
        importAll();
    }

    /** @return Anzahl der Kunden, für die CRM-Daten angelegt wurden */
    @Transactional
    public int importAll() {
        OffsetDateTime now = OffsetDateTime.now(clock);
        List<Customer> customers = Customer.listByDealer(dealerId);
        Map<String, SyntheticCrmGenerator.Profile> fromFile = readSeedFile();
        int created = 0;
        int createdFromFile = 0;
        for (Customer customer : customers) {
            if (CrmStatus.findByCustomer(customer.id).isPresent()) {
                continue;
            }
            String key = customer.externalId != null ? customer.externalId : "id-" + customer.id;
            SyntheticCrmGenerator.Profile profile = fromFile.get(key);
            if (profile == null) {
                profile = SyntheticCrmGenerator.generate(randomSeed, key);
            } else {
                createdFromFile++;
            }

            CrmStatus status = new CrmStatus();
            status.customer = customer;
            status.funnelStage = profile.funnelStage();
            status.purchaseInterest = profile.purchaseInterest();
            status.synthetic = true;
            status.persist();

            for (SyntheticCrmGenerator.Activity a : profile.activities()) {
                CrmActivity activity = new CrmActivity();
                activity.customer = customer;
                activity.type = a.type();
                activity.occurredAt = now.minusDays(a.daysAgo());
                activity.summary = a.summary();
                activity.synthetic = true;
                activity.persist();
            }
            created++;
        }
        LOG.infof("Synthetisches CRM (Händler %s): %d Kunden neu, davon %d aus Datei, %d schon vorhanden", dealerId,
                created, createdFromFile, customers.size() - created);
        return created;
    }

    private Map<String, SyntheticCrmGenerator.Profile> readSeedFile() {
        if (seedFile.isEmpty() || seedFile.get().isBlank()) {
            return Map.of();
        }
        return CrmSeedFile.read(objectMapper, seedFile.get());
    }
}
