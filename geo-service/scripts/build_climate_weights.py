from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import shapely
import xarray as xr

ROOT = Path(__file__).resolve().parents[1]

H3_PATH = ROOT.parent / "frontend/public/austria_h3_resolution6.geojson"

REFERENCE = (
    ROOT / "data/climate/TM24/"
    "SPARTACUS3-MONTHLY_TM24_2024.nc"
)

OUTPUT = ROOT / "data/climate/h3_climate_weights.csv"


def main():
    print("H3-Raster laden ...", flush=True)

    h3 = gpd.read_file(H3_PATH)
    h3 = h3[["h3Index", "geometry"]].copy()

    if len(h3) != 2375 or not h3.h3Index.is_unique:
        raise ValueError("Unerwartetes H3-Raster")

    h3 = h3.to_crs("EPSG:3416")

    if not h3.geometry.is_valid.all():
        raise ValueError("Ungueltige H3-Geometrien")

    h3["h3_area_m2"] = h3.geometry.area

    print(f"H3-Zellen: {len(h3)}")

    with xr.open_dataset(REFERENCE) as ds:
        x = ds.x.values
        y = ds.y.values

    if not (
        np.allclose(np.diff(x), 1000)
        and np.allclose(np.diff(y), 1000)
    ):
        raise ValueError("Unerwartete Rasteraufloesung")

    xx, yy = np.meshgrid(x, y)
    rows, cols = np.indices(xx.shape)

    print("Klimapixel erzeugen ...", flush=True)

    pixels = gpd.GeoDataFrame(
        {
            "row": rows.ravel(),
            "col": cols.ravel()
        },
        geometry=shapely.box(
            xx.ravel() - 500,
            yy.ravel() - 500,
            xx.ravel() + 500,
            yy.ravel() + 500
        ),
        crs="EPSG:3416"
    )

    print(f"Klimapixel: {len(pixels)}")

    print("Raeumliche Verschneidung ...", flush=True)

    intersections = gpd.overlay(
        h3,
        pixels,
        how="intersection",
        keep_geom_type=True
    )

    intersections["weight_m2"] = (
        intersections.geometry.area
    )

    result = intersections[
        [
            "h3Index",
            "row",
            "col",
            "weight_m2",
            "h3_area_m2"
        ]
    ].copy()

    result = result[result.weight_m2 > 0]

    result = result.groupby(
        ["h3Index", "row", "col"],
        as_index=False
    ).agg(
        weight_m2=("weight_m2", "sum"),
        h3_area_m2=("h3_area_m2", "first")
    )

    result.to_csv(OUTPUT, index=False)

    print("\nRaeumliche Zuordnung abgeschlossen!")
    print(f"Zuordnungen: {len(result):,}")
    print(f"H3-Zellen: {result.h3Index.nunique()}")
    print(f"Datei: {OUTPUT}")


if __name__ == "__main__":
    main()
