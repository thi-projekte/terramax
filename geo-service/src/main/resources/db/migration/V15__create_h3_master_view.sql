CREATE VIEW h3_master_dataset AS

WITH crop_summary AS (
    SELECT h3_id,
           SUM(area_ha) AS total_recorded_area_ha,
           jsonb_object_agg(
               category_code,
               jsonb_build_object(
                   'name', category_name,
                   'area_ha', area_ha,
                   'area_share', area_share
               )
           ) AS crop_categories
    FROM h3_crop_categories
    GROUP BY h3_id
),

state_areas AS (
    SELECT w.h3_id,
           m.state,
           SUM(w.agricultural_area_ha) AS area_ha
    FROM h3_municipality_weights w
    JOIN municipality_farm_statistics m
        ON w.gkz = m.gkz
    GROUP BY w.h3_id, m.state
),

state_weights AS (
    SELECT h3_id,
           state,
           area_ha / SUM(area_ha)
               OVER (PARTITION BY h3_id) AS state_share
    FROM state_areas
),

state_summary AS (
    SELECT h3_id,
           jsonb_object_agg(state, state_share) AS state_shares,
           (ARRAY_AGG(state ORDER BY state_share DESC, state))[1]
               AS dominant_agricultural_state,
           MAX(state_share) AS dominant_state_share
    FROM state_weights
    GROUP BY h3_id
)

SELECT
    h.h3_id,
    c.total_recorded_area_ha,
    c.crop_categories,
    t.elevation_m,
    t.slope_deg,
    t.elevation_pixel_count,
    t.slope_pixel_count,
    to_jsonb(cl) - 'h3_id' AS climate,
    to_jsonb(f) - 'h3_id' AS farm_estimates,
    s.dominant_agricultural_state,
    s.dominant_state_share,
    s.state_shares,
    c.h3_id IS NOT NULL AS has_crop_data,
    (t.elevation_m IS NOT NULL AND t.slope_deg IS NOT NULL)
        AS has_terrain_data,
    COALESCE(cl.valid_years = 10, FALSE)
        AS has_complete_climate_data,
    f.estimated_farm_count IS NOT NULL AS has_farm_data,
    c.total_recorded_area_ha /
        NULLIF(f.estimated_farm_count, 0)
        AS recorded_area_per_estimated_farm_ha,
    f.estimated_irrigable_area_ha > c.total_recorded_area_ha
        AS irrigable_area_exceeds_recorded_area

FROM h3_cells h
LEFT JOIN crop_summary c ON h.h3_id = c.h3_id
LEFT JOIN h3_terrain t ON h.h3_id = t.h3_id
LEFT JOIN h3_climate_longterm cl ON h.h3_id = cl.h3_id
LEFT JOIN h3_farm_estimates f ON h.h3_id = f.h3_id
LEFT JOIN state_summary s ON h.h3_id = s.h3_id;
