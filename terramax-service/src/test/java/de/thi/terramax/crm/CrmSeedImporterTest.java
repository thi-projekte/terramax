package de.thi.terramax.crm;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.ObjectMapper;
import de.thi.terramax.TestData;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Synthetisches CRM für die Kunden des Testhändlers D-100 (huber, maier, ohneKoordinaten). Der Kunde fremd gehört zu
 * D-200 und bekommt keine Daten. Die Testkunden stehen nicht in der Data-Designer-Datei und kommen deshalb aus
 * {@link SyntheticCrmGenerator}; ein Kunde mit der ID MOCK-003 bekommt sein Profil aus der Datei.
 */
@QuarkusTest
class CrmSeedImporterTest {

    @Inject
    TestData testData;

    @Inject
    CrmSeedImporter crmSeedImporter;

    @Inject
    ObjectMapper objectMapper;

    private TestData.Fixture fixture;

    @BeforeEach
    void setUp() {
        fixture = testData.reset();
    }

    @Test
    void createsStatusAndHistoryForEveryCustomerOfTheDealer() {
        assertEquals(3, crmSeedImporter.importAll());

        QuarkusTransaction.requiringNew().run(() -> {
            assertEquals(3, CrmStatus.count());
            assertEquals(3, CrmStatus.count("synthetic", true));
            for (long id : new long[] { fixture.huber(), fixture.maier(), fixture.ohneKoordinaten() }) {
                assertTrue(CrmStatus.findByCustomer(id).isPresent());
                assertTrue(CrmActivity.count("customer.id = ?1 and synthetic = true", id) > 0);
            }
            assertTrue(CrmStatus.findByCustomer(fixture.fremd()).isEmpty());
            assertEquals(0, CrmActivity.count("customer.id", fixture.fremd()));
        });
    }

    @Test
    void secondRunChangesNothing() {
        crmSeedImporter.importAll();
        long before = QuarkusTransaction.requiringNew().call(() -> CrmActivity.count());

        assertEquals(0, crmSeedImporter.importAll());
        long after = QuarkusTransaction.requiringNew().call(() -> CrmActivity.count());
        assertEquals(before, after);
    }

    @Test
    void sameDataOnEveryImport() {
        crmSeedImporter.importAll();
        String first = snapshot();

        testData.reset();
        crmSeedImporter.importAll();

        assertEquals(first, snapshot());
    }

    @Test
    void customerFromDataDesignerFileGetsItsProfile() {
        long id = testData.addCustomer("MOCK-003", "Testbetrieb 03", 48.1, 16.5);
        Map<String, SyntheticCrmGenerator.Profile> file = CrmSeedFile.read(objectMapper, "data/synthetic_crm.json");
        SyntheticCrmGenerator.Profile expected = file.get("MOCK-003");

        assertEquals(4, crmSeedImporter.importAll());

        QuarkusTransaction.requiringNew().run(() -> {
            CrmStatus status = CrmStatus.findByCustomer(id).orElseThrow();
            assertEquals(expected.funnelStage(), status.funnelStage);
            assertEquals(expected.purchaseInterest(), status.purchaseInterest);
            // Datei älteste zuerst, API neueste zuerst
            List<String> expectedSummaries = expected.activities().reversed().stream().map(a -> a.summary()).toList();
            List<String> summaries = CrmActivity.listByCustomer(id).stream().map(a -> a.summary).toList();
            assertEquals(expectedSummaries, summaries);
        });
    }

    /** Stufe, Interesse und Anzahl der Einträge je Kunde, sortiert nach Kundennummer. */
    private static String snapshot() {
        return QuarkusTransaction.requiringNew().call(() -> CrmStatus.<CrmStatus> listAll().stream()
                .map(s -> s.customer.externalId + ":" + s.funnelStage + ":" + s.purchaseInterest + ":"
                        + CrmActivity.count("customer.id", s.customer.id))
                .sorted().reduce("", (a, b) -> a + b + "\n"));
    }
}
