import csv
import math
import os
from pathlib import Path

import psycopg2
from psycopg2.extras import execute_values

ROOT = Path(__file__).resolve().parents[1]
CSV_PATH = ROOT / "data/TerraMax_H3_Terrain_v2.csv"


def parse_number(value):
    if value is None or value.strip().upper() in ("", "NULL"):
        return None

    number = float(value)

    if not math.isfinite(number):
        raise ValueError(f"Ungueltiger Zahlenwert: {value}")

    return number


def main():
    password = os.environ.get("PGPASSWORD")
    if not password:
        raise RuntimeError("PGPASSWORD ist nicht gesetzt")

    if os.environ.get("TERRAIN_SLOPE_UNIT") != "degrees":
        raise RuntimeError("Hangneigung in Grad noch nicht bestaetigt")

    records = []
    seen = set()

    with CSV_PATH.open(encoding="utf-8-sig", newline="") as file:
        for row in csv.DictReader(file):
            h3_id = row["h3Index"].strip()

            elevation = parse_number(row["elev_mean"])
            slope = parse_number(row["slope_mean"])

            elevation_count = float(row["elev_count"])
            slope_count = float(row["slope_count"])

            if not h3_id or h3_id in seen:
                raise ValueError(f"Fehlende oder doppelte H3-ID: {h3_id}")

            if slope is not None and not 0 <= slope <= 90:
                raise ValueError(f"Ungueltige Hangneigung: {h3_id}")

            if elevation_count < 0 or slope_count < 0:
                raise ValueError(f"Ungueltige Pixelanzahl: {h3_id}")

            if (elevation_count == 0) != (elevation is None):
                raise ValueError(f"Inkonsistente Hoehendaten: {h3_id}")

            if (slope_count == 0) != (slope is None):
                raise ValueError(f"Inkonsistente Hangneigungsdaten: {h3_id}")

            seen.add(h3_id)

            records.append((
                h3_id,
                elevation,
                slope,
                elevation_count,
                slope_count,
                "QGIS Terrain V2",
                None,
                "aggregated" if elevation is not None
                and slope is not None else "incomplete"
            ))

    if not records:
        raise ValueError("Keine Datensaetze vorhanden")

    print(f"CSV validiert: {len(records):,} Datensaetze")

    with psycopg2.connect(
        host="127.0.0.1",
        port=5433,
        dbname="terramax_geo",
        user="terramax_geo",
        password=password
    ) as connection:
        with connection.cursor() as cursor:

            cursor.execute("SELECT h3_id FROM h3_cells")
            valid_ids = {row[0] for row in cursor.fetchall()}

            if seen != valid_ids:
                raise ValueError(
                    f"Unbekannte H3-IDs: {seen - valid_ids}; "
                    f"Fehlende H3-IDs: {valid_ids - seen}"
                )

            execute_values(
                cursor,
                """
                INSERT INTO h3_terrain (
                    h3_id,
                    elevation_m,
                    slope_deg,
                    elevation_pixel_count,
                    slope_pixel_count,
                    source,
                    data_date,
                    confidence
                )
                VALUES %s
                ON CONFLICT (h3_id)
                DO UPDATE SET
                    elevation_m = EXCLUDED.elevation_m,
                    slope_deg = EXCLUDED.slope_deg,
                    elevation_pixel_count = EXCLUDED.elevation_pixel_count,
                    slope_pixel_count = EXCLUDED.slope_pixel_count,
                    source = EXCLUDED.source,
                    data_date = EXCLUDED.data_date,
                    confidence = EXCLUDED.confidence
                """,
                records,
                page_size=1000
            )

    print("Terrain-Import erfolgreich!")
    print(f"Datensaetze: {len(records)}")
    print(f"Gueltige Hoehenwerte: {sum(r[1] is not None for r in records)}")
    print(f"Gueltige Hangneigungen: {sum(r[2] is not None for r in records)}")
    print(f"Fehlende Hoehenwerte: {sum(r[1] is None for r in records)}")
    print(f"Fehlende Hangneigungen: {sum(r[2] is None for r in records)}")


if __name__ == "__main__":
    main()
