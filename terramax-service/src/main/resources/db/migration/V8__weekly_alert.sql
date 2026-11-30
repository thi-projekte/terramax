-- Wochen-Hinweise für die Glocke mit Bewertung (#24, Konfidenz #131). Je Händler und Zustelltag wird einmal eine
-- Liste (batch_id) erzeugt, bewertet und gespeichert; weitere Abrufe derselben Woche lesen sie nur. So fragt nicht
-- jedes Öffnen der App das LLM. Es werden keine Kundennamen gespeichert, nur die ID.
CREATE TABLE weekly_alert (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    batch_id     UUID         NOT NULL,
    dealer_id    VARCHAR(64)  NOT NULL,
    delivered_on DATE         NOT NULL,
    customer_id  BIGINT       NOT NULL,
    kind         VARCHAR(32)  NOT NULL,
    -- Rang laut Regeln (1 = wichtigster), vor dem Aussortieren
    rank         INT          NOT NULL,
    reason       TEXT         NOT NULL,
    -- Grundlage des Hinweises, eine Angabe pro Zeile
    based_on     TEXT,
    -- Note des Bewerters 1 bis 10, NULL ohne Bewertung
    score        SMALLINT,
    judge_reason TEXT,
    confidence   VARCHAR(16)  NOT NULL,
    placement    VARCHAR(16)  NOT NULL,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT fk_weekly_alert_dealer FOREIGN KEY (dealer_id) REFERENCES dealer (id),
    CONSTRAINT fk_weekly_alert_customer FOREIGN KEY (customer_id) REFERENCES customer (id) ON DELETE CASCADE,
    CONSTRAINT uk_weekly_alert_batch_customer UNIQUE (batch_id, customer_id),
    CONSTRAINT ck_weekly_alert_kind CHECK (kind IN ('FOLLOW_UP', 'SKIPPED_VISIT', 'NEW_LEAD', 'LONG_UNVISITED')),
    CONSTRAINT ck_weekly_alert_score CHECK (score BETWEEN 1 AND 10),
    CONSTRAINT ck_weekly_alert_confidence CHECK (confidence IN ('HOCH', 'MITTEL', 'NIEDRIG', 'UNBEKANNT')),
    CONSTRAINT ck_weekly_alert_placement CHECK (placement IN ('PLAN', 'ALTERNATIVE', 'HIDDEN'))
);

CREATE INDEX idx_weekly_alert_dealer_date ON weekly_alert (dealer_id, delivered_on, created_at);
CREATE INDEX idx_weekly_alert_customer ON weekly_alert (customer_id);
