from pathlib import Path

import numpy as np
import pandas as pd
import xarray as xr

ROOT = Path(__file__).resolve().parents[1]
CLIMATE = ROOT / "data/climate"

WEIGHTS = CLIMATE / "h3_climate_weights.csv"
OUTPUT = ROOT / "data/TerraMax_H3_Climate_Monthly_2015_2024.csv"

PARAMETERS = {
    "TM24": ("temperature_c", "degC", 1),
    "TX": ("temperature_max_c", "degC", 1),
    "TN": ("temperature_min_c", "degC", 1),
    "RR": ("precipitation_mm", "kg m-2", 1),
    "SA": ("sunshine_hours", "s", 3600)
}


def main():
    weights = pd.read_csv(WEIGHTS)

    ids = sorted(weights["h3Index"].unique())
    n_cells = len(ids)

    if n_cells != 2375:
        raise ValueError("Unerwartete Anzahl H3-Zellen")

    id_map = {h3_id: i for i, h3_id in enumerate(ids)}

    groups = weights["h3Index"].map(id_map).to_numpy()
    rows = weights["row"].to_numpy(dtype=int)
    cols = weights["col"].to_numpy(dtype=int)
    areas = weights["weight_m2"].to_numpy(dtype=float)

    cell_areas = (
        weights.groupby("h3Index")["h3_area_m2"]
        .first()
        .reindex(ids)
        .to_numpy()
    )

    if not np.all(np.isfinite(areas) & (areas > 0)):
        raise ValueError("Ungueltige Flaechengewichte")

    if not np.all(np.isfinite(cell_areas) & (cell_areas > 0)):
        raise ValueError("Ungueltige H3-Flaechen")

    reference = (
        CLIMATE / "TM24/SPARTACUS3-MONTHLY_TM24_2024.nc"
    )

    with xr.open_dataset(reference) as ds:
        ref_x = ds.x.values.copy()
        ref_y = ds.y.values.copy()

    results = []

    for year in range(2015, 2025):

        print(f"Verarbeite Jahr {year} ...", flush=True)

        frame = pd.DataFrame({
            "h3_id": np.tile(ids, 12),
            "year": year,
            "month": np.repeat(np.arange(1, 13), n_cells)
        })

        for parameter, config in PARAMETERS.items():

            column, unit, divisor = config

            path = (
                CLIMATE / parameter /
                f"SPARTACUS3-MONTHLY_{parameter}_{year}.nc"
            )

            with xr.open_dataset(path) as ds:

                if (
                    not np.array_equal(ds.x.values, ref_x)
                    or not np.array_equal(ds.y.values, ref_y)
                    or ds.attrs.get("crs") != "EPSG:3416"
                ):
                    raise ValueError(f"Rasterabweichung: {path}")

                if ds[parameter].attrs.get("units") != unit:
                    raise ValueError(f"Falsche Einheit: {path}")

                dates = pd.DatetimeIndex(ds.time.values)

                if (
                    len(dates) != 12
                    or list(dates.month) != list(range(1, 13))
                    or not all(dates.year == year)
                ):
                    raise ValueError(f"Falsche Zeitdimension: {path}")

                values = (
                    ds[parameter]
                    .transpose("time", "y", "x")
                    .values
                )

            monthly_results = []
            monthly_coverage = []

            for month in range(12):

                pixel_values = values[month, rows, cols]

                valid = (
                    np.isfinite(pixel_values)
                    & (pixel_values != -999)
                )

                if parameter in ("RR", "SA"):
                    valid &= pixel_values >= 0

                numerator = np.bincount(
                    groups[valid],
                    weights=pixel_values[valid] * areas[valid],
                    minlength=n_cells
                )

                denominator = np.bincount(
                    groups[valid],
                    weights=areas[valid],
                    minlength=n_cells
                )

                means = np.divide(
                    numerator,
                    denominator,
                    out=np.full(n_cells, np.nan),
                    where=denominator > 0
                )

                coverage = denominator / cell_areas

                if np.any(coverage > 1.00001):
                    raise ValueError("Rasterabdeckung groesser 100 Prozent")

                monthly_results.append(means / divisor)
                monthly_coverage.append(
                    np.clip(coverage, 0, 1)
                )

            frame[column] = np.concatenate(monthly_results)

            frame[f"{column}_coverage"] = np.concatenate(
                monthly_coverage
            )

            print(f"  {parameter}: verarbeitet", flush=True)

        results.append(frame)

    result = pd.concat(results, ignore_index=True)

    if len(result) != 285000:
        raise ValueError("Unerwartete Datensatzanzahl")

    if result.duplicated(["h3_id", "year", "month"]).any():
        raise ValueError("Doppelte Datensaetze")

    result.to_csv(OUTPUT, index=False)

    print("\nAggregation erfolgreich!")
    print(f"Datensaetze: {len(result):,}")
    print(f"H3-Zellen: {result.h3_id.nunique()}")
    print(f"Zeitraum: {result.year.min()}-{result.year.max()}")

    for column, _, _ in PARAMETERS.values():
        print(
            column,
            "| Gueltig:", result[column].count(),
            "| Fehlend:", result[column].isna().sum(),
            "| Min:", round(result[column].min(), 2),
            "| Max:", round(result[column].max(), 2)
        )

    print(f"\nDatei: {OUTPUT}")


if __name__ == "__main__":
    main()
