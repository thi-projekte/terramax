import csv
import math
import os
from pathlib import Path

import psycopg2
from psycopg2.extras import execute_values

ROOT = Path(__file__).resolve().parents[1]
CSV_PATH = ROOT / "data/TerraMax_H3_Crops_Res6.csv"


def main():
    password = os.environ.get("PGPASSWORD")
    if not password:
        raise RuntimeError("PGPASSWORD ist nicht gesetzt")

    records = []
    seen = set()

    with CSV_PATH.open(encoding="utf-8-sig", newline="") as file:
        for row in csv.DictReader(file):
            h3_id = row["h3Index"].strip()
            crop_type = row["SNAR_BEZEICHNUNG"].strip()

            area_ha = float(row["sum"])
            parcel_count = int(row["count"])

            min_area = float(row["min"])
            max_area = float(row["max"])
            mean_area = float(row["mean"])
            stddev_area = float(row["stddev"])

            key = (h3_id, crop_type)

            if not h3_id or not crop_type:
                raise ValueError(f"Fehlender Wert: {key}")

            if len(h3_id) > 20 or len(crop_type) > 255:
                raise ValueError(f"Bezeichnung zu lang: {key}")

            if key in seen:
                raise ValueError(f"Duplikat: {key}")

            values = (
                area_ha, min_area, max_area,
                mean_area, stddev_area
            )

            if any(not math.isfinite(v) or v < 0 for v in values):
                raise ValueError(f"Ungueltige Flaeche: {key}")

            if parcel_count <= 0:
                raise ValueError(f"Ungueltige Anzahl: {key}")

            if not min_area <= mean_area <= max_area:
                raise ValueError(f"Ungueltige Statistik: {key}")

            seen.add(key)

            records.append((
                h3_id,
                crop_type,
                area_ha,
                parcel_count,
                min_area,
                max_area,
                mean_area,
                stddev_area,
                "INVEKOS 2024 / QGIS",
                None,
                "aggregated"
            ))

    if not records:
        raise ValueError("CSV enthaelt keine Datensaetze")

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

            missing = {r[0] for r in records} - valid_ids

            if missing:
                raise ValueError(f"Unbekannte H3-IDs: {missing}")

            execute_values(
                cursor,
                """
                INSERT INTO h3_crop_details (
                    h3_id,
                    crop_type,
                    area_ha,
                    parcel_count,
                    min_area_ha,
                    max_area_ha,
                    mean_area_ha,
                    stddev_area_ha,
                    source,
                    data_date,
                    confidence
                )
                VALUES %s
                ON CONFLICT (h3_id, crop_type)
                DO UPDATE SET
                    area_ha = EXCLUDED.area_ha,
                    parcel_count = EXCLUDED.parcel_count,
                    min_area_ha = EXCLUDED.min_area_ha,
                    max_area_ha = EXCLUDED.max_area_ha,
                    mean_area_ha = EXCLUDED.mean_area_ha,
                    stddev_area_ha = EXCLUDED.stddev_area_ha,
                    source = EXCLUDED.source,
                    data_date = EXCLUDED.data_date,
                    confidence = EXCLUDED.confidence
                """,
                records,
                page_size=1000
            )

    print("Import erfolgreich abgeschlossen!")
    print(f"Datensaetze: {len(records):,}")
    print(f"H3-Zellen: {len({r[0] for r in records})}")
    print(f"Nutzungsarten: {len({r[1] for r in records})}")
    print(f"Gesamtflaeche: {sum(r[2] for r in records):,.2f} ha")


if __name__ == "__main__":
    main()
