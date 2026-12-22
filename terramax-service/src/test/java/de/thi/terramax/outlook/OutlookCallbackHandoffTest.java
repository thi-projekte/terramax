package de.thi.terramax.outlook;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.time.Instant;

import org.junit.jupiter.api.Test;

class OutlookCallbackHandoffTest {

    private OutlookResource resource(Instant expiresAt) {
        OutlookResource resource = new OutlookResource() {
            @Override
            boolean configured() {
                return true;
            }
        };

        resource.registerPending(
                "test-user", "test-state", "test-verifier",
                "test-proof", expiresAt);

        return resource;
    }

    @Test
    void redirectDoesNotExposeAuthorizationCode() {
        var resource = resource(Instant.now().plusSeconds(300));

        var response = resource.callbackPost(
                "test-state", "test-authorization-code", null);

        assertEquals(303, response.getStatus());
        assertEquals("state=test-state", response.getLocation().getQuery());
        assertFalse(response.getLocation().toString()
                .contains("test-authorization-code"));
    }

    @Test
    void rejectsRepeatedPostCallback() {
        var resource = resource(Instant.now().plusSeconds(300));

        assertEquals(303, resource.callbackPost(
                "test-state", "test-code", null).getStatus());

        assertEquals(400, resource.callbackPost(
                "test-state", "another-code", null).getStatus());
    }

    @Test
    void rejectsExpiredCallback() {
        var resource = resource(Instant.now().minusSeconds(1));

        assertEquals(400, resource.callbackPost(
                "test-state", "test-code", null).getStatus());
    }

    @Test
    void rejectsGetBeforePostAndWrongBrowserProof() {
        var resource = resource(Instant.now().plusSeconds(300));

        assertEquals(400, resource.callback(
                "test-state", "test-proof").getStatus());

        assertEquals(303, resource.callbackPost(
                "test-state", "test-code", null).getStatus());

        assertEquals(400, resource.callback(
                "test-state", "wrong-proof").getStatus());
    }

    @Test
    void failedAuthorizationCanOnlyBeConsumedOnce() {
        var resource = resource(Instant.now().plusSeconds(300));

        assertEquals(303, resource.callbackPost(
                "test-state", null, "access_denied").getStatus());

        var first = resource.callback("test-state", "test-proof");

        assertEquals(400, first.getStatus());
        assertEquals("Outlook-Anmeldung wurde nicht abgeschlossen.",
                first.getEntity());

        var repeated = resource.callback("test-state", "test-proof");

        assertEquals(400, repeated.getStatus());
        assertEquals("Outlook-Anmeldesitzung ungültig oder abgelaufen.",
                repeated.getEntity());
    }
}
