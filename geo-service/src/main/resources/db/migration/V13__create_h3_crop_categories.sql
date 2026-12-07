CREATE TABLE h3_crop_categories (
    h3_id VARCHAR(20) NOT NULL REFERENCES h3_cells(h3_id),
    category_code VARCHAR(100) NOT NULL,
    category_name VARCHAR(255) NOT NULL,
    area_ha DOUBLE PRECISION NOT NULL CHECK (area_ha >= 0),
    parcel_fragments INTEGER NOT NULL,
    crop_count INTEGER NOT NULL,
    total_recorded_area_ha DOUBLE PRECISION NOT NULL,
    area_share DOUBLE PRECISION NOT NULL
        CHECK (area_share BETWEEN 0 AND 1.000000001),
    source VARCHAR(255),
    classification VARCHAR(100),
    PRIMARY KEY (h3_id, category_code)
);
