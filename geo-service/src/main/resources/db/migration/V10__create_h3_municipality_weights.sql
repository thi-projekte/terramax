CREATE TABLE h3_municipality_weights (
    gkz VARCHAR(5) NOT NULL
        REFERENCES municipality_farm_statistics(gkz),
    h3_id VARCHAR(20) NOT NULL
        REFERENCES h3_cells(h3_id),
    agricultural_area_ha DOUBLE PRECISION NOT NULL
        CHECK (agricultural_area_ha > 0),
    municipality_agricultural_area_ha DOUBLE PRECISION NOT NULL,
    allocation_weight DOUBLE PRECISION NOT NULL
        CHECK (allocation_weight > 0 AND allocation_weight <= 1),
    source VARCHAR(255) NOT NULL DEFAULT 'INVEKOS 2024 / BEV',
    PRIMARY KEY (gkz, h3_id)
);

CREATE INDEX idx_h3_municipality_weights_h3
    ON h3_municipality_weights(h3_id);
