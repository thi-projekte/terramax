CREATE TABLE john_deere_products (
    series VARCHAR(20) PRIMARY KEY,
    manufacturer VARCHAR(100) NOT NULL,
    segment VARCHAR(100) NOT NULL,
    application VARCHAR(200) NOT NULL,
    source_type VARCHAR(50) NOT NULL
);

CREATE TABLE synthetic_product_affinities (
    synthetic_farm_id VARCHAR(30) PRIMARY KEY
        REFERENCES synthetic_farm_profiles(synthetic_farm_id),

    h3_id VARCHAR(20) NOT NULL
        REFERENCES h3_cells(h3_id),

    crop_category VARCHAR(100) NOT NULL,

    primary_series VARCHAR(20)
        REFERENCES john_deere_products(series),

    alternative_series VARCHAR(20)
        REFERENCES john_deere_products(series),

    primary_affinity_score DOUBLE PRECISION
        CHECK (primary_affinity_score BETWEEN 0 AND 100),

    alternative_affinity_score DOUBLE PRECISION
        CHECK (alternative_affinity_score BETWEEN 0 AND 100),

    data_type VARCHAR(50) NOT NULL
        CHECK (data_type = 'synthetic'),

    model_version VARCHAR(100) NOT NULL,

    CHECK (
        (primary_series IS NULL)
        = (primary_affinity_score IS NULL)
    ),

    CHECK (
        (alternative_series IS NULL)
        = (alternative_affinity_score IS NULL)
    ),

    CHECK (
        alternative_series IS NULL
        OR (
            primary_series IS NOT NULL
            AND alternative_series <> primary_series
        )
    )
);

CREATE INDEX idx_product_affinities_h3
    ON synthetic_product_affinities(h3_id);

CREATE INDEX idx_product_affinities_series
    ON synthetic_product_affinities(primary_series);

CREATE TABLE h3_crop_product_affinities (
    h3_id VARCHAR(20) NOT NULL
        REFERENCES h3_cells(h3_id),

    crop_category VARCHAR(100) NOT NULL,

    series VARCHAR(20) NOT NULL
        REFERENCES john_deere_products(series),

    synthetic_farm_count INTEGER NOT NULL
        CHECK (synthetic_farm_count > 0),

    modeled_farm_area_ha DOUBLE PRECISION NOT NULL
        CHECK (modeled_farm_area_ha >= 0),

    associated_tractor_count INTEGER NOT NULL
        CHECK (associated_tractor_count >= 0),

    mean_affinity_score DOUBLE PRECISION NOT NULL
        CHECK (mean_affinity_score BETWEEN 0 AND 100),

    total_crop_farms INTEGER NOT NULL
        CHECK (total_crop_farms > 0),

    recorded_crop_area_ha DOUBLE PRECISION NOT NULL
        CHECK (recorded_crop_area_ha > 0),

    crop_farm_share DOUBLE PRECISION NOT NULL
        CHECK (crop_farm_share BETWEEN 0 AND 1),

    data_type VARCHAR(50) NOT NULL
        CHECK (data_type = 'synthetic'),

    model_version VARCHAR(100) NOT NULL,

    CHECK (synthetic_farm_count <= total_crop_farms),

    PRIMARY KEY (h3_id, crop_category, series)
);

CREATE INDEX idx_h3_crop_products_category
    ON h3_crop_product_affinities(crop_category);

CREATE INDEX idx_h3_crop_products_series
    ON h3_crop_product_affinities(series);

CREATE TABLE h3_product_potential (
    h3_id VARCHAR(20) NOT NULL
        REFERENCES h3_cells(h3_id),

    series VARCHAR(20) NOT NULL
        REFERENCES john_deere_products(series),

    synthetic_farm_count INTEGER NOT NULL
        CHECK (synthetic_farm_count > 0),

    modeled_farm_area_ha DOUBLE PRECISION NOT NULL
        CHECK (modeled_farm_area_ha >= 0),

    associated_tractor_count INTEGER NOT NULL
        CHECK (associated_tractor_count >= 0),

    mean_affinity_score DOUBLE PRECISION NOT NULL
        CHECK (mean_affinity_score BETWEEN 0 AND 100),

    total_synthetic_farms INTEGER NOT NULL
        CHECK (total_synthetic_farms > 0),

    regional_farm_share DOUBLE PRECISION NOT NULL
        CHECK (regional_farm_share BETWEEN 0 AND 1),

    reference_p95 DOUBLE PRECISION NOT NULL
        CHECK (reference_p95 > 0),

    normalized_farm_count DOUBLE PRECISION NOT NULL
        CHECK (normalized_farm_count BETWEEN 0 AND 1),

    product_potential_score DOUBLE PRECISION NOT NULL
        CHECK (product_potential_score BETWEEN 0 AND 100),

    data_type VARCHAR(50) NOT NULL
        CHECK (data_type = 'synthetic'),

    model_version VARCHAR(100) NOT NULL,

    CHECK (synthetic_farm_count <= total_synthetic_farms),

    PRIMARY KEY (h3_id, series)
);

CREATE INDEX idx_h3_product_potential_series
    ON h3_product_potential(series);

CREATE INDEX idx_h3_product_potential_score
    ON h3_product_potential(series, product_potential_score DESC);
