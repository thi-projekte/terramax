CREATE TABLE h3_crop_details (
    h3_id VARCHAR(20) NOT NULL
        REFERENCES h3_cells(h3_id),
    crop_type VARCHAR(255) NOT NULL,
    area_ha DOUBLE PRECISION NOT NULL
        CHECK (area_ha >= 0),
    parcel_count INTEGER NOT NULL
        CHECK (parcel_count > 0),
    min_area_ha DOUBLE PRECISION,
    max_area_ha DOUBLE PRECISION,
    mean_area_ha DOUBLE PRECISION,
    stddev_area_ha DOUBLE PRECISION,
    source TEXT NOT NULL,
    data_date DATE,
    confidence VARCHAR(50),

    PRIMARY KEY (h3_id, crop_type)
);

CREATE INDEX idx_h3_crop_details_crop_type
    ON h3_crop_details(crop_type);
