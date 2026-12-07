from pathlib import Path
import os
import math
import pandas as pd
import psycopg2
from psycopg2.extras import execute_values
from psycopg2 import sql

ROOT = Path(__file__).resolve().parents[1]

INPUT = (
    ROOT / "data/farms/"
    "TerraMax_Municipality_Farm_Data.csv"
)

df = pd.read_csv(
    INPUT,
    dtype={
        "gkz": str,
        "district_code": str,
        "state_code": str
    }
)

if len(df) != 2092:
    raise ValueError("Unerwartete Gemeindeanzahl")

if not df.gkz.is_unique:
    raise ValueError("Doppelte Gemeindekennzahlen")

if not df.gkz.str.fullmatch(r"\d{5}").all():
    raise ValueError("Ungueltige Gemeindekennzahlen")

integer_columns = [
    "farm_count",
    "mountain_farm_count",
    "cattle_farm_count",
    "agricultural_farm_count"
]

integer_columns += [
    col for col in df.columns
    if col.endswith("_year")
    or col.endswith("_vienna_districts")
]

columns = list(df.columns) + ["source"]

rows = []

for record in df.to_dict("records"):

    values = []

    for col in df.columns:

        value = record[col]

        if pd.isna(value):
            value = None

        elif col in integer_columns:

            if not float(value).is_integer():
                raise ValueError(f"Keine Ganzzahl: {col}")

            value = int(value)

        elif isinstance(value, float):

            if not math.isfinite(value):
                raise ValueError(f"Ungueltiger Wert: {col}")

        values.append(value)

    values.append("GeDaBa / BEV")
    rows.append(tuple(values))

conn = psycopg2.connect(
    host="127.0.0.1",
    port=5433,
    dbname="terramax_geo",
    user="terramax_geo",
    password=os.environ["PGPASSWORD"]
)

query = sql.SQL("""
    INSERT INTO municipality_farm_statistics ({columns})
    VALUES %s
    ON CONFLICT (gkz) DO UPDATE SET {updates}
""").format(
    columns=sql.SQL(", ").join(
        map(sql.Identifier, columns)
    ),
    updates=sql.SQL(", ").join(
        sql.SQL("{} = EXCLUDED.{}").format(
            sql.Identifier(col),
            sql.Identifier(col)
        )
        for col in columns if col != "gkz"
    )
)

try:
    with conn:
        with conn.cursor() as cur:

            execute_values(
                cur,
                query.as_string(conn),
                rows,
                page_size=500
            )

            cur.execute("""
                SELECT COUNT(*),
                       SUM(farm_count),
                       SUM(mountain_farm_count),
                       SUM(cattle_farm_count),
                       SUM(cattle_livestock_units),
                       SUM(agricultural_farm_count),
                       SUM(irrigable_area_ha)
                FROM municipality_farm_statistics
            """)

            result = cur.fetchone()

            expected = [
                2092,
                102331,
                57997,
                50392,
                1358931.4,
                110239,
                122325
            ]

            if not all(
                math.isclose(float(a), float(b),
                             rel_tol=0, abs_tol=0.01)
                for a, b in zip(result, expected)
            ):
                raise ValueError("Datenbankbilanz fehlerhaft")

    print("=== IMPORT ERFOLGREICH ===")
    print("Gemeinden:", result[0])
    print("Hauptbetriebe:", result[1])
    print("Bergbauernbetriebe:", result[2])
    print("Betriebe mit Rindern:", result[3])
    print("Rinderbestand GVE:", round(result[4], 2))
    print("Betriebe mit LF:", result[5])
    print("Bewaesserbare Flaeche ha:", result[6])
    print("Alle Bilanzpruefungen bestanden: Ja")

finally:
    conn.close()
