CREATE TABLE synthetic_farm_profiles (
    synthetic_farm_id VARCHAR(30) PRIMARY KEY,
    h3_id VARCHAR(20) NOT NULL REFERENCES h3_cells(h3_id),
    state VARCHAR(100) NOT NULL,
    farm_size_class VARCHAR(100) NOT NULL,
    farm_area_ha DOUBLE PRECISION NOT NULL CHECK (farm_area_ha > 0),
    tractor_count INTEGER NOT NULL CHECK (tractor_count >= 0),
    owns_tractor BOOLEAN NOT NULL,
    uses_shared_machines BOOLEAN NOT NULL,
    uses_external_tractors BOOLEAN NOT NULL,
    uses_precision_farming BOOLEAN NOT NULL,
    uses_gps BOOLEAN NOT NULL,
    uses_robotics BOOLEAN NOT NULL,
    uses_variable_rate BOOLEAN NOT NULL,
    tractors_up_to_40_kw INTEGER NOT NULL CHECK (tractors_up_to_40_kw >= 0),
    tractors_41_60_kw INTEGER NOT NULL CHECK (tractors_41_60_kw >= 0),
    tractors_61_100_kw INTEGER NOT NULL CHECK (tractors_61_100_kw >= 0),
    tractors_101_plus_kw INTEGER NOT NULL CHECK (tractors_101_plus_kw >= 0),
    data_type VARCHAR(50) NOT NULL CHECK (data_type = 'synthetic'),
    statistical_reference_year INTEGER NOT NULL,
    regional_reference_year INTEGER NOT NULL,

    CHECK (
        tractor_count =
        tractors_up_to_40_kw +
        tractors_41_60_kw +
        tractors_61_100_kw +
        tractors_101_plus_kw
    ),

    CHECK (owns_tractor = (tractor_count > 0))
);

CREATE INDEX idx_synthetic_farms_h3
    ON synthetic_farm_profiles(h3_id);

CREATE INDEX idx_synthetic_farms_state
    ON synthetic_farm_profiles(state);
