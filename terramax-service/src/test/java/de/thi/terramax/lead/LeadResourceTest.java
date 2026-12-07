package de.thi.terramax.lead;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.hamcrest.Matchers.startsWith;

import de.thi.terramax.TestData;
import de.thi.terramax.security.Roles;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.quarkus.test.security.oidc.Claim;
import io.quarkus.test.security.oidc.OidcSecurity;
import jakarta.inject.Inject;
import java.time.OffsetDateTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
@TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
@OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
        @Claim(key = "dealer_id", value = TestData.DEALER) })
class LeadResourceTest {

    private static final String CARD = """
            {"source": "MESSE", "eventName": "Agraria Wels 2026",
             "contact": {"name": " Josef Maier ", "company": "Hof Maier GbR", "role": "Betriebsleiter",
                         "phone": "+43 664 1234567", "email": "maier@example.at",
                         "street": "Hauptstraße 1", "postalCode": "4600", "city": "Wels"},
             "latitude": 48.16, "longitude": 14.03,
             "comment": "Interesse an 8R 410", "transcript": "Interesse an acht R vierhundertzehn"}""";

    @Inject
    TestData testData;

    private TestData.Fixture fixture;

    @BeforeEach
    void setUp() {
        fixture = testData.reset();
    }

    @Test
    void createsNewLeadFromBusinessCard() {
        given().contentType("application/json").body(CARD).when().post("/leads").then().statusCode(201)
                .body("customerId", notNullValue()).body("newCustomer", is(true)).body("status", is("LEAD"))
                .body("name", is("Hof Maier GbR")).body("source", is("MESSE")).body("city", is("Wels"))
                .body("latitude", is(48.16f)).body("contact.name", is("Josef Maier"))
                .body("contact.email", is("maier@example.at")).body("note.comment", is("Interesse an 8R 410"))
                .body("note.eventName", is("Agraria Wels 2026")).body("note.createdBy", is(TestData.SALES_SUB))
                .body("note.createdByName", is("Sam Sales")).body("note.createdAt", notNullValue());

        given().when().get("/leads").then().statusCode(200).body("$", hasSize(1))
                .body("[0].name", is("Hof Maier GbR")).body("[0].newCustomer", is(false))
                .body("[0].contact.name", is("Josef Maier")).body("[0].note.comment", is("Interesse an 8R 410"));
    }

    @Test
    void withoutCompanyTheNameBecomesTheCustomerAndSourceDefaultsToMesse() {
        given().contentType("application/json").body("""
                {"contact": {"name": "Anna Berger"}}""").when().post("/leads").then().statusCode(201)
                .body("name", is("Anna Berger")).body("source", is("MESSE")).body("note.comment", nullValue());
    }

    @Test
    void onlyCompanyCreatesLeadWithoutContact() {
        given().contentType("application/json").body("""
                {"contact": {"company": "Agrar Huber KG"}, "comment": "Prospekt mitgenommen"}""").when()
                .post("/leads").then().statusCode(201).body("name", is("Agrar Huber KG")).body("contact", nullValue())
                .body("note.comment", is("Prospekt mitgenommen"));
    }

    @Test
    void attachesToExistingCustomerAndKeepsItsStatus() {
        given().contentType("application/json").body("""
                {"contact": {"name": "Herr Huber", "street": "Feldweg 2", "city": "Wels"},
                 "latitude": 1.0, "longitude": 1.0, "comment": "Auf der Messe getroffen",
                 "existingCustomerId": %d}""".formatted(fixture.huber())).when().post("/leads").then()
                .statusCode(201).body("customerId", is((int) fixture.huber())).body("newCustomer", is(false))
                .body("status", is("CUSTOMER")).body("name", is("Hof Huber")).body("street", is("Feldweg 2"))
                // Vorhandene Koordinaten bleiben
                .body("latitude", is(48.20f)).body("contact.name", is("Herr Huber"));

        given().when().get("/leads").then().statusCode(200).body("$", hasSize(0));
        given().when().get("/customers").then().statusCode(200)
                .body("name", contains("Hof Huber", "Hof Maier", "Hof ohne Koordinaten"));
    }

    @Test
    void customerOfOtherDealerIsNotFound() {
        given().contentType("application/json").body("""
                {"contact": {"name": "X"}, "existingCustomerId": %d}""".formatted(fixture.fremd())).when()
                .post("/leads").then().statusCode(404);
    }

    @Test
    void invalidRequestsAreBadRequest() {
        given().contentType("application/json").body("{}").when().post("/leads").then().statusCode(400)
                .body("error", containsString("Name oder Firma"));
        given().contentType("application/json").body("""
                {"contact": {"name": " ", "company": ""}}""").when().post("/leads").then().statusCode(400);
        given().contentType("application/json").body("""
                {"contact": {"name": "X"}, "latitude": 48.1}""").when().post("/leads").then().statusCode(400)
                .body("error", containsString("gemeinsam"));
        given().contentType("application/json").body("""
                {"contact": {"name": "X"}, "comment": "%s"}""".formatted("a".repeat(2_001))).when().post("/leads")
                .then().statusCode(400).body("error", containsString("Kommentar"));
        given().contentType("application/json").body("""
                {"contact": {"name": "X"}, "source": "UNBEKANNT"}""").when().post("/leads").then().statusCode(400);
    }

    @Test
    void leadsOfOtherDealersAreNotListed() {
        testData.addLead("Eigener Lead", null, null);
        given().when().get("/leads").then().statusCode(200).body("name", contains("Eigener Lead"))
                .body("[0].note", nullValue());
    }

    @Test
    void listShowsNameOfCreator() {
        long colleagueLead = testData.addLead("Lead vom Kollegen", null, null);
        testData.addLeadNote(colleagueLead, OffsetDateTime.now(), null, "Messe", TestData.COLLEAGUE_SUB);
        long unknownLead = testData.addLead("Lead ohne Mitarbeiter", null, null);
        testData.addLeadNote(unknownLead, OffsetDateTime.now(), null, "Import", "sub-unbekannt");

        given().when().get("/leads").then().statusCode(200)
                .body("find { it.name == 'Lead vom Kollegen' }.note.createdByName", is("Kim Kollege"))
                .body("find { it.name == 'Lead ohne Mitarbeiter' }.note.createdBy", is("sub-unbekannt"))
                .body("find { it.name == 'Lead ohne Mitarbeiter' }.note.createdByName", nullValue());
    }

    @Test
    @TestSecurity(user = "dealer", roles = { Roles.DEALER_PRINCIPAL, Roles.SALES_PROFESSIONAL })
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.PRINCIPAL_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void dealerPrincipalSeesWhichSalesProfessionalCapturedTheLead() {
        long lead = testData.addLead("Lead von Sam", null, null);
        testData.addLeadNote(lead, OffsetDateTime.now(), null, "Messe");

        given().when().get("/leads").then().statusCode(200).body("name", contains("Lead von Sam"))
                .body("[0].note.createdByName", is("Sam Sales"));
    }

    private int createFromCard() {
        return given().contentType("application/json").body(CARD).when().post("/leads").then().statusCode(201)
                .extract().path("customerId");
    }

    private static void status(int id, String body, int expected) {
        given().contentType("application/json").body(body).when().put("/leads/" + id + "/status").then()
                .statusCode(expected);
    }

    @Test
    void updatesDataFollowUpAndContactOfLatestCapture() {
        int id = createFromCard();
        given().contentType("application/json").body("""
                {"name": " Hof Maier KG ", "street": "", "postalCode": "4600", "city": "Wels",
                 "contact": {"name": "Maria Maier", "phone": "+43 660 1"},
                 "followUpOn": "2026-12-10", "followUpNote": "Angebot besprechen"}""").when().put("/leads/" + id)
                .then().statusCode(200).body("name", is("Hof Maier KG")).body("street", nullValue())
                .body("latitude", nullValue()).body("followUpOn", is("2026-12-10"))
                .body("followUpNote", is("Angebot besprechen")).body("contact.name", is("Maria Maier"))
                .body("contact.role", nullValue()).body("contact.phone", is("+43 660 1"))
                .body("status", is("LEAD"));

        given().when().get("/leads").then().statusCode(200).body("[0].followUpOn", is("2026-12-10"))
                .body("[0].contact.name", is("Maria Maier"));

        // Ohne contact bleibt der Ansprechpartner, leeres Follow-up wird gelöscht
        given().contentType("application/json").body("""
                {"name": "Hof Maier KG"}""").when().put("/leads/" + id).then().statusCode(200)
                .body("contact.name", is("Maria Maier")).body("followUpOn", nullValue())
                .body("followUpNote", nullValue());
    }

    @Test
    void addsContactWhenCaptureHadNone() {
        int id = given().contentType("application/json").body("""
                {"contact": {"company": "Agrar Huber KG"}}""").when().post("/leads").then().statusCode(201)
                .extract().path("customerId");
        given().contentType("application/json").body("""
                {"name": "Agrar Huber KG", "contact": {"name": "Franz Huber"}}""").when().put("/leads/" + id)
                .then().statusCode(200).body("contact.name", is("Franz Huber"));
    }

    @Test
    void invalidUpdatesAreRejected() {
        int id = createFromCard();
        given().contentType("application/json").body("{\"name\": \" \"}").when().put("/leads/" + id).then()
                .statusCode(400).body("error", containsString("Name fehlt"));
        given().contentType("application/json").body("{\"name\": \"X\", \"contact\": {\"name\": \"\"}}").when()
                .put("/leads/" + id).then().statusCode(400).body("error", containsString("Ansprechpartners"));
        given().contentType("application/json").body("{\"name\": \"X\", \"latitude\": 48.1}").when()
                .put("/leads/" + id).then().statusCode(400);
        given().contentType("application/json").body("{\"name\": \"X\", \"followUpOn\": \"morgen\"}").when()
                .put("/leads/" + id).then().statusCode(400);
        // Lead ohne Erfassung hat keinen Ansprechpartner, an den sich etwas hängen ließe
        long ohneErfassung = testData.addLead("Ohne Erfassung", null, null);
        given().contentType("application/json").body("{\"name\": \"X\", \"contact\": {\"name\": \"Y\"}}").when()
                .put("/leads/" + ohneErfassung).then().statusCode(409);
    }

    @Test
    void statusWorkflowQualifyLoseReopenConvert() {
        int id = createFromCard();
        given().contentType("application/json").body("{\"name\": \"Hof Maier GbR\", \"followUpOn\": \"2026-12-10\"}")
                .when().put("/leads/" + id).then().statusCode(200);

        given().contentType("application/json").body("{\"status\": \"QUALIFIED\"}").when()
                .put("/leads/" + id + "/status").then().statusCode(200).body("status", is("QUALIFIED"))
                .body("statusChangedAt", notNullValue()).body("followUpOn", is("2026-12-10"))
                .body("contact.name", is("Josef Maier"));

        given().contentType("application/json").body("{\"status\": \"LOST\", \"lostReason\": \"Kauft woanders\"}")
                .when().put("/leads/" + id + "/status").then().statusCode(200).body("status", is("LOST"))
                .body("lostReason", is("Kauft woanders")).body("followUpOn", nullValue());
        // Verlorene Leads stehen weiter in der Liste
        given().when().get("/leads").then().statusCode(200).body("status", contains("LOST"));

        // Von LOST nicht direkt zum Kunden
        status(id, "{\"status\": \"CUSTOMER\"}", 409);
        given().contentType("application/json").body("{\"status\": \"LEAD\"}").when()
                .put("/leads/" + id + "/status").then().statusCode(200).body("status", is("LEAD"))
                .body("lostReason", nullValue());

        given().contentType("application/json").body("{\"status\": \"CUSTOMER\"}").when()
                .put("/leads/" + id + "/status").then().statusCode(200).body("status", is("CUSTOMER"));
        // Jetzt Bestandskunde: in der Kundenliste, nicht mehr unter /leads, hier nicht mehr änderbar
        given().when().get("/leads").then().statusCode(200).body("$", hasSize(0));
        given().when().get("/customers").then().statusCode(200).body("name", hasItem(
                "Hof Maier GbR"));
        status(id, "{\"status\": \"LEAD\"}", 409);
        given().contentType("application/json").body("{\"name\": \"X\"}").when().put("/leads/" + id).then()
                .statusCode(409);
    }

    @Test
    void invalidStatusRequestsAreRejected() {
        int id = createFromCard();
        status(id, "{}", 400);
        status(id, "{\"status\": \"UNBEKANNT\"}", 400);
        status(id, "{\"status\": \"QUALIFIED\", \"lostReason\": \"x\"}", 400);
        // Derselbe Status ändert nichts
        given().contentType("application/json").body("{\"status\": \"LEAD\"}").when()
                .put("/leads/" + id + "/status").then().statusCode(200).body("statusChangedAt", nullValue());
    }

    @Test
    void existingCustomersAndForeignLeadsCannotBeChanged() {
        status((int) fixture.huber(), "{\"status\": \"LOST\"}", 409);
        status((int) fixture.fremd(), "{\"status\": \"LOST\"}", 404);
        status(999_999, "{\"status\": \"LOST\"}", 404);
        given().contentType("application/json").body("{\"name\": \"X\"}").when().put("/leads/" + fixture.fremd())
                .then().statusCode(404);
    }

    @Test
    void exportsLeadsAsCsvForExcelAndCrm() {
        given().contentType("application/json").body(CARD).when().post("/leads").then().statusCode(201);

        given().when().get("/leads/export").then().statusCode(200)
                .contentType(startsWith("text/csv"))
                .header("Content-Disposition", containsString("leads.csv"))
                .body(startsWith("\uFEFFKunden-ID;Name;Status;"))
                .body(containsString(";Hof Maier GbR;LEAD;MESSE;Hauptstraße 1;4600;Wels;Josef Maier;Betriebsleiter;"
                        + "'+43 664 1234567;maier@example.at;Agraria Wels 2026;Interesse an 8R 410;"));
    }

    @Test
    void exportEscapesSemicolonsAndBlocksFormulas() {
        given().contentType("application/json").body("""
                {"contact": {"company": "Hof Test"}, "comment": "=1+1; zweite Spalte"}""").when()
                .post("/leads").then().statusCode(201);

        given().when().get("/leads/export").then().statusCode(200)
                .body(containsString(";\"'=1+1; zweite Spalte\";"));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = @Claim(key = "sub", value = TestData.SALES_SUB))
    void withoutDealerIdIsForbidden() {
        given().contentType("application/json").body(CARD).when().post("/leads").then().statusCode(403);
        given().when().get("/leads").then().statusCode(403);

        given().when().get("/leads/export").then().statusCode(403);
    }

    @Test
    @TestSecurity(user = "engine", roles = Roles.PROCESS_ENGINE)
    @OidcSecurity(claims = @Claim(key = "sub", value = TestData.ENGINE_SUB))
    void processEngineHasNoAccess() {
        given().contentType("application/json").body(CARD).when().post("/leads").then().statusCode(403);
    }
}
