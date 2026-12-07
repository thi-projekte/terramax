package de.thi.terramax;

import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;

@QuarkusTest
class ProductGeoResourceTest {

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    void salesCanAccessProductCatalog() {
        given()
                .when().get("/api/geo/products")
                .then().statusCode(200);
    }

    @Test
    @TestSecurity(user = "dealer", roles = Roles.DEALER_PRINCIPAL)
    void dealerCanAccessProductCatalog() {
        given()
                .when().get("/api/geo/products")
                .then().statusCode(200);
    }

    @Test
    void anonymousCannotAccessProductCatalog() {
        given()
                .when().get("/api/geo/products")
                .then().statusCode(401);
    }

    @Test
    @TestSecurity(user = "user")
    void userWithoutRoleCannotAccessProductCatalog() {
        given()
                .when().get("/api/geo/products")
                .then().statusCode(403);
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    void missingSeriesReturnsBadRequest() {
        given()
                .when().get("/api/geo/products/potential")
                .then().statusCode(400);
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    void blankSeriesReturnsBadRequest() {
        given()
                .queryParam("series", " ")
                .when().get("/api/geo/products/potential")
                .then().statusCode(400);
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    void unknownSeriesReturnsNotFound() {
        given()
                .queryParam("series", "UNKNOWN_SERIES")
                .when().get("/api/geo/products/potential")
                .then().statusCode(404);
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    void unknownCellReturnsNotFound() {
        given()
                .when().get("/api/geo/h3/unknown/products")
                .then().statusCode(404);
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    void unknownCellWithCropReturnsNotFound() {
        given()
                .queryParam("crop", "orchard")
                .when().get("/api/geo/h3/unknown/products")
                .then().statusCode(404);
    }

    @Test
    void anonymousCannotAccessProductPotential() {
        given()
                .queryParam("series", "5ML")
                .when().get("/api/geo/products/potential")
                .then().statusCode(401);
    }

    @Test
    @TestSecurity(user = "user")
    void userWithoutRoleCannotAccessRegionalProducts() {
        given()
                .when().get("/api/geo/h3/unknown/products")
                .then().statusCode(403);
    }
}
