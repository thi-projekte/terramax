CREATE TABLE h3_climate_monthly (

    h3_id VARCHAR(20) NOT NULL
        REFERENCES h3_cells(h3_id),

    year INTEGER NOT NULL
        CHECK (year >= 1961),

    month SMALLINT NOT NULL
        CHECK (month BETWEEN 1 AND 12),

    temperature_c DOUBLE PRECISION,

    temperature_max_c DOUBLE PRECISION,

    temperature_min_c DOUBLE PRECISION,

    precipitation_mm DOUBLE PRECISION
        CHECK (precipitation_mm >= 0),

    sunshine_hours DOUBLE PRECISION
        CHECK (sunshine_hours >= 0),

    temperature_c_coverage DOUBLE PRECISION NOT NULL
        CHECK (temperature_c_coverage BETWEEN 0 AND 1),

    temperature_max_c_coverage DOUBLE PRECISION NOT NULL
        CHECK (temperature_max_c_coverage BETWEEN 0 AND 1),

    temperature_min_c_coverage DOUBLE PRECISION NOT NULL
        CHECK (temperature_min_c_coverage BETWEEN 0 AND 1),

    precipitation_mm_coverage DOUBLE PRECISION NOT NULL
        CHECK (precipitation_mm_coverage BETWEEN 0 AND 1),

    sunshine_hours_coverage DOUBLE PRECISION NOT NULL
        CHECK (sunshine_hours_coverage BETWEEN 0 AND 1),

    source VARCHAR(255) NOT NULL,

    source_date DATE,

    confidence VARCHAR(50),

    PRIMARY KEY (h3_id, year, month),

    CHECK (temperature_min_c <= temperature_c),

    CHECK (temperature_c <= temperature_max_c)

);

CREATE INDEX idx_h3_climate_monthly_period
    ON h3_climate_monthly(year, month);
