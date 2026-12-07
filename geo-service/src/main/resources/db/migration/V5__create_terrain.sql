CREATE TABLE h3_terrain (
    h3_id VARCHAR(20) PRIMARY KEY
        REFERENCES h3_cells(h3_id),

    elevation_m DOUBLE PRECISION,

    slope_deg DOUBLE PRECISION
        CHECK (slope_deg BETWEEN 0 AND 90),

    elevation_pixel_count INTEGER NOT NULL
        CHECK (elevation_pixel_count >= 0),

    slope_pixel_count INTEGER NOT NULL
        CHECK (slope_pixel_count >= 0),

    source TEXT NOT NULL,
    data_date DATE,
    confidence VARCHAR(50)
);
