from pathlib import Path
import pandas as pd
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
OUTPUT = DATA / "synthetic"

OUTPUT.mkdir(exist_ok=True)

master = pd.read_csv(
    DATA / "TerraMax_H3_Master_Dataset.csv"
)

municipalities = pd.read_csv(
    DATA / "farms/TerraMax_Municipality_Farm_Data.csv",
    dtype={"gkz": str}
)

weights = pd.read_csv(
    DATA / "farms/TerraMax_Municipality_H3_Weights.csv",
    dtype={"gkz": str}
)

regional = weights.merge(
    municipalities[["gkz", "state", "farm_count"]],
    on="gkz",
    validate="many_to_one"
)

regional["estimated_farms"] = (
    regional.farm_count * regional.allocation_weight
)

regional = regional.groupby(
    ["h3_id", "state"],
    as_index=False
).estimated_farms.sum(min_count=1)

regional = regional.dropna(
    subset=["estimated_farms"]
)

regional = regional[
    regional.estimated_farms > 0
].copy()

target = round(regional.estimated_farms.sum())

assert target == 101322

regional["farm_count"] = np.floor(
    regional.estimated_farms
).astype(int)

regional["remainder"] = (
    regional.estimated_farms - regional.farm_count
)

remaining = target - regional.farm_count.sum()

indices = regional.sort_values(
    ["remainder", "h3_id", "state"],
    ascending=[False, True, True]
).head(remaining).index

regional.loc[indices, "farm_count"] += 1

seeds = regional.loc[
    regional.index.repeat(regional.farm_count),
    ["h3_id", "state"]
].reset_index(drop=True)

seeds.insert(
    0,
    "synthetic_farm_id",
    [f"SYN-{i:06d}" for i in range(1, len(seeds)+1)]
)

context = [
    "h3_id",
    "elevation_m",
    "slope_deg",
    "mean_annual_temperature_c",
    "mean_annual_precipitation_mm",
    "recorded_area_per_estimated_farm_ha"
]

context += [
    col for col in master.columns
    if col.startswith("crop_")
    and col.endswith("_share")
]

seeds = seeds.merge(
    master[context],
    on="h3_id",
    how="left",
    validate="many_to_one"
)

seeds["data_type"] = "synthetic"
seeds["regional_reference_year"] = 2024

assert len(seeds) == 101322
assert seeds.synthetic_farm_id.is_unique
assert seeds.state.notna().all()

seeds.to_csv(
    OUTPUT / "TerraMax_Farm_Seeds.csv",
    index=False
)

print("=== REGIONALE BETRIEBSGRUNDLAGE ===")
print("Betriebsprofile:", len(seeds))
print("H3-Zellen:", seeds.h3_id.nunique())
print("Spalten:", len(seeds.columns))

print("\n=== BETRIEBE NACH BUNDESLAND ===")
print(seeds.state.value_counts().to_string())

print("\nSeed Dataset erfolgreich erstellt.")
