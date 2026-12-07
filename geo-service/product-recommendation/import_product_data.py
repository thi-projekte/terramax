from pathlib import Path
import subprocess
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
CONFIG = Path(__file__).resolve().parent
DATA = ROOT / "data/products"

CONTAINER = "terramax-ticket17-team-geo-db-1"
DATABASE = "terramax_geo"
DB_USER = "terramax_geo"

datasets = [
    (
        "john_deere_products",
        CONFIG / "john_deere_catalog.csv",
        14
    ),
    (
        "synthetic_product_affinities",
        DATA / "farm_product_affinities.csv",
        101322
    ),
    (
        "h3_crop_product_affinities",
        DATA / "h3_crop_product_affinities.csv",
        20940
    ),
    (
        "h3_product_potential",
        DATA / "h3_product_potential.csv",
        8001
    )
]

sql = [
    "BEGIN;",
    "SET LOCAL search_path TO public;"
]

sql.append("""
LOCK TABLE
    synthetic_farm_profiles,
    john_deere_products,
    synthetic_product_affinities,
    h3_crop_product_affinities,
    h3_product_potential
IN SHARE ROW EXCLUSIVE MODE;
""")

sql.append("""
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM flyway_schema_history
        WHERE version = '18' AND success
    ) THEN
        RAISE EXCEPTION 'Flyway V18 fehlt';
    END IF;

    IF (SELECT COUNT(*) FROM synthetic_farm_profiles)
        <> 101322 THEN
        RAISE EXCEPTION 'Betriebsdaten unvollstaendig';
    END IF;

    IF EXISTS (SELECT 1 FROM john_deere_products)
    OR EXISTS (SELECT 1 FROM synthetic_product_affinities)
    OR EXISTS (SELECT 1 FROM h3_crop_product_affinities)
    OR EXISTS (SELECT 1 FROM h3_product_potential)
    THEN
        RAISE EXCEPTION 'Produkttabellen sind nicht leer';
    END IF;
END $$;
""")

for table, path, expected in datasets:

    df = pd.read_csv(path)

    assert len(df) == expected, (
        f"{table}: unexpected row count"
    )

    columns = ", ".join(
        f'"{column}"' for column in df.columns
    )

    sql.append(
        f"COPY {table} ({columns}) "
        "FROM STDIN WITH (FORMAT CSV, HEADER TRUE);"
    )

    sql.append(
        df.to_csv(index=False).rstrip("\n")
    )

    sql.append(r"\.")

    print(f"Prepared: {table} - {len(df)} rows")

sql.append("""
DO $$
BEGIN
    IF (SELECT COUNT(*) FROM john_deere_products) <> 14
    OR (SELECT COUNT(*) FROM synthetic_product_affinities)
        <> 101322
    OR (SELECT COUNT(*) FROM h3_crop_product_affinities)
        <> 20940
    OR (SELECT COUNT(*) FROM h3_product_potential)
        <> 8001
    THEN
        RAISE EXCEPTION 'Row count validation failed';
    END IF;

    IF (
        SELECT COUNT(*)
        FROM synthetic_product_affinities
        WHERE primary_series IS NOT NULL
    ) <> 97272 THEN
        RAISE EXCEPTION 'Affinity count mismatch';
    END IF;

    IF (
        SELECT SUM(synthetic_farm_count)
        FROM h3_crop_product_affinities
    ) <> 97272 THEN
        RAISE EXCEPTION 'Crop aggregation mismatch';
    END IF;

    IF (
        SELECT SUM(synthetic_farm_count)
        FROM h3_product_potential
    ) <> 97272 THEN
        RAISE EXCEPTION 'Regional aggregation mismatch';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM synthetic_product_affinities a
        JOIN synthetic_farm_profiles f
            ON a.synthetic_farm_id = f.synthetic_farm_id
        WHERE a.h3_id <> f.h3_id
    ) THEN
        RAISE EXCEPTION 'Farm H3 assignment mismatch';
    END IF;

    RAISE NOTICE 'All product data validations passed';
END $$;
""")

sql.append("COMMIT;")

subprocess.run(
    [
        "docker", "exec", "-i", CONTAINER,
        "psql", "-X",
        "-v", "ON_ERROR_STOP=1",
        "-U", DB_USER,
        "-d", DATABASE
    ],
    input="\n".join(sql) + "\n",
    text=True,
    check=True
)

print("\nProduct data imported successfully.")
