package de.thi.terramax;

import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;

@QuarkusTest
class EnrichedGeoResourceTest {

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    void salesCanAccessEnrichedCells() {
        given()
                .when().get("/api/geo/h3/enriched")
                .then().statusCode(200);
    }

    @Test
    @TestSecurity(user = "dealer", roles = Roles.DEALER_PRINCIPAL)
    void dealerCanAccessEnrichedCells() {
        given()
                .when().get("/api/geo/h3/enriched")
                .then().statusCode(200);
    }

    @Test
    void anonymousCannotAccessEnrichedCells() {
        given()
                .when().get("/api/geo/h3/enriched")
                .then().statusCode(401);
    }

    @Test
    @TestSecurity(user = "user")
    void userWithoutRoleCannotAccessEnrichedCells() {
        given()
                .when().get("/api/geo/h3/enriched")
                .then().statusCode(403);
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    void salesCanAccessCropTypes() {
        given()
                .when().get("/api/geo/h3/crops")
                .then().statusCode(200);
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    void missingCropParameterReturnsBadRequest() {
        given()
                .when().get("/api/geo/h3/crop-areas")
                .then().statusCode(400);
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    void unknownCellReturnsNotFound() {
        given()
                .when().get("/api/geo/h3/unknown/details")
                .then().statusCode(404);
    }
}
