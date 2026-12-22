package de.thi.terramax.outlook;

import static io.restassured.RestAssured.given;

import de.thi.terramax.security.Roles;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.QuarkusTestProfile;
import io.quarkus.test.junit.TestProfile;
import io.quarkus.test.security.TestSecurity;
import java.util.Map;
import org.junit.jupiter.api.Test;

@QuarkusTest
@TestProfile(OutlookCallbackOriginTest.CorsProfile.class)
class OutlookCallbackOriginTest {

    public static class CorsProfile implements QuarkusTestProfile {
        @Override
        public Map<String, String> getConfigOverrides() {
            return Map.of(
                    "quarkus.http.cors.enabled", "true",
                    "quarkus.http.cors.origins",
                    "http://localhost:5173,https://login.microsoftonline.com,https://login.live.com,null");
        }
    }

    private static final String[] CALLBACK_ORIGINS = {
            "https://login.microsoftonline.com",
            "https://login.live.com",
            "null"
    };

    @Test
    void rejectsInvalidGetCallback() {
        given().get("/outlook/callback")
                .then().statusCode(400);
    }

    @Test
    void rejectsInvalidPostCallbackFromAllowedOrigins() {
        for (String origin : CALLBACK_ORIGINS) {
            given().header("Origin", origin)
                    .contentType("application/x-www-form-urlencoded")
                    .formParam("state", "invalid-test")
                    .post("/outlook/callback")
                    .then().statusCode(400);
        }
    }

    @Test
    void rejectsUnknownOrigin() {
        given().header("Origin", "https://example.com")
                .contentType("application/x-www-form-urlencoded")
                .formParam("state", "invalid-test")
                .post("/outlook/callback")
                .then().statusCode(403);
    }

    @Test
    @TestSecurity(user = "sales", roles = Roles.SALES_PROFESSIONAL)
    void callbackOriginsCannotAccessOtherEndpoints() {
        for (String origin : CALLBACK_ORIGINS) {
            given().header("Origin", origin)
                    .get("/outlook/status")
                    .then().statusCode(403);

            given().header("Origin", origin)
                    .contentType("application/json")
                    .body("{}")
                    .post("/outlook/send")
                    .then().statusCode(403);
        }
    }
}
