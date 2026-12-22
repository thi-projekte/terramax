package de.thi.terramax.followup;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;

import de.thi.terramax.TestData;
import de.thi.terramax.protocol.VisitorProtocol;
import de.thi.terramax.security.Roles;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.quarkus.test.security.oidc.Claim;
import io.quarkus.test.security.oidc.OidcSecurity;
import jakarta.inject.Inject;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
class FollowUpTaskResourceTest {
    @Inject
    TestData testData;
    private TestData.Fixture f;

    @BeforeEach
    void setUp() {
        f = testData.reset();
    }

    private static Map<String, Object> selection(String title) {
        return Map.of("tasks", List.of(Map.of("title", title, "dueOn", "2026-12-30")));
    }

    private long createOwn() {
        Number id = given().contentType("application/json").body(selection("Angebot schicken"))
                .post("/follow-up-tasks/from-protocol/{id}", f.ownProtocol()).then().statusCode(200)
                .body("[0].status", is("OPEN")).body("[0].customerId", is((int) f.huber()))
                .extract().path("[0].id");
        return id.longValue();
    }

    private long seedColleagueTask() {
        return QuarkusTransaction.requiringNew().call(() -> {
            FollowUpTask task = new FollowUpTask();
            task.protocol = VisitorProtocol.findById(f.colleagueProtocol());
            task.customerId = f.huber();
            task.customerName = "Hof Huber";
            task.ownerSubject = TestData.COLLEAGUE_SUB;
            task.title = "Angebot schicken";
            task.createdAt = OffsetDateTime.now();
            task.persistAndFlush();
            return task.id;
        });
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void createListAndCompleteAreIdempotentAndOwnerScoped() {
        long colleague = seedColleagueTask();
        long own = createOwn();
        org.junit.jupiter.api.Assertions.assertEquals(own, createOwn());
        given().get("/follow-up-tasks").then().statusCode(200)
                .body("size()", is(1)).body("[0].id", is((int) own));
        given().contentType("application/json").post("/follow-up-tasks/{id}/complete", colleague).then()
                .statusCode(404);
        given().contentType("application/json").post("/follow-up-tasks/{id}/complete", own).then().statusCode(200)
                .body("status", is("COMPLETED")).body("completedAt", notNullValue());
        String completedAt = given().contentType("application/json").post("/follow-up-tasks/{id}/complete", own).then()
                .statusCode(200)
                .body("status", is("COMPLETED")).extract().path("completedAt");
        given().contentType("application/json").post("/follow-up-tasks/{id}/complete", own).then().statusCode(200)
                .body("completedAt", is(completedAt));
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.SALES_SUB),
            @Claim(key = "dealer_id", value = TestData.DEALER) })
    void rejectsInventedAndDuplicateTitlesAndForeignProtocol() {
        given().contentType("application/json").body(selection("Nicht im Protokoll"))
                .post("/follow-up-tasks/from-protocol/{id}", f.ownProtocol()).then().statusCode(400);
        given().contentType("application/json").body(Map.of("tasks", List.of(
                Map.of("title", "Angebot schicken"), Map.of("title", "Angebot schicken"))))
                .post("/follow-up-tasks/from-protocol/{id}", f.ownProtocol()).then().statusCode(400);
        given().contentType("application/json").body(selection("Angebot schicken"))
                .post("/follow-up-tasks/from-protocol/{id}", f.colleagueProtocol()).then().statusCode(404);
        given().get("/follow-up-tasks").then().statusCode(200).body("size()", is(0));
    }

    @Test
    @TestSecurity(user = "other", roles = Roles.SALES_PROFESSIONAL)
    @OidcSecurity(claims = { @Claim(key = "sub", value = TestData.OTHER_SUB),
            @Claim(key = "dealer_id", value = TestData.OTHER_DEALER) })
    void foreignDealerCannotReadOrCompleteTasks() {
        long id = seedColleagueTask();
        given().contentType("application/json").body(selection("Angebot schicken"))
                .post("/follow-up-tasks/from-protocol/{id}", f.ownProtocol()).then().statusCode(404);
        given().contentType("application/json").post("/follow-up-tasks/{id}/complete", id).then().statusCode(404);
        given().get("/follow-up-tasks").then().statusCode(200).body("size()", is(0));
    }
}
