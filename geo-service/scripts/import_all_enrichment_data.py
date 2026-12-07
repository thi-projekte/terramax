from pathlib import Path
import os
import csv
import math
import pandas as pd
import psycopg2

from psycopg2 import sql
from psycopg2.extras import execute_values, Json

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
FARMS = DATA / "farms"

conn = psycopg2.connect(
    host="127.0.0.1",
    port=5433,
    dbname="terramax_geo",
    user="terramax_geo",
    password=os.environ["PGPASSWORD"]
)

def import_csv(cur, table, path, keys, expected):

    with path.open(encoding="utf-8-sig", newline="") as file:

        reader = csv.DictReader(file)
        columns = reader.fieldnames

        rows = [
            tuple(
                row[col] if row[col] != "" else None
                for col in columns
            )
            for row in reader
        ]

    if len(rows) != expected:
        raise ValueError(f"{table}: unerwartete Zeilenanzahl")

    query = sql.SQL("""
        INSERT INTO {table} ({columns})
        VALUES %s
        ON CONFLICT ({keys})
        DO UPDATE SET {updates}
    """).format(
        table=sql.Identifier(table),
        columns=sql.SQL(", ").join(
            map(sql.Identifier, columns)
        ),
        keys=sql.SQL(", ").join(
            map(sql.Identifier, keys)
        ),
        updates=sql.SQL(", ").join(
            sql.SQL("{} = EXCLUDED.{}").format(
                sql.Identifier(col),
                sql.Identifier(col)
            )
            for col in columns if col not in keys
        )
    )

    execute_values(
        cur,
        query.as_string(conn),
        rows,
        page_size=1000
    )

    cur.execute(
        sql.SQL("SELECT COUNT(*) FROM {}").format(
            sql.Identifier(table)
        )
    )

    actual = cur.fetchone()[0]

    if actual != expected:
        raise ValueError(f"{table}: Datenbankanzahl fehlerhaft")

    print(table, ":", actual, "Datensaetze")


def import_parameters(cur):

    files = [
        ("farm_size", "TerraMax_Farm_Size_Parameters.csv"),
        ("federal_state", "TerraMax_Federal_State_Parameters.csv")
    ]

    rows = []

    for parameter_type, filename in files:

        df = pd.read_csv(FARMS / filename)

        for record in df.to_dict("records"):

            category = record.pop("category")

            clean = {
                k: None if pd.isna(v) else v
                for k, v in record.items()
            }

            rows.append((
                parameter_type,
                category,
                Json(clean)
            ))

    execute_values(cur, """
        INSERT INTO agricultural_model_parameters (
            parameter_type, category, parameters
        )
        VALUES %s
        ON CONFLICT (parameter_type, category)
        DO UPDATE SET parameters = EXCLUDED.parameters
    """, rows)

    cur.execute("""
        SELECT COUNT(*) FROM agricultural_model_parameters
    """)

    if cur.fetchone()[0] != 18:
        raise ValueError("Modellparameter unvollstaendig")

    print("agricultural_model_parameters: 18 Datensaetze")


try:

    with conn:
        with conn.cursor() as cur:

            print("=== GESAMTIMPORT ===")

            import_csv(
                cur,
                "h3_municipality_weights",
                FARMS / "TerraMax_Municipality_H3_Weights.csv",
                ["gkz", "h3_id"],
                8901
            )

            import_csv(
                cur,
                "h3_farm_estimates",
                FARMS / "TerraMax_H3_Farm_Estimates.csv",
                ["h3_id"],
                2313
            )

            import_csv(
                cur,
                "crop_classification",
                DATA / "TerraMax_Crop_Classification.csv",
                ["SNAR_BEZEICHNUNG"],
                221
            )

            import_csv(
                cur,
                "h3_crop_categories",
                DATA / "TerraMax_H3_Crop_Categories.csv",
                ["h3_id", "category_code"],
                22362
            )

            import_csv(
                cur,
                "agricultural_statistical_references",
                FARMS / "TerraMax_Statistical_References.csv",
                ["source_file", "sheet", "source_row", "source_column"],
                2305
            )

            import_parameters(cur)

            print("\n=== GESAMTVALIDIERUNG ===")

            checks = [
                ("H3-Zellen",
                 "SELECT COUNT(*) FROM h3_cells",
                 2375),

                ("Gemeinden",
                 "SELECT COUNT(*) FROM municipality_farm_statistics",
                 2092),

                ("Agrarflaeche ha",
                 "SELECT SUM(area_ha) FROM h3_crop_categories",
                 2991640.56),

                ("Hauptbetriebe",
                 "SELECT SUM(estimated_farm_count) FROM h3_farm_estimates",
                 101322),

                ("Bergbauernbetriebe",
                 "SELECT SUM(estimated_mountain_farm_count) FROM h3_farm_estimates",
                 57962),

                ("Rinderbetriebe",
                 "SELECT SUM(estimated_cattle_farm_count) FROM h3_farm_estimates",
                 50210),

                ("Rinderbestand GVE",
                 "SELECT SUM(estimated_cattle_livestock_units) FROM h3_farm_estimates",
                 1350762.2),

                ("Betriebe mit LF",
                 "SELECT SUM(estimated_agricultural_farm_count) FROM h3_farm_estimates",
                 109046),

                ("Bewaesserbare Flaeche",
                 "SELECT SUM(estimated_irrigable_area_ha) FROM h3_farm_estimates",
                 112705),

                ("Monatliche Klimadaten",
                 "SELECT COUNT(*) FROM h3_climate_monthly",
                 285000),

                ("Master View",
                 "SELECT COUNT(*) FROM h3_master_dataset",
                 2375),

                ("Master View eindeutige H3-IDs",
                 "SELECT COUNT(DISTINCT h3_id) FROM h3_master_dataset",
                 2375),

                ("Master View mit Agrardaten",
                 "SELECT COUNT(*) FROM h3_master_dataset WHERE has_crop_data",
                 2313),

                ("Master View mit Betriebsdaten",
                 "SELECT COUNT(*) FROM h3_master_dataset WHERE has_farm_data",
                 2313),

                ("Master View mit Gelaendedaten",
                 "SELECT COUNT(*) FROM h3_master_dataset WHERE has_terrain_data",
                 2350),

                ("Master View mit Klimadaten",
                 "SELECT COUNT(*) FROM h3_master_dataset WHERE has_complete_climate_data",
                 2360),

                ("Fehlerhafte Gemeindegewichte",
                 """SELECT COUNT(*) FROM (
                     SELECT gkz
                     FROM h3_municipality_weights
                     GROUP BY gkz
                     HAVING ABS(SUM(allocation_weight)-1)>0.000001
                 ) x""",
                 0),

                ("Fehlerhafte Kulturanteile",
                 """SELECT COUNT(*) FROM (
                     SELECT h3_id
                     FROM h3_crop_categories
                     GROUP BY h3_id
                     HAVING ABS(SUM(area_share)-1)>0.000001
                 ) x""",
                 0)
            ]

            for label, query, expected in checks:

                cur.execute(query)
                actual = cur.fetchone()[0]

                if actual is None or not math.isclose(
                    float(actual),
                    expected,
                    rel_tol=0,
                    abs_tol=0.01
                ):
                    raise ValueError(
                        f"{label}: {actual}, erwartet {expected}"
                    )

                print(label, ":", round(float(actual), 2), "| OK")

            cur.execute("""
                SELECT version, success
                FROM flyway_schema_history
                ORDER BY installed_rank
            """)

            migrations = cur.fetchall()

            print("\n=== FLYWAY ===")

            for version, success in migrations:
                print("V" + str(version), "|", success)

            successful = {
                str(version)
                for version, success in migrations
                if success
            }

            if not set(map(str, range(1, 16))).issubset(successful):
                raise ValueError("Migrationen unvollstaendig")

    print("\n=== ALLES ERFOLGREICH IMPORTIERT ===")

except Exception:
    print("\nIMPORT FEHLGESCHLAGEN - Transaktion zurueckgerollt")
    raise

finally:
    conn.close()
