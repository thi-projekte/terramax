# notification-service

This project uses Quarkus, the Supersonic Subatomic Java Framework.

If you want to learn more about Quarkus, please visit its website: <https://quarkus.io/>.

## Running the application in dev mode

You can run your application in dev mode that enables live coding using:

```shell script
./mvnw quarkus:dev
```

> **_NOTE:_**  Quarkus now ships with a Dev UI, which is available in dev mode only at <http://localhost:8080/q/dev/>.

## Packaging and running the application

The application can be packaged using:

```shell script
./mvnw package
```

It produces the `quarkus-run.jar` file in the `target/quarkus-app/` directory.
Be aware that it’s not an _über-jar_ as the dependencies are copied into the `target/quarkus-app/lib/` directory.

The application is now runnable using `java -jar target/quarkus-app/quarkus-run.jar`.

If you want to build an _über-jar_, execute the following command:

```shell script
./mvnw package -Dquarkus.package.jar.type=uber-jar
```

The application, packaged as an _über-jar_, is now runnable using `java -jar target/*-runner.jar`.

## Creating a native executable

You can create a native executable using:

```shell script
./mvnw package -Dnative
```

Or, if you don't have GraalVM installed, you can run the native executable build in a container using:

```shell script
./mvnw package -Dnative -Dquarkus.native.container-build=true
```

You can then execute your native executable with: `./target/notification-service-1.0.0-SNAPSHOT-runner`

If you want to learn more about building native executables, please consult <https://quarkus.io/guides/maven-tooling>.

## Related Guides

- REST Jackson ([guide](https://quarkus.io/guides/rest#json-serialisation)): Jackson serialization support for Quarkus REST. This extension is not compatible with the quarkus-resteasy extension, or any of the extensions that depend on it
- OpenID Connect ([guide](https://quarkus.io/guides/security-openid-connect)): Secure applications with OpenID Connect and OAuth 2.0 using bearer tokens and authorization code flow
- SmallRye Health ([guide](https://quarkus.io/guides/smallrye-health)): Monitor service health


## Empfänger

Jedes Event geht an den Nutzer in `userid` (Keycloak-`sub`). Trägt der Umschlag zusätzlich
`audience: "dealer"` und `dealerid`, geht es auch an alle Dealer Principals dieses Händlers.
Das ist bisher nur bei `lead.captured` der Fall: Der Dealer Principal sieht so die neuen Leads seiner Sales
Professionals in der SPA unter „Mitteilungen“.

- `GET /notifications` liefert einem Token mit der Rolle `dealer_principal` und dem Claim `dealer_id` die eigenen
  Benachrichtigungen plus die an seinen Händler. Ausgenommen sind die, die er selbst ausgelöst hat (`actor`).
- `actor` in jeder Benachrichtigung ist die `userid` des Events, also der Keycloak-`sub` des Auslösers.
- Gespeichert wird nur im Arbeitsspeicher. Nach einem Neustart liest der Consumer die Topics von vorn
  (`auto.offset.reset=earliest`, keine Commits), die Mitteilungen bleiben also so lange wie die Kafka-Retention.
- Lokal läuft der Service im Dev-Modus auf Port 8087 (8082 hat der speech-service). Die SPA ruft ihn direkt auf,
  deshalb ist CORS für ihre Origin freigegeben (`docker-compose.yml`).

## Push: Entscheidung für SSE

Für den Push an die SPA verwendet der Service Server-Sent Events (SSE),
nicht WebSocket.

- Benachrichtigungen fließen nur vom Server zum Browser. Der Rückkanal von
  WebSocket würde nicht genutzt.
- SSE ist normales HTTP. Die Absicherung per OIDC und der Reverse Proxy
  funktionieren wie bei jedem anderen Endpunkt.
- In Quarkus genügt eine REST-Methode, die einen Stream zurückgibt.

Der Endpunkt ist `GET /notifications/stream`.