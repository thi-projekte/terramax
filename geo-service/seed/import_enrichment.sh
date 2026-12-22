#!/usr/bin/env bash

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

CONTAINER="${1:?Docker-Container angeben}"
DB="${2:?Datenbank angeben}"
DB_USER="${3:-terramax_geo}"
DUMP="${4:-$ROOT/terramax_enrichment.dump}"

if [[ ! -s "$DUMP" ]]; then
    echo "FEHLER: Datenpaket fehlt oder ist leer: $DUMP"
    exit 1
fi

echo "=== TERRAMAX DATENIMPORT ==="
echo "Container: $CONTAINER"
echo "Datenbank: $DB"
echo "Datenpaket: $DUMP"

{
cat <<'SQL'
BEGIN;

SET LOCAL search_path TO public;

LOCK TABLE
    h3_cells,
    h3_crop_details,
    h3_terrain,
    h3_climate_monthly,
    municipality_farm_statistics,
    h3_municipality_weights,
    h3_farm_estimates,
    crop_classification,
    h3_crop_categories,
    agricultural_statistical_references,
    agricultural_model_parameters,
    synthetic_farm_profiles,
    h3_machine_estimates,
    john_deere_products,
    synthetic_product_affinities,
    h3_crop_product_affinities,
    h3_product_potential
IN SHARE ROW EXCLUSIVE MODE;

DO $$
DECLARE
    tab TEXT;
    n BIGINT;
BEGIN
    IF (SELECT COUNT(*) FROM h3_cells) <> 2375 THEN
        RAISE EXCEPTION 'H3-Grunddaten fehlen oder sind abweichend';
    END IF;

    IF (
        SELECT md5(string_agg(
            h3_id::text, ',' ORDER BY h3_id::text
        ))
        FROM public.h3_cells
    ) IS DISTINCT FROM '74610b23acb4f05e1db4bd3a705dde86'
    THEN
        RAISE EXCEPTION 'H3-Referenzpruefsumme stimmt nicht ueberein';
    END IF;

    IF to_regclass('public.flyway_schema_history') IS NULL THEN
        RAISE EXCEPTION 'Flyway-Migrationshistorie fehlt';
    END IF;

    IF (
        SELECT COUNT(DISTINCT version)
        FROM public.flyway_schema_history
        WHERE success = true
        AND version IN (
            '1','2','3','4','5','6','7','8','9',
            '10','11','12','13','14','15','16','17','18'
        )
    ) <> 18 THEN
        RAISE EXCEPTION 'Flyway-Migrationen V1-V18 nicht vollstaendig';
    END IF;

    FOREACH tab IN ARRAY ARRAY[
        'h3_crop_details',
        'h3_terrain',
        'h3_climate_monthly',
        'municipality_farm_statistics',
        'h3_municipality_weights',
        'h3_farm_estimates',
        'crop_classification',
        'h3_crop_categories',
        'agricultural_statistical_references',
        'agricultural_model_parameters',
        'synthetic_farm_profiles',
        'h3_machine_estimates',
        'john_deere_products',
        'synthetic_product_affinities',
        'h3_crop_product_affinities',
        'h3_product_potential'
    ]
    LOOP
        EXECUTE format(
            'SELECT COUNT(*) FROM public.%I', tab
        ) INTO n;

        IF n <> 0 THEN
            RAISE EXCEPTION
                'Tabelle % ist nicht leer. Import abgebrochen.', tab;
        END IF;
    END LOOP;
END $$;
SQL

docker exec -i "$CONTAINER" \
pg_restore \
--file=- \
--data-only \
--no-owner \
--no-privileges \
--exit-on-error \
< "$DUMP" || exit 1

cat <<'SQL'
SET LOCAL search_path TO public;

DO $$
BEGIN
    IF (SELECT COUNT(*) FROM h3_crop_details) <> 71082
    OR (SELECT COUNT(*) FROM h3_terrain) <> 2375
    OR (SELECT COUNT(*) FROM h3_climate_monthly) <> 285000
    OR (SELECT COUNT(*) FROM municipality_farm_statistics) <> 2092
    OR (SELECT COUNT(*) FROM h3_municipality_weights) <> 8901
    OR (SELECT COUNT(*) FROM h3_farm_estimates) <> 2313
    OR (SELECT COUNT(*) FROM crop_classification) <> 221
    OR (SELECT COUNT(*) FROM h3_crop_categories) <> 22362
    OR (SELECT COUNT(*) FROM agricultural_statistical_references) <> 2305
    OR (SELECT COUNT(*) FROM agricultural_model_parameters) <> 18
    OR (SELECT COUNT(*) FROM synthetic_farm_profiles) <> 101322
    OR (SELECT COUNT(*) FROM h3_machine_estimates) <> 2298
    OR (SELECT SUM(tractor_count) FROM synthetic_farm_profiles) <> 251664
    OR (SELECT SUM(synthetic_tractor_count) FROM h3_machine_estimates) <> 251664
    OR (SELECT COUNT(*) FROM h3_master_dataset) <> 2375
    OR (SELECT COUNT(*) FROM john_deere_products) <> 14
    OR (SELECT COUNT(*) FROM synthetic_product_affinities) <> 101322
    OR (SELECT COUNT(*) FROM h3_crop_product_affinities) <> 20940
    OR (SELECT COUNT(*) FROM h3_product_potential) <> 8001
    OR (
        SELECT COUNT(*)
        FROM synthetic_product_affinities
        WHERE primary_series IS NOT NULL
    ) <> 97272
    OR (
        SELECT SUM(synthetic_farm_count)
        FROM h3_crop_product_affinities
    ) IS DISTINCT FROM 97272::bigint
    OR (
        SELECT SUM(synthetic_farm_count)
        FROM h3_product_potential
    ) IS DISTINCT FROM 97272::bigint
    OR EXISTS (
        SELECT 1
        FROM synthetic_product_affinities a
        JOIN synthetic_farm_profiles f
          ON a.synthetic_farm_id = f.synthetic_farm_id
        WHERE a.h3_id <> f.h3_id
    )
    THEN
        RAISE EXCEPTION 'Datenvalidierung fehlgeschlagen';
    END IF;

    RAISE NOTICE 'Alle Datenvalidierungen erfolgreich';
END $$;

COMMIT;
SQL

} | docker exec -i "$CONTAINER" \
psql -X \
-v ON_ERROR_STOP=1 \
-U "$DB_USER" \
-d "$DB"

echo "=== IMPORT ERFOLGREICH ABGESCHLOSSEN ==="
