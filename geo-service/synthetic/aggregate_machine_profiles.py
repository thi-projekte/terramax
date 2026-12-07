from pathlib import Path
import pandas as pd
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
OUTPUT = DATA / "synthetic"

profiles = pd.read_csv(
    OUTPUT / "TerraMax_Synthetic_Farm_Profiles.csv"
)

master = pd.read_csv(
    DATA / "TerraMax_H3_Master_Dataset.csv"
)

result = profiles.groupby(
    "h3_id",
    as_index=False
).agg(
    synthetic_farm_count=("synthetic_farm_id", "count"),
    synthetic_farm_area_ha=("farm_area_ha", "sum"),
    synthetic_tractor_count=("tractor_count", "sum"),
    synthetic_tractor_owner_farms=("owns_tractor", "sum"),
    tractors_up_to_40_kw=("tractors_up_to_40_kw", "sum"),
    tractors_41_60_kw=("tractors_41_60_kw", "sum"),
    tractors_61_100_kw=("tractors_61_100_kw", "sum"),
    tractors_101_plus_kw=("tractors_101_plus_kw", "sum"),
    shared_machine_farms=("uses_shared_machines", "sum"),
    external_tractor_farms=("uses_external_tractors", "sum"),
    precision_farms=("uses_precision_farming", "sum"),
    gps_farms=("uses_gps", "sum"),
    robotics_farms=("uses_robotics", "sum"),
    variable_rate_farms=("uses_variable_rate", "sum")
)

result["tractors_per_farm"] = (
    result.synthetic_tractor_count
    / result.synthetic_farm_count
)

result["precision_farming_rate"] = (
    result.precision_farms
    / result.synthetic_farm_count
)

result["data_type"] = "synthetic"

result = result.merge(
    master[[
        "h3_id",
        "total_recorded_area_ha",
        "estimated_farm_count"
    ]],
    on="h3_id",
    validate="one_to_one"
)

result["modeled_to_recorded_area_ratio"] = (
    result.synthetic_farm_area_ha
    / result.total_recorded_area_ha.replace(0, np.nan)
)

assert result.h3_id.is_unique

assert (
    result.synthetic_farm_count.sum()
    == len(profiles)
)

assert (
    result.synthetic_tractor_count.sum()
    == profiles.tractor_count.sum()
)

result.to_csv(
    OUTPUT / "TerraMax_H3_Machine_Estimates.csv",
    index=False
)

print("\n=== REGIONALE MASCHINENBESTAENDE ===")
print("H3-Zellen:", len(result))
print("Synthetische Betriebe:",
      result.synthetic_farm_count.sum())
print("Synthetische Traktoren:",
      result.synthetic_tractor_count.sum())
print("Betriebe mit GPS:",
      result.gps_farms.sum())

print("\n=== REGIONALE FLAECHENPLAUSIBILITAET ===")

print(result.modeled_to_recorded_area_ratio.describe())

print("Zellen mit modellierter Flaeche ueber INVEKOS:",
      (result.modeled_to_recorded_area_ratio > 1).sum())

print("\n=== TOP 10 H3-ZELLEN NACH TRAKTOREN ===")

print(result.nlargest(
    10, "synthetic_tractor_count"
)[[
    "h3_id",
    "synthetic_farm_count",
    "synthetic_tractor_count",
    "precision_farming_rate"
]].to_string(index=False))

print("\nAggregation erfolgreich.")
