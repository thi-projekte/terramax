-- Synthetisches CRM (#128): Kontakthistorie, Funnel-Stufe und Kaufinteresse je Kunde. Grundlage für das Kriterium
-- "zu wenig Aufmerksamkeit" (#139). Solange es kein echtes CRM gibt, erzeugt CrmSeedImporter die Daten beim Start
-- (synthetic = true). V6, weil V5 schon in PR #144 (Schnellerfassung) vergeben ist: erst nach #144 mergen.

-- Stand eines Kunden im Vertrieb, höchstens ein Eintrag je Kunde
CREATE TABLE crm_status (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id       BIGINT      NOT NULL,
    funnel_stage      VARCHAR(16) NOT NULL,
    purchase_interest VARCHAR(16) NOT NULL,
    -- true, wenn von CrmSeedImporter erzeugt und nicht aus einem echten CRM
    synthetic         BOOLEAN     NOT NULL DEFAULT FALSE,
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT fk_crm_status_customer FOREIGN KEY (customer_id) REFERENCES customer (id),
    CONSTRAINT uk_crm_status_customer UNIQUE (customer_id),
    CONSTRAINT ck_crm_status_funnel_stage
        CHECK (funnel_stage IN ('ERSTKONTAKT', 'BEDARF', 'ANGEBOT', 'VERHANDLUNG', 'GEWONNEN', 'VERLOREN')),
    CONSTRAINT ck_crm_status_purchase_interest CHECK (purchase_interest IN ('NIEDRIG', 'MITTEL', 'HOCH'))
);

-- Kontakthistorie: Kontakt (Anruf, Besuch, E-Mail), Angebot oder Vorführung
CREATE TABLE crm_activity (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id BIGINT       NOT NULL,
    type        VARCHAR(16)  NOT NULL,
    occurred_at TIMESTAMPTZ  NOT NULL,
    summary     VARCHAR(255),
    synthetic   BOOLEAN      NOT NULL DEFAULT FALSE,
    CONSTRAINT fk_crm_activity_customer FOREIGN KEY (customer_id) REFERENCES customer (id),
    CONSTRAINT ck_crm_activity_type CHECK (type IN ('KONTAKT', 'ANGEBOT', 'DEMO'))
);

CREATE INDEX idx_crm_activity_customer_occurred ON crm_activity (customer_id, occurred_at DESC);
