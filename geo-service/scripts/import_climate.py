from pathlib import Path
import os

import numpy as np
import pandas as pd
import psycopg2
from psycopg2.extras import execute_values

ROOT = Path(__file__).resolve().parents[1]

CSV_PATH = (
    ROOT / "data/TerraMax_H3_Climate_Monthly_2015_2024.csv"
)

PARAMETERS = [
    "temperature_c",
    "temperature_max_c",
    "temperature_min_c",
    "precipitation_mm",
    "sunshine_hours"
]

COVERAGE = [f"{p}_coverage" for p in PARAMETERS]

SOURCE = "GeoSphere Austria - SPARTACUS Monthly V3"


def main():
    df = pd.read_csv(CSV_PATH)

    if len(df) != 285000:
        raise ValueError("Unerwartete Datensatzanzahl")

    if df.duplicated(["h3_id", "year", "month"]).any():
        raise ValueError("Doppelte Datensaetze")

    if df.h3_id.nunique() != 2375:
        raise ValueError("Unerwartete Anzahl H3-Zellen")

    print(f"CSV geladen: {len(df):,} Datensaetze")

    records = []

    for row in df.itertuples(index=False):

        values = [
            float(getattr(row, p))
            if pd.notna(getattr(row, p))
            else None
            for p in PARAMETERS
        ]

        coverage = [
            float(getattr(row, p))
            for p in COVERAGE
        ]

        if not all(
            np.isfinite(c) and 0 <= c <= 1
            for c in coverage
        ):
            raise ValueError("Ungueltige Rasterabdeckung")

        confidence = (
            "no_data" if min(coverage) == 0
            else "partial_coverage" if min(coverage) < 0.5
            else "available"
        )

        records.append((
            row.h3_id,
            int(row.year),
            int(row.month),
            *values,
            *coverage,
            SOURCE,
            None,
            confidence
        ))

    columns = [
        "h3_id", "year", "month",
        *PARAMETERS,
        *COVERAGE,
        "source", "source_date", "confidence"
    ]

    updates = ", ".join(
        f"{c} = EXCLUDED.{c}"
        for c in columns[3:]
    )

    sql = f"""
        INSERT INTO h3_climate_monthly
        ({", ".join(columns)})
        VALUES %s
        ON CONFLICT (h3_id, year, month)
        DO UPDATE SET {updates}
    """

    conn = psycopg2.connect(
        host="127.0.0.1",
        port=5433,
        dbname="terramax_geo",
        user="terramax_geo",
        password=os.environ["PGPASSWORD"]
    )

    try:
        with conn:
            with conn.cursor() as cur:

                cur.execute("SELECT h3_id FROM h3_cells")
                db_ids = {row[0] for row in cur.fetchall()}

                if not set(df.h3_id).issubset(db_ids):
                    raise ValueError("Unbekannte H3-IDs")

                print("H3-Referenzen erfolgreich geprueft")

                batch_size = 10000

                for start in range(0, len(records), batch_size):

                    batch = records[start:start + batch_size]

                    execute_values(
                        cur,
                        sql,
                        batch,
                        page_size=2000
                    )

                    print(
                        f"Verarbeitet: "
                        f"{min(start + batch_size, len(records)):,}"
                        f" / {len(records):,}",
                        flush=True
                    )

                cur.execute(
                    "SELECT COUNT(*) FROM h3_climate_monthly"
                )

                print("Datensaetze in PostgreSQL:", cur.fetchone()[0])

        print("Import erfolgreich abgeschlossen!")

    finally:
        conn.close()


if __name__ == "__main__":
    main()
