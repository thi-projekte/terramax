CREATE TABLE municipality_farm_statistics (
    gkz VARCHAR(5) PRIMARY KEY,
    municipality VARCHAR(255) NOT NULL,
    district_code VARCHAR(10),
    state_code VARCHAR(10),
    state VARCHAR(100) NOT NULL,
    municipality_area_ha DOUBLE PRECISION NOT NULL
        CHECK (municipality_area_ha > 0),

    farm_count INTEGER CHECK (farm_count >= 0),
    farm_count_year INTEGER NOT NULL,
    farm_count_status VARCHAR(50),
    farm_count_vienna_districts INTEGER,

    mountain_farm_count INTEGER
        CHECK (mountain_farm_count >= 0),
    mountain_farm_count_year INTEGER NOT NULL,
    mountain_farm_count_status VARCHAR(50),
    mountain_farm_count_vienna_districts INTEGER,

    cattle_farm_count INTEGER
        CHECK (cattle_farm_count >= 0),
    cattle_farm_count_year INTEGER NOT NULL,
    cattle_farm_count_status VARCHAR(50),
    cattle_farm_count_vienna_districts INTEGER,

    cattle_livestock_units DOUBLE PRECISION
        CHECK (cattle_livestock_units >= 0),
    cattle_livestock_units_year INTEGER NOT NULL,
    cattle_livestock_units_status VARCHAR(50),
    cattle_livestock_units_vienna_districts INTEGER,

    agricultural_farm_count INTEGER
        CHECK (agricultural_farm_count >= 0),
    agricultural_farm_count_year INTEGER NOT NULL,
    agricultural_farm_count_status VARCHAR(50),
    agricultural_farm_count_vienna_districts INTEGER,

    irrigable_area_ha DOUBLE PRECISION
        CHECK (irrigable_area_ha >= 0),
    irrigable_area_ha_year INTEGER NOT NULL,
    irrigable_area_ha_status VARCHAR(50),
    irrigable_area_ha_vienna_districts INTEGER,

    source VARCHAR(255) NOT NULL DEFAULT 'GeDaBa / BEV'
);

CREATE INDEX idx_municipality_farm_state
    ON municipality_farm_statistics(state);
