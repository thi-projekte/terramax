package de.thi.terramax.outlook;

import com.microsoft.aad.msal4j.AuthorizationCodeParameters;
import com.microsoft.aad.msal4j.AuthorizationRequestUrlParameters;
import com.microsoft.aad.msal4j.ClientCredentialFactory;
import com.microsoft.aad.msal4j.ConfidentialClientApplication;
import com.microsoft.aad.msal4j.IAuthenticationResult;

import de.thi.terramax.security.CurrentUser;
import de.thi.terramax.security.Roles;

import jakarta.annotation.security.PermitAll;
import jakarta.annotation.security.RolesAllowed;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import jakarta.ws.rs.CookieParam;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.WebApplicationException;

import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

@Path("/outlook")
@ApplicationScoped
@Produces(MediaType.APPLICATION_JSON)
public class OutlookResource {

    @Inject
    CurrentUser user;

    @Inject
    ObjectMapper mapper;

    // Outlook prototype with a fixed test mailbox and approved callback URLs.
    private static final String EXPECTED_MAILBOX = "terramax.sales@outlook.com";

    private static final String LOCAL_REDIRECT_URI = "http://localhost:8088/outlook/callback";

    private static final String SERVER_REDIRECT_URI = "https://terramax-service.winfprojekt.de/outlook/callback";

    private static final String AUTHORITY = "https://login.microsoftonline.com/consumers";

    private static final Set<String> SCOPES = Set.of(
            "https://graph.microsoft.com/User.Read",
            "https://graph.microsoft.com/Mail.Send", "https://graph.microsoft.com/Mail.Read");

    private static final SecureRandom RANDOM = new SecureRandom();

    private final Map<String, Pending> pending = new ConcurrentHashMap<>();

    private final Map<String, String> attempts = new ConcurrentHashMap<>();

    private final Map<String, Connection> connections = new ConcurrentHashMap<>();

    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(15))
            .build();

    private record Pending(
            String subject,
            String verifier,
            String browserProof,
            Instant expiresAt,
            boolean callbackReceived,
            String authorizationCode) {
    }

    private record Connection(
            String accessToken,
            String mailbox,
            Instant expiresAt) {
    }

    public record Status(
            boolean configured,
            boolean connected,
            String mailbox) {
    }

    boolean configured() {
        return !env("OUTLOOK_CLIENT_ID").isBlank()
                && !env("OUTLOOK_CLIENT_SECRET").isBlank()
                && allowedRedirectUri(env("OUTLOOK_REDIRECT_URI"))
                && "consumers".equals(env("OUTLOOK_TENANT"));
    }

    static boolean allowedRedirectUri(String uri) {
        return LOCAL_REDIRECT_URI.equals(uri)
                || SERVER_REDIRECT_URI.equals(uri);
    }

    String redirectUri() {
        String configuredUri = env("OUTLOOK_REDIRECT_URI");
        return allowedRedirectUri(configuredUri)
                ? configuredUri
                : LOCAL_REDIRECT_URI;
    }

    static String cookieSecurity(String uri) {
        return SERVER_REDIRECT_URI.equals(uri) ? "; Secure" : "";
    }

    private static String env(String key) {
        return System.getenv().getOrDefault(key, "");
    }

    private static String randomValue() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);

        return Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(bytes);
    }

    private static String challenge(String verifier)
            throws Exception {

        byte[] hash = MessageDigest.getInstance("SHA-256")
                .digest(verifier.getBytes(StandardCharsets.US_ASCII));

        return Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(hash);
    }

    private ConfidentialClientApplication microsoft()
            throws Exception {

        return ConfidentialClientApplication.builder(
                env("OUTLOOK_CLIENT_ID"),
                ClientCredentialFactory.createFromSecret(
                        env("OUTLOOK_CLIENT_SECRET")))
                .authority(AUTHORITY)
                .build();
    }

    @GET
    @Path("/status")
    @RolesAllowed(Roles.SALES_PROFESSIONAL)
    public Status status() {

        String subject = user.requireSubject().toString();

        Connection connection = connections.get(subject);

        if (connection != null
                && !connection.expiresAt().isAfter(Instant.now())) {

            connections.remove(subject, connection);
            connection = null;
        }

        return new Status(
                configured(),
                configured() && connection != null,
                connection == null ? null : connection.mailbox());
    }

    synchronized void registerPending(
            String subject, String state, String verifier,
            String proof, Instant expiresAt) {

        String previous = attempts.put(subject, state);

        if (previous != null) {
            pending.remove(previous);
        }

        pending.put(state, new Pending(
                subject, verifier, proof, expiresAt, false, null));
    }

    @POST
    @Path("/connect")
    @RolesAllowed(Roles.SALES_PROFESSIONAL)
    public synchronized Response connect() {

        String subject = user.requireSubject().toString();
        user.requireDealerId();

        if (!configured()) {
            throw new WebApplicationException(
                    "Outlook wurde noch nicht konfiguriert.", 503);
        }

        pending.entrySet().removeIf(entry -> !entry.getValue().expiresAt().isAfter(Instant.now()));

        attempts.entrySet().removeIf(entry -> !pending.containsKey(entry.getValue()));

        try {
            String state = randomValue();
            String verifier = randomValue();
            String proof = randomValue();

            var parameters = AuthorizationRequestUrlParameters
                    .builder(redirectUri(), SCOPES)
                    .state(state)
                    .codeChallenge(challenge(verifier))
                    .codeChallengeMethod("S256")
                    .responseMode(com.microsoft.aad.msal4j.ResponseMode.FORM_POST)
                    .build();

            String authorizationUrl = microsoft()
                    .getAuthorizationRequestUrl(parameters)
                    .toString();

            registerPending(
                    subject, state, verifier, proof,
                    Instant.now().plusSeconds(300));

            return Response.ok(Map.of(
                    "authorizationUrl", authorizationUrl))
                    .header("Cache-Control", "no-store")
                    .header("Set-Cookie",
                            "TerraMaxOutlookFlow=" + proof
                                    + "; Path=/outlook/callback"
                                    + "; HttpOnly; SameSite=Lax; Max-Age=300"
                                    + cookieSecurity(redirectUri()))
                    .build();

        } catch (Exception e) {
            throw new WebApplicationException(
                    "Microsoft-Anmeldung konnte nicht vorbereitet werden.",
                    503);
        }
    }

    @POST
    @Path("/callback")
    @PermitAll
    @jakarta.ws.rs.Consumes(MediaType.APPLICATION_FORM_URLENCODED)
    public Response callbackPost(
            @jakarta.ws.rs.FormParam("state") String state,
            @jakarta.ws.rs.FormParam("code") String code,
            @jakarta.ws.rs.FormParam("error") String error) {

        if (state == null || state.length() > 256) {
            return callbackResponse(
                    400, "Ungültige Outlook-Anmeldesitzung.");
        }

        Pending flow = pending.get(state);

        if (flow == null
                || flow.callbackReceived()
                || !flow.expiresAt().isAfter(Instant.now())) {
            return callbackResponse(
                    400, "Ungültige Outlook-Anmeldesitzung.");
        }

        String authorizationCode = error == null && code != null && !code.isBlank()
                ? code
                : null;

        Pending received = new Pending(
                flow.subject(),
                flow.verifier(),
                flow.browserProof(),
                flow.expiresAt(),
                true,
                authorizationCode);

        if (!pending.replace(state, flow, received)) {
            return callbackResponse(
                    400, "Ungültige Outlook-Anmeldesitzung.");
        }

        String target = redirectUri() + "?state="
                + java.net.URLEncoder.encode(
                        state, java.nio.charset.StandardCharsets.UTF_8);

        return Response.seeOther(URI.create(target))
                .header("Cache-Control", "no-store")
                .header("Referrer-Policy", "no-referrer")
                .build();
    }

    @GET
    @Path("/callback")
    @PermitAll
    @Produces(MediaType.TEXT_PLAIN)
    public Response callback(
            @QueryParam("state") String state,
            @CookieParam("TerraMaxOutlookFlow") String proof) {

        if (!configured() || state == null || proof == null) {
            return callbackResponse(
                    400, "Ungültige Outlook-Anmeldesitzung.");
        }

        Pending flow = pending.get(state);

        if (flow == null
                || !flow.callbackReceived()
                || !flow.expiresAt().isAfter(Instant.now())
                || !flow.browserProof().equals(proof)
                || !pending.remove(state, flow)) {

            return callbackResponse(
                    400, "Outlook-Anmeldesitzung ungültig oder abgelaufen.");
        }

        if (flow.authorizationCode() == null) {
            return callbackResponse(
                    400, "Outlook-Anmeldung wurde nicht abgeschlossen.");
        }

        try {
            var parameters = AuthorizationCodeParameters
                    .builder(flow.authorizationCode(), URI.create(redirectUri()))
                    .scopes(SCOPES)
                    .codeVerifier(flow.verifier())
                    .build();

            IAuthenticationResult result = microsoft()
                    .acquireToken(parameters)
                    .get(30, TimeUnit.SECONDS);

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(
                            "https://graph.microsoft.com/v1.0/me"
                                    + "?$select=id,mail,userPrincipalName"))
                    .timeout(Duration.ofSeconds(20))
                    .header("Authorization",
                            "Bearer " + result.accessToken())
                    .GET()
                    .build();

            HttpResponse<String> response = http.send(
                    request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() != 200) {
                return callbackResponse(
                        502, "Microsoft-Konto konnte nicht geprüft werden.");
            }

            JsonNode profile = mapper.readTree(response.body());

            String mail = text(profile, "mail");
            String principal = text(profile, "userPrincipalName");

            if (!EXPECTED_MAILBOX.equalsIgnoreCase(mail)
                    && !EXPECTED_MAILBOX.equalsIgnoreCase(principal)) {

                return callbackResponse(
                        403, "Bitte das TerraMax-Testpostfach verwenden.");
            }

            synchronized (this) {
                if (!attempts.remove(flow.subject(), state)) {
                    return callbackResponse(
                            400, "Diese Verbindung ist nicht mehr aktuell.");
                }

                rememberConnection(
                        flow.subject(),
                        result.accessToken(),
                        EXPECTED_MAILBOX,
                        result.expiresOnDate().toInstant());
            }

            return callbackResponse(
                    200,
                    "Outlook erfolgreich verbunden. "
                            + "Du kannst dieses Fenster schließen "
                            + "und zu TerraMax zurückkehren.");

        } catch (Exception e) {

            if (e instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }

            System.getLogger(OutlookResource.class.getName())
                    .log(System.Logger.Level.WARNING,
                            "Outlook-Verbindung fehlgeschlagen: "
                                    + e.getClass().getSimpleName());

            return callbackResponse(
                    502, "Outlook-Verbindung fehlgeschlagen.");
        }
    }

    public record TestSendRequest(
            String subject,
            String body) {
    }

    public record PdfAttachment(
            String name,
            String contentBytes) {
    }

    private static final int MAX_PDF_BYTES = 2 * 1024 * 1024;

    public record SendRequest(
            String recipient,
            String subject,
            String body,
            boolean confirmed,
            PdfAttachment attachment, Long customerId) {
    }

    private static Map<String, String> validatedPdf(
            PdfAttachment attachment) {

        if (attachment == null) {
            return null;
        }

        String name = attachment.name();
        String content = attachment.contentBytes();

        if (name == null
                || name.isBlank()
                || name.length() > 200
                || !name.toLowerCase(java.util.Locale.ROOT).endsWith(".pdf")
                || name.contains("/")
                || name.contains("\\")
                || name.chars().anyMatch(Character::isISOControl)
                || content == null
                || content.length() > ((MAX_PDF_BYTES + 2) / 3) * 4) {

            throw new WebApplicationException(
                    "Ungültiger PDF-Anhang.", 400);
        }

        byte[] bytes;

        try {
            bytes = java.util.Base64.getDecoder().decode(content);
        } catch (IllegalArgumentException e) {
            throw new WebApplicationException(
                    "Ungültiger Dateiinhalt.", 400);
        }

        if (bytes.length < 5
                || bytes.length > MAX_PDF_BYTES
                || bytes[0] != '%'
                || bytes[1] != 'P'
                || bytes[2] != 'D'
                || bytes[3] != 'F'
                || bytes[4] != '-') {

            throw new WebApplicationException(
                    "Keine gültige PDF-Datei oder Datei zu groß.", 400);
        }

        return Map.of(
                "@odata.type", "#microsoft.graph.fileAttachment",
                "name", name,
                "contentType", "application/pdf",
                "contentBytes", content);
    }

    private final Set<String> sending = ConcurrentHashMap.newKeySet();

    @POST
    @Path("/send-test")
    @RolesAllowed(Roles.SALES_PROFESSIONAL)
    @jakarta.ws.rs.Consumes(MediaType.APPLICATION_JSON)
    public Response sendTest(TestSendRequest request) {
        return sendInternal(request == null ? null
                : new SendRequest(
                        EXPECTED_MAILBOX,
                        request.subject(),
                        request.body(),
                        true,
                        null,
                        null),
                false);
    }

    @POST
    @Path("/send")
    @RolesAllowed(Roles.SALES_PROFESSIONAL)
    @jakarta.ws.rs.Consumes(MediaType.APPLICATION_JSON)
    public Response sendEmail(SendRequest request) {
        if (request == null || request.customerId() == null
                || request.customerId() <= 0) {
            throw new WebApplicationException("Kunde fehlt.", 400);
        }

        user.requireSubject();
        emailHistory.validateCustomer(request.customerId(), user.requireDealerId());
        return sendInternal(request, true);
    }

    @jakarta.inject.Inject
    de.thi.terramax.email.EmailHistoryService emailHistory;

    private boolean finishHistory(Long id, String status, Integer graphStatus) {
        if (id == null) {
            return true;
        }

        try {
            emailHistory.finish(id, status, graphStatus);
            return true;
        } catch (RuntimeException e) {
            System.getLogger(OutlookResource.class.getName())
                    .log(System.Logger.Level.ERROR,
                            "E-Mail-Historie konnte nicht aktualisiert werden: " + id);
            return false;
        }
    }

    void rememberConnection(
            String subject, String accessToken,
            String mailbox, Instant expiresAt) {

        connections.put(subject,
                new Connection(accessToken, mailbox, expiresAt));
    }

    int sendGraphMail(HttpRequest request)
            throws java.io.IOException, InterruptedException {

        return http.send(request,
                HttpResponse.BodyHandlers.ofString()).statusCode();
    }

    private Response sendInternal(SendRequest request, boolean track) {

        String subject = user.requireSubject().toString();
        user.requireDealerId();

        if (request == null
                || request.subject() == null
                || request.subject().isBlank()
                || request.subject().length() > 200
                || request.subject().contains("\r")
                || request.subject().contains("\n")
                || request.body() == null
                || request.body().isBlank()
                || request.body().length() > 10000) {

            throw new WebApplicationException(
                    "Ungültiger E-Mail-Entwurf.", 400);
        }

        String recipient = request.recipient() == null
                ? ""
                : request.recipient().trim();

        if (!request.confirmed()
                || recipient.length() > 254
                || !recipient.matches(
                        "[A-Za-z0-9_+%.-]{1,64}@[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)+")
                || recipient.startsWith(".")
                || recipient.contains(".@")
                || recipient.contains("..")) {
            throw new WebApplicationException(
                    "Ungültige Empfängeradresse oder fehlende Bestätigung.",
                    400);
        }

        var pdfPayload = validatedPdf(request.attachment());

        Connection connection = connections.get(subject);

        if (!configured()
                || connection == null
                || !connection.expiresAt().isAfter(Instant.now())) {

            throw new WebApplicationException(
                    "Bitte Outlook erneut verbinden.", 409);
        }

        if (!sending.add(subject)) {
            throw new WebApplicationException(
                    "Ein Versand läuft bereits.", 409);
        }

        Long historyId = null;
        String correlationId = java.util.UUID.randomUUID().toString();

        try {
            if (track) {
                historyId = emailHistory.begin(
                        request.customerId(),
                        user.requireDealerId(),
                        subject,
                        user.displayName(),
                        connection.mailbox(),
                        recipient,
                        request.subject(),
                        request.body(),
                        request.attachment() == null
                                ? null
                                : request.attachment().name(),
                        correlationId);
            }

            var message = new java.util.LinkedHashMap<String, Object>();

            if (track) {
                message.put("internetMessageHeaders",
                        java.util.List.of(Map.of(
                                "name", "x-terramax-correlation-id",
                                "value", correlationId)));
            }

            message.put("subject", request.subject());

            message.put("body", Map.of(
                    "contentType", "Text",
                    "content", request.body()));

            message.put("toRecipients", java.util.List.of(
                    Map.of("emailAddress",
                            Map.of("address", recipient))));

            if (pdfPayload != null) {
                message.put("attachments",
                        java.util.List.of(pdfPayload));
            }

            var payload = Map.of(
                    "message", message,
                    "saveToSentItems", true);

            HttpRequest graphRequest = HttpRequest.newBuilder()
                    .uri(URI.create(
                            "https://graph.microsoft.com/v1.0/me/sendMail"))
                    .timeout(Duration.ofSeconds(30))
                    .header("Authorization",
                            "Bearer " + connection.accessToken())
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(
                            mapper.writeValueAsString(payload)))
                    .build();

            int graphStatus = sendGraphMail(graphRequest);

            if (graphStatus == 202) {
                boolean historySaved = finishHistory(
                        historyId, "ACCEPTED", 202);

                return Response.status(202)
                        .entity(Map.of(
                                "accepted", true,
                                "recipient", recipient, "historySaved", historySaved))
                        .build();
            }

            finishHistory(historyId,
                    graphStatus >= 500 ? "UNKNOWN" : "FAILED",
                    graphStatus);

            if (graphStatus == 401) {
                connections.remove(subject, connection);
            }

            return Response.status(502)
                    .entity(Map.of(
                            "accepted", false,
                            "graphStatus", graphStatus))
                    .build();

        } catch (WebApplicationException e) {
            throw e;
        } catch (Exception e) {
            finishHistory(historyId, "UNKNOWN", null);

            if (track && historyId == null) {
                throw new WebApplicationException(
                        "Historie konnte nicht angelegt werden. Kein Versand.", 503);
            }

            if (e instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }

            throw new WebApplicationException(
                    "Versandergebnis unbekannt. "
                            + "Bitte zuerst Outlook kontrollieren.",
                    502);

        } finally {
            sending.remove(subject);
        }
    }

    @POST
    @Path("/disconnect")
    @RolesAllowed(Roles.SALES_PROFESSIONAL)
    public synchronized Status disconnect() {

        String subject = user.requireSubject().toString();

        String state = attempts.remove(subject);

        if (state != null) {
            pending.remove(state);
        }

        connections.remove(subject);

        return new Status(configured(), false, null);
    }

    private static String text(JsonNode node, String field) {
        JsonNode value = node.get(field);

        return value != null && value.isString()
                ? value.asString()
                : "";
    }

    private Response callbackResponse(
            int status, String message) {

        return Response.status(status)
                .type(MediaType.TEXT_PLAIN)
                .entity(message)
                .header("Cache-Control", "no-store")
                .header("Referrer-Policy", "no-referrer")
                .header("Set-Cookie",
                        "TerraMaxOutlookFlow=;"
                                + " Path=/outlook/callback;"
                                + " HttpOnly; SameSite=Lax; Max-Age=0"
                                + cookieSecurity(redirectUri()))
                .build();
    }

    @jakarta.inject.Inject
    OutlookReplyReader replyReader;

    @GET
    @Path("/replies/{id}")
    @RolesAllowed(Roles.SALES_PROFESSIONAL)
    public Response replies(@jakarta.ws.rs.PathParam("id") Long id) {

        String subject = user.requireSubject();
        String dealer = user.requireDealerId();

        var entry = emailHistory.forReplies(id, dealer, subject);

        Connection connection = connections.get(subject);

        if (connection == null
                || !connection.expiresAt().isAfter(Instant.now())) {
            throw new WebApplicationException(
                    "Bitte Outlook erneut verbinden.", 409);
        }

        if (!connection.mailbox().equalsIgnoreCase(entry.senderEmail)) {
            throw new WebApplicationException(
                    "Outlook-Konto stimmt nicht überein.", 403);
        }

        return Response.ok(
                replyReader.find(entry, connection.accessToken()))
                .header("Cache-Control", "no-store")
                .build();
    }
}
