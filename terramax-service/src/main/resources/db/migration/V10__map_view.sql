-- Gespeicherte Kartenansichten (#188): Layer, Filter und Ausschnitt der Karte unter einem Namen. Die Konfiguration
-- ist für den Service ein undurchsichtiges JSON-Objekt, das Format (mit Feld version) bestimmt das Frontend. Sie
-- enthält nur Layer-Keys, Filterwerte und den Ausschnitt, keine Kundendaten. Personenbezogen sind nur owner_sub
-- (Keycloak-ID) und owner_name (Anzeigename beim Speichern).
CREATE TABLE map_view (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    dealer_id   VARCHAR(64)  NOT NULL,
    -- Claim sub des Erstellers; nur er darf ändern und löschen
    owner_sub   VARCHAR(64)  NOT NULL,
    owner_name  VARCHAR(255),
    name        VARCHAR(120) NOT NULL,
    description VARCHAR(500),
    -- PRIVATE: nur der Ersteller, DEALER: alle Nutzer desselben Händlers
    visibility  VARCHAR(16)  NOT NULL,
    -- „Vom Händler empfohlen“: vom Dealer Principal gepflegt, im Menü oben wie ein Preset
    recommended BOOLEAN      NOT NULL DEFAULT false,
    config      JSONB        NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT fk_map_view_dealer FOREIGN KEY (dealer_id) REFERENCES dealer (id),
    CONSTRAINT ck_map_view_visibility CHECK (visibility IN ('PRIVATE', 'DEALER')),
    CONSTRAINT ck_map_view_recommended CHECK (NOT recommended OR visibility = 'DEALER'),
    CONSTRAINT ck_map_view_config_object CHECK (jsonb_typeof(config) = 'object')
);

-- Name je Besitzer eindeutig, ohne Groß- und Kleinschreibung („Nord“ und „nord“ nicht beide). Der Indexname steht
-- als Constraint-Name in der Fehlermeldung, MapViewResource macht daraus 409.
CREATE UNIQUE INDEX uk_map_view_owner_name ON map_view (owner_sub, lower(name));

CREATE INDEX idx_map_view_dealer_visibility ON map_view (dealer_id, visibility);
