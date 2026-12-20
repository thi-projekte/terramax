-- Follow-up eines Besuchsprotokolls als erledigt markieren (#183). Leer, solange das Follow-up offen ist.
-- V10 ist für gespeicherte Kartenansichten (#188) vergeben.

ALTER TABLE visitor_protocol
    ADD COLUMN follow_up_done_at TIMESTAMPTZ;
