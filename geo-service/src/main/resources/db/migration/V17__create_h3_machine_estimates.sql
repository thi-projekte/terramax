CREATE TABLE h3_machine_estimates (
    h3_id VARCHAR(20) PRIMARY KEY REFERENCES h3_cells(h3_id),
    synthetic_farm_count INTEGER NOT NULL CHECK (synthetic_farm_count > 0),
    synthetic_farm_area_ha DOUBLE PRECISION NOT NULL,
    synthetic_tractor_count INTEGER NOT NULL,
    synthetic_tractor_owner_farms INTEGER NOT NULL,
    tractors_up_to_40_kw INTEGER NOT NULL,
    tractors_41_60_kw INTEGER NOT NULL,
    tractors_61_100_kw INTEGER NOT NULL,
    tractors_101_plus_kw INTEGER NOT NULL,
    shared_machine_farms INTEGER NOT NULL,
    external_tractor_farms INTEGER NOT NULL,
    precision_farms INTEGER NOT NULL,
    gps_farms INTEGER NOT NULL,
    robotics_farms INTEGER NOT NULL,
    variable_rate_farms INTEGER NOT NULL,
    tractors_per_farm DOUBLE PRECISION,
    precision_farming_rate DOUBLE PRECISION
        CHECK (precision_farming_rate BETWEEN 0 AND 1),
    data_type VARCHAR(50) NOT NULL CHECK (data_type = 'synthetic'),
    total_recorded_area_ha DOUBLE PRECISION,
    estimated_farm_count DOUBLE PRECISION,
    modeled_to_recorded_area_ratio DOUBLE PRECISION,

    CHECK (
        synthetic_tractor_count =
        tractors_up_to_40_kw +
        tractors_41_60_kw +
        tractors_61_100_kw +
        tractors_101_plus_kw
    )
);
