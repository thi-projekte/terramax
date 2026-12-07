from pathlib import Path
from collections import defaultdict

import geopandas as gpd
import pandas as pd
import numpy as np
import pyogrio

ROOT = Path(__file__).resolve().parents[1]

INPUT = (
    Path.home() / "Documents" /
    "TerraMax_H3_Alle_Kulturen_Res6.gpkg"
)

MUNICIPALITIES = (
    ROOT / "data/municipalities/"
    "Austria_Municipalities_Harmonized.gpkg"
)

OUTPUT = (
    ROOT / "data/farms/"
    "TerraMax_Municipality_H3_Weights.csv"
)

BATCH_SIZE = 25000


def main():

    print("Gemeindegeometrien laden ...", flush=True)

    municipalities = gpd.read_file(MUNICIPALITIES)
    municipalities = municipalities[["GKZ", "geometry"]]
    municipalities = municipalities.to_crs("EPSG:3035")

    municipalities["GKZ"] = (
        municipalities.GKZ.astype(str).str.zfill(5)
    )

    info = pyogrio.read_info(INPUT)
    total = info["features"]

    print("Gemeinden:", len(municipalities))
    print("Agrarfragmente:", total)
    print("Blockgroesse:", BATCH_SIZE)

    aggregated = defaultdict(float)

    original_area = 0.0
    assigned_area = 0.0
    processed = 0

    for start in range(0, total, BATCH_SIZE):

        batch = pyogrio.read_dataframe(
            INPUT,
            columns=["h3Index", "area_ha"],
            skip_features=start,
            max_features=BATCH_SIZE
        )

        processed += len(batch)

        original_area += batch["area_ha"].sum()

        batch = batch.to_crs("EPSG:3035")

        batch = batch[
            batch.geometry.notna()
            & ~batch.geometry.is_empty
        ].copy()

        if not batch.geometry.is_valid.all():
            batch["geometry"] = batch.geometry.make_valid()

        intersections = gpd.overlay(
            batch[["h3Index", "geometry"]],
            municipalities,
            how="intersection",
            keep_geom_type=True,
            make_valid=True
        )

        intersections["agricultural_area_ha"] = (
            intersections.geometry.area / 10000
        )

        intersections = intersections[
            intersections.agricultural_area_ha > 0
        ]

        grouped = intersections.groupby(
            ["GKZ", "h3Index"]
        )["agricultural_area_ha"].sum()

        for key, value in grouped.items():
            aggregated[key] += float(value)

        assigned_area += grouped.sum()

        print(
            f"Verarbeitet: {processed:,}/{total:,} "
            f"({processed / total * 100:.2f} %) "
            f"| Zuordnungen: {len(aggregated):,}",
            flush=True
        )

    if processed != total:
        raise ValueError("Nicht alle Fragmente verarbeitet")

    result = pd.DataFrame(
        [
            {
                "gkz": gkz,
                "h3_id": h3_id,
                "agricultural_area_ha": area
            }
            for (gkz, h3_id), area in aggregated.items()
        ]
    )

    result["municipality_agricultural_area_ha"] = (
        result.groupby("gkz")[
            "agricultural_area_ha"
        ].transform("sum")
    )

    result["allocation_weight"] = (
        result.agricultural_area_ha
        / result.municipality_agricultural_area_ha
    )

    weight_sums = result.groupby(
        "gkz"
    ).allocation_weight.sum()

    if not np.allclose(weight_sums, 1):
        raise ValueError("Gewichte ergeben nicht 100 Prozent")

    result = result.sort_values(["gkz", "h3_id"])

    result.to_csv(OUTPUT, index=False)

    print("\n=== ERGEBNIS ===")
    print("Verarbeitete Fragmente:", processed)
    print("Gemeinde-H3-Zuordnungen:", len(result))
    print("Gemeinden:", result.gkz.nunique())
    print("H3-Zellen:", result.h3_id.nunique())

    print("Originale Agrarflaeche ha:",
          round(original_area, 2))

    print("Zugeordnete Agrarflaeche ha:",
          round(assigned_area, 2))

    print("Flaechendifferenz ha:",
          round(original_area - assigned_area, 2))

    print("Flaechenabdeckung:",
          round(assigned_area / original_area * 100, 4),
          "%")

    print("Gewichtssummen korrekt: Ja")

    print("\nBeispieldaten:")
    print(result.head(10).to_string(index=False))

    print("\nDatei:", OUTPUT)


if __name__ == "__main__":
    main()
