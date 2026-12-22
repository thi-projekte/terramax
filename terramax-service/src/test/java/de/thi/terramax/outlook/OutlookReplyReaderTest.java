package de.thi.terramax.outlook;

import static org.junit.jupiter.api.Assertions.*;

import de.thi.terramax.email.EmailHistory;
import jakarta.ws.rs.WebApplicationException;
import java.time.OffsetDateTime;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

class OutlookReplyReaderTest {
    private static final String ORIGINAL = """
            {"value":[{"internetMessageId":"<original@example.invalid>","conversationId":"conv-1",
            "internetMessageHeaders":[{"name":"x-terramax-correlation-id","value":"corr-1"}],
            "toRecipients":[{"emailAddress":{"address":"receiver@example.invalid"}}]}]}
            """;

    private static final String INBOX = """
            {"value":[
            {"from":{"emailAddress":{"address":"receiver@example.invalid"}},"subject":"Older",
             "receivedDateTime":"2026-12-20T10:00:00Z","bodyPreview":"Test 1",
             "internetMessageHeaders":[{"name":"In-Reply-To","value":"<original@example.invalid>"}]},
            {"from":{"emailAddress":{"address":"RECEIVER@example.invalid"}},"subject":"Newer",
             "receivedDateTime":"2026-12-20T11:00:00Z","bodyPreview":"Test 2",
             "internetMessageHeaders":[{"name":"References","value":"<other> <original@example.invalid>"}]},
            {"from":{"emailAddress":{"address":"stranger@example.invalid"}},"subject":"Wrong sender",
             "internetMessageHeaders":[{"name":"In-Reply-To","value":"<original@example.invalid>"}]},
            {"from":{"emailAddress":{"address":"receiver@example.invalid"}},"subject":"Wrong reference",
             "internetMessageHeaders":[{"name":"In-Reply-To","value":"<unrelated>"}]}
            ]}
            """;

    private static EmailHistory entry() {
        EmailHistory entry = new EmailHistory();
        entry.status = "ACCEPTED";
        entry.outlookCorrelationId = "corr-1";
        entry.recipient = "receiver@example.invalid";
        entry.createdAt = OffsetDateTime.parse("2026-12-20T09:00:00Z");
        return entry;
    }

    private static final class FakeReader extends OutlookReplyReader {
        final ObjectMapper json = new ObjectMapper();
        final String sent;
        final String inbox;
        int calls;

        FakeReader(String sent, String inbox) {
            this.sent = sent;
            this.inbox = inbox;
        }

        @Override
        JsonNode get(String path, String token) {
            calls++;
            assertEquals("fake-token", token);
            return json.readTree(path.contains("/sentitems/") ? sent : inbox);
        }
    }

    @Test
    void filtersByCorrelationRecipientAndReplyHeadersThenSortsNewestFirst() {
        var reader = new FakeReader(ORIGINAL, INBOX);
        var result = reader.find(entry(), "fake-token");
        assertEquals("OK", result.state());
        assertEquals(2, reader.calls);
        assertEquals(2, result.replies().size());
        assertEquals("Newer", result.replies().get(0).subject());
        assertEquals("Older", result.replies().get(1).subject());
    }

    @Test
    void unmatchedOriginalDoesNotReadInbox() {
        var reader = new FakeReader(ORIGINAL.replace("corr-1", "other-correlation"), INBOX);
        assertEquals("ORIGINAL_NOT_FOUND", reader.find(entry(), "fake-token").state());
        assertEquals(1, reader.calls);
    }

    @Test
    void untrackedOrNotSentDoesNotReadGraph() {
        var reader = new FakeReader("{}", "{}");
        var entry = entry();
        entry.status = "FAILED";
        assertEquals("NOT_SENT", reader.find(entry, "fake-token").state());
        entry.status = "ACCEPTED";
        entry.outlookCorrelationId = null;
        assertEquals("UNTRACKED", reader.find(entry, "fake-token").state());
        assertEquals(0, reader.calls);
    }

    @Test
    void refusesIncompletePaginatedOrMalformedGraphResponse() {
        var paginated = new FakeReader("""
                {"value":[],"@odata.nextLink":"next"}
                """, "{}");
        assertEquals(503, assertThrows(WebApplicationException.class,
                () -> paginated.find(entry(), "fake-token")).getResponse().getStatus());

        var malformed = new FakeReader("{}", "{}");
        assertEquals(502, assertThrows(WebApplicationException.class,
                () -> malformed.find(entry(), "fake-token")).getResponse().getStatus());
    }
}
