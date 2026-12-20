package de.thi.terramax.outlook;

import de.thi.terramax.email.EmailHistory;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.WebApplicationException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;

@ApplicationScoped
public class OutlookReplyReader {

    @Inject
    ObjectMapper mapper;

    private final HttpClient http = HttpClient.newHttpClient();

    private static String value(JsonNode node, String key) {
        if (node == null)
            return "";
        JsonNode v = node.get(key);
        return v != null && v.isString() ? v.asString() : "";
    }

    private static String encode(String text) {
        return URLEncoder.encode(text, StandardCharsets.UTF_8)
                .replace("+", "%20");
    }

    private static String quote(String text) {
        return "'" + text.replace("'", "''") + "'";
    }

    private JsonNode get(String path, String token) {
        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://graph.microsoft.com/v1.0" + path))
                    .timeout(Duration.ofSeconds(20))
                    .header("Authorization", "Bearer " + token)
                    .header("Prefer", "outlook.body-content-type=\"text\"")
                    .GET()
                    .build();

            HttpResponse<String> response = http.send(
                    request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() == 401
                    || response.statusCode() == 403) {
                throw new WebApplicationException(
                        "Outlook erneut verbinden und Leseberechtigung bestätigen.",
                        403);
            }

            if (response.statusCode() != 200) {
                throw new WebApplicationException(
                        "Outlook-Antworten konnten nicht geladen werden.", 502);
            }

            return mapper.readTree(response.body());

        } catch (WebApplicationException ex) {
            throw ex;
        } catch (Exception ex) {
            if (ex instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            throw new WebApplicationException(
                    "Outlook-Abfrage fehlgeschlagen.", 502);
        }
    }

    private List<JsonNode> messages(
            String folder, String filter, String token) {

        String fields = "id,subject,from,toRecipients,"
                + "sentDateTime,receivedDateTime,conversationId,"
                + "internetMessageId,internetMessageHeaders,bodyPreview";

        JsonNode result = get(
                "/me/mailFolders/" + folder
                        + "/messages?$top=100&$select=" + encode(fields)
                        + "&$filter=" + encode(filter),
                token);

        if (!value(result, "@odata.nextLink").isBlank()) {
            throw new WebApplicationException(
                    "Zu viele Nachrichten für eine vollständige Abfrage.", 503);
        }

        JsonNode rows = result.get("value");
        if (rows == null || !rows.isArray()) {
            throw new WebApplicationException(
                    "Ungültige Outlook-Antwort.", 502);
        }

        List<JsonNode> list = new ArrayList<>();
        for (JsonNode row : rows) {
            list.add(row);
        }
        return list;
    }

    private boolean headerMatches(
            JsonNode message, String name, String expected) {

        if (expected == null || expected.isBlank())
            return false;
        JsonNode headers = message.get("internetMessageHeaders");

        if (headers == null || !headers.isArray())
            return false;

        for (JsonNode header : headers) {
            if (name.equalsIgnoreCase(value(header, "name"))
                    && Arrays.asList(value(header, "value").trim()
                            .split("\\s+")).contains(expected)) {
                return true;
            }
        }

        return false;
    }

    private String address(JsonNode node) {
        return node == null ? "" : value(node.get("emailAddress"), "address");
    }

    private boolean hasRecipient(JsonNode message, String expected) {
        JsonNode recipients = message.get("toRecipients");

        if (recipients == null || !recipients.isArray())
            return false;

        for (JsonNode recipient : recipients) {
            if (expected.equalsIgnoreCase(address(recipient)))
                return true;
        }

        return false;
    }

    public record Reply(
            String sender,
            String subject,
            String receivedAt,
            String preview) {
    }

    public record Result(String state, List<Reply> replies) {
    }

    public Result find(EmailHistory entry, String token) {

        if (!"ACCEPTED".equals(entry.status)) {
            return new Result("NOT_SENT", List.of());
        }

        if (entry.outlookCorrelationId == null) {
            return new Result("UNTRACKED", List.of());
        }

        String filter = "sentDateTime ge "
                + entry.createdAt.minusMinutes(5).toInstant()
                + " and sentDateTime le "
                + entry.createdAt.plusMinutes(15).toInstant();

        List<JsonNode> originals = messages("sentitems", filter, token)
                .stream()
                .filter(m -> headerMatches(
                        m, "x-terramax-correlation-id", entry.outlookCorrelationId))
                .filter(m -> hasRecipient(m, entry.recipient))
                .toList();

        if (originals.size() != 1) {
            return new Result("ORIGINAL_NOT_FOUND", List.of());
        }

        JsonNode original = originals.getFirst();

        String messageId = value(original, "internetMessageId");
        String conversation = value(original, "conversationId");

        if (messageId.isBlank() || conversation.isBlank()) {
            return new Result("ORIGINAL_NOT_FOUND", List.of());
        }

        List<Reply> replies = new ArrayList<>();

        for (JsonNode message : messages(
                "inbox", "conversationId eq " + quote(conversation), token)) {

            String sender = address(message.get("from"));

            if (!entry.recipient.equalsIgnoreCase(sender))
                continue;

            if (!headerMatches(message, "In-Reply-To", messageId)
                    && !headerMatches(message, "References", messageId)) {
                continue;
            }

            replies.add(new Reply(
                    sender,
                    value(message, "subject"),
                    value(message, "receivedDateTime"),
                    value(message, "bodyPreview")));
        }

        replies.sort(Comparator.comparing(Reply::receivedAt).reversed());

        return new Result("OK", replies);
    }
}
