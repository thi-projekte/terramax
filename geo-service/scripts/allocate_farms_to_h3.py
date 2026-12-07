from pathlib import Path
import pandas as pd
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / "data/farms"

farms = pd.read_csv(
    FOLDER / "TerraMax_Municipality_Farm_Data.csv",
    dtype={"gkz": str}
)

weights = pd.read_csv(
    FOLDER / "TerraMax_Municipality_H3_Weights.csv",
    dtype={"gkz": str}
)

METRICS = {
    "farm_count": 2024,
    "mountain_farm_count": 2024,
    "cattle_farm_count": 2024,
    "cattle_livestock_units": 2024,
    "agricultural_farm_count": 2020,
    "irrigable_area_ha": 2020
}

merged = weights.merge(
    farms,
    on="gkz",
    how="left",
    validate="many_to_one"
)

result = merged.groupby("h3_id").agg(
    agricultural_area_ha=("agricultural_area_ha", "sum"),
    municipality_count=("gkz", "nunique")
)

missing = farms[~farms.gkz.isin(weights.gkz)]

for col, year in METRICS.items():

    estimated = f"estimated_{col}"

    merged[estimated] = (
        merged[col] * merged.allocation_weight
    )

    result[estimated] = merged.groupby(
        "h3_id"
    )[estimated].sum(min_count=1)

    result[f"{col}_year"] = year

    known = merged[col].notna()

    complete = (
        known
        & merged[f"{col}_status"].eq("reported")
    )

    total_area = merged.groupby(
        "h3_id"
    ).agricultural_area_ha.sum()

    reported_area = (
        merged.agricultural_area_ha.where(known, 0)
        .groupby(merged.h3_id).sum()
    )

    complete_area = (
        merged.agricultural_area_ha.where(complete, 0)
        .groupby(merged.h3_id).sum()
    )

    result[f"{col}_reporting_coverage"] = (
        reported_area / total_area
    )

    result[f"{col}_direct_reporting_coverage"] = (
        complete_area / total_area
    )

    original = farms[col].sum()
    allocated = result[estimated].sum()
    unallocated = missing[col].sum()

    if not np.isclose(original, allocated + unallocated):
        raise ValueError(f"Werteverlust: {col}")

    print("\n" + "=" * 50)
    print("Merkmal:", col)
    print("Referenzjahr:", year)
    print("Original:", round(original, 2))
    print("H3 zugeordnet:", round(allocated, 2))
    print("Nicht zugeordnet:", round(unallocated, 2))
    print("Bilanz korrekt: Ja")

result = result.reset_index()

result["allocation_method"] = "agricultural_area_weighted"
result["data_source"] = "GeDaBa / INVEKOS / BEV"
result["data_type"] = "estimated"

output = FOLDER / "TerraMax_H3_Farm_Estimates.csv"

result.to_csv(output, index=False)

missing.to_csv(
    FOLDER / "TerraMax_Unallocated_Municipalities.csv",
    index=False
)

print("\n=== GESAMTERGEBNIS ===")
print("H3-Zellen:", len(result))
print("Doppelte H3-IDs:", result.h3_id.duplicated().sum())
print("Spalten:", len(result.columns))
print("Nicht zugeordnete Gemeinden:", len(missing))
print("Datei:", output)
