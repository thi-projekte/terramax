package de.thi.terramax.outlook;

import static org.junit.jupiter.api.Assertions.*;

import java.time.Instant;

import org.junit.jupiter.api.Test;

class OutlookDeploymentConfigTest {

    private static final String LOCAL = "http://localhost:8088/outlook/callback";

    private static final String SERVER = "https://terramax-service.winfprojekt.de/outlook/callback";

    @Test
    void acceptsApprovedCallbackUrls() {
        assertTrue(OutlookResource.allowedRedirectUri(LOCAL));
        assertTrue(OutlookResource.allowedRedirectUri(SERVER));
    }

    @Test
    void rejectsUnapprovedCallbackUrls() {
        assertFalse(OutlookResource.allowedRedirectUri(""));
        assertFalse(OutlookResource.allowedRedirectUri(null));
        assertFalse(OutlookResource.allowedRedirectUri(
                "https://example.com/outlook/callback"));
        assertFalse(OutlookResource.allowedRedirectUri(
                "http://terramax-service.winfprojekt.de/outlook/callback"));
        assertFalse(OutlookResource.allowedRedirectUri(
                SERVER + "?code=test"));
    }

    @Test
    void usesSecureCookiesForServer() {
        assertEquals("", OutlookResource.cookieSecurity(LOCAL));
        assertEquals("; Secure", OutlookResource.cookieSecurity(SERVER));
    }

    @Test
    void serverCallbackKeepsAuthorizationCodeOutOfUrl() {
        OutlookResource resource = new OutlookResource() {
            @Override
            String redirectUri() {
                return SERVER;
            }
        };

        resource.registerPending(
                "test-user", "test-state", "test-verifier",
                "test-proof", Instant.now().plusSeconds(300));

        var response = resource.callbackPost(
                "test-state", "test-authorization-code", null);

        assertEquals(303, response.getStatus());
        assertEquals(
                SERVER + "?state=test-state",
                response.getLocation().toString());
    }

    @Test
    void serverCallbackClearsSecureCookie() {
        OutlookResource resource = new OutlookResource() {
            @Override
            String redirectUri() {
                return SERVER;
            }
        };

        var response = resource.callback(null, null);

        assertEquals(400, response.getStatus());
        assertTrue(response.getHeaderString("Set-Cookie")
                .contains("; Secure"));
        assertTrue(response.getHeaderString("Set-Cookie")
                .contains("Max-Age=0"));
    }
}
