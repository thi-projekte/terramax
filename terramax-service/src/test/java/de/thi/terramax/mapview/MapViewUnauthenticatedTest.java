package de.thi.terramax.mapview;

import static io.restassured.RestAssured.given;

import io.quarkus.test.junit.QuarkusTest;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Ohne Token: 401 für alle Endpunkte der Kartenansichten (ohne @TestSecurity, wie SecurityTest). */
@QuarkusTest
class MapViewUnauthenticatedTest {

    @ParameterizedTest
    @CsvSource({ "GET,/map-views", "GET,/map-views/1", "POST,/map-views", "PUT,/map-views/1",
            "DELETE,/map-views/1" })
    void withoutTokenReturnsUnauthorized(String method, String path) {
        given().contentType("application/json").body("{}").when().request(method, path).then().statusCode(401);
    }
}
