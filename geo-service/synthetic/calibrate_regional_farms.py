from pathlib import Path
import pandas as pd
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
OUTPUT = DATA / "synthetic"

rng = np.random.default_rng(42)

farms = pd.read_csv(
    OUTPUT / "TerraMax_Farms_With_Size_Class.csv"
)

sizes = pd.read_csv(
    DATA / "farms/TerraMax_Farm_Size_Parameters.csv"
)

states = pd.read_csv(
    DATA / "farms/TerraMax_Federal_State_Parameters.csv"
)

farms["farm_size_class"] = (
    farms.farm_size_class.str.split().str.join(" ")
)

sizes["category"] = (
    sizes.category.str.split().str.join(" ")
)

size_means = sizes.set_index(
    "category"
).mean_farm_area_ha

state_means = states.set_index(
    "category"
).mean_farm_area_ha

original_counts = farms.farm_size_class.value_counts()

original_h3_counts = farms.h3_id.value_counts()

farms["state_reference_area_ha"] = (
    farms.state.map(state_means)
)

regional_area = (
    farms.recorded_area_per_estimated_farm_ha
)

state_area = farms.state_reference_area_ha

assert state_area.notna().all()
assert regional_area.notna().all()
assert (regional_area > 0).all()
assert (state_area > 0).all()

# Kombination aus regionaler und bundesweiter Struktur
regional_score = (
    0.75 * np.log(regional_area.clip(lower=0.1))
    + 0.25 * np.log(state_area.clip(lower=0.1))
)

# Unterschiedliche Betriebsgroessen innerhalb einer Region
noise = rng.normal(0, 0.9, len(farms))

farms["regional_score"] = regional_score + noise

# Vorhandene NVIDIA-Groessenklassen beibehalten
size_pool = pd.DataFrame({
    "farm_size_class": farms.farm_size_class.copy()
})

size_pool["mean_area"] = (
    size_pool.farm_size_class.map(size_means)
)

assert size_pool.mean_area.notna().all()

size_pool = size_pool.sort_values(
    "mean_area"
).reset_index(drop=True)

ordered_indices = farms.sort_values(
    "regional_score"
).index

farms.loc[
    ordered_indices,
    "farm_size_class"
] = size_pool.farm_size_class.to_numpy()

# Validierung
assert len(farms) == 101322
assert farms.synthetic_farm_id.is_unique

assert farms.farm_size_class.value_counts().sort_index().equals(
    original_counts.sort_index()
)

assert farms.h3_id.value_counts().sort_index().equals(
    original_h3_counts.sort_index()
)

farms["reference_class_area_ha"] = (
    farms.farm_size_class.map(size_means)
)

farms["calibration_method"] = (
    "regional_area_and_state_rank_matching"
)

farms.to_csv(
    OUTPUT / "TerraMax_Farms_Calibrated.csv",
    index=False
)

print("=== REGIONALE KALIBRIERUNG ===")
print("Betriebsprofile:", len(farms))
print("H3-Zellen:", farms.h3_id.nunique())
print("Groessenverteilung erhalten: Ja")
print("Regionale Betriebsanzahl erhalten: Ja")

print("\n=== BETRIEBSGROESSE NACH BUNDESLAND ===")

comparison = farms.groupby("state").agg(
    farms=("synthetic_farm_id", "count"),
    modeled_mean_area=("reference_class_area_ha", "mean"),
    reference_mean_area=("state_reference_area_ha", "mean")
)

print(comparison.round(2).to_string())

print("\nKalibrierung erfolgreich abgeschlossen.")
