-- Empfehlungen für den Besuchsplan mit Bewertung (#131). Jeder Aufruf von GET /tours/plan speichert einen Plan
-- (plan_id): die Kunden im Plan, die Alternativen ("Mehr anzeigen") und die ausgeblendeten. GET
-- /tours/{id}/recommendations ordnet einer Tour den passenden Plan zu. Es werden keine Kundennamen gespeichert, nur
-- die ID.
CREATE TABLE visit_recommendation (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    plan_id      UUID         NOT NULL,
    dealer_id    VARCHAR(64)  NOT NULL,
    tour_date    DATE         NOT NULL,
    customer_id  BIGINT       NOT NULL,
    -- Rang laut Erstellung (1 = wichtigster), vor dem Aussortieren
    rank         INT          NOT NULL,
    reason       TEXT,
    -- Grundlage der Begründung, eine Angabe pro Zeile
    based_on     TEXT,
    -- Note des Bewerters 1 bis 10, NULL ohne Bewertung
    score        SMALLINT,
    judge_reason TEXT,
    confidence   VARCHAR(16)  NOT NULL,
    placement    VARCHAR(16)  NOT NULL,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT fk_visit_recommendation_dealer FOREIGN KEY (dealer_id) REFERENCES dealer (id),
    CONSTRAINT fk_visit_recommendation_customer FOREIGN KEY (customer_id) REFERENCES customer (id) ON DELETE CASCADE,
    CONSTRAINT uk_visit_recommendation_plan_customer UNIQUE (plan_id, customer_id),
    CONSTRAINT ck_visit_recommendation_score CHECK (score BETWEEN 1 AND 10),
    CONSTRAINT ck_visit_recommendation_confidence CHECK (confidence IN ('HOCH', 'MITTEL', 'NIEDRIG', 'UNBEKANNT')),
    CONSTRAINT ck_visit_recommendation_placement CHECK (placement IN ('PLAN', 'ALTERNATIVE', 'HIDDEN'))
);

CREATE INDEX idx_visit_recommendation_dealer_date ON visit_recommendation (dealer_id, tour_date, created_at);
CREATE INDEX idx_visit_recommendation_customer ON visit_recommendation (customer_id);
