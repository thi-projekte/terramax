package de.thi.terramax.crm;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import de.thi.terramax.TestData;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Synthetisches CRM für die Kunden des Testhändlers D-100 (huber, maier, ohneKoordinaten). Der Kunde fremd gehört zu
 * D-200 und bekommt keine Daten.
 */
@QuarkusTest
class CrmSeedImporterTest {

    @Inject
    TestData testData;

    @Inject
    CrmSeedImporter crmSeedImporter;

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

    /** Stufe, Interesse und Anzahl der Einträge je Kunde, sortiert nach Kundennummer. */
    private static String snapshot() {
        return QuarkusTransaction.requiringNew().call(() -> CrmStatus.<CrmStatus> listAll().stream()
                .map(s -> s.customer.externalId + ":" + s.funnelStage + ":" + s.purchaseInterest + ":"
                        + CrmActivity.count("customer.id", s.customer.id))
                .sorted().reduce("", (a, b) -> a + b + "\n"));
    }
}
