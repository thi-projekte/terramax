-- Lead-Workflow (Backlog B1): Leads lassen sich qualifizieren, als verloren markieren oder zum Kunden machen,
-- dazu ein Follow-up-Termin. Die Felder gelten nur, solange der Kunde ein Lead ist (Status LEAD, QUALIFIED oder LOST).

ALTER TABLE customer DROP CONSTRAINT ck_customer_status;

ALTER TABLE customer
    ADD CONSTRAINT ck_customer_status CHECK (status IN ('CUSTOMER', 'LEAD', 'QUALIFIED', 'LOST'));

ALTER TABLE customer
    -- Nächster Kontakt mit dem Lead, optional
    ADD COLUMN follow_up_on      DATE,
    -- Was beim Follow-up zu tun ist, optional
    ADD COLUMN follow_up_note    VARCHAR(500),
    -- Warum der Lead verloren ist, nur bei Status LOST
    ADD COLUMN lost_reason       VARCHAR(500),
    -- Letzter Statuswechsel über PUT /leads/{id}/status; leer, solange der Status nie geändert wurde
    ADD COLUMN status_changed_at TIMESTAMPTZ;
