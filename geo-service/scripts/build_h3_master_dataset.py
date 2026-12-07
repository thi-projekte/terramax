from pathlib import Path
import pandas as pd
import geopandas as gpd
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
FARMS = DATA / "farms"

# 1. Bestehendes H3-Raster
grid = gpd.read_file(
    ROOT.parent / "frontend/public/"
    "austria_h3_resolution6.geojson"
)

master = grid[["h3Index"]].rename(
    columns={"h3Index": "h3_id"}
)

if len(master) != 2375 or not master.h3_id.is_unique:
    raise ValueError("Ungueltiges H3-Raster")

# 2. Kulturkategorien
crops = pd.read_csv(
    DATA / "TerraMax_H3_Crop_Categories.csv"
)

crop_areas = crops.pivot(
    index="h3_id",
    columns="category_code",
    values="area_ha"
).fillna(0)

crop_shares = crops.pivot(
    index="h3_id",
    columns="category_code",
    values="area_share"
).fillna(0)

crop_areas.columns = [
    f"crop_{c}_ha" for c in crop_areas.columns
]

crop_shares.columns = [
    f"crop_{c}_share" for c in crop_shares.columns
]

crop_data = crop_areas.join(crop_shares)

crop_data["total_recorded_area_ha"] = (
    crops.groupby("h3_id").area_ha.sum()
)

master = master.merge(
    crop_data.reset_index(),
    on="h3_id",
    how="left",
    validate="one_to_one"
)

# 3. Gelaendedaten
terrain = pd.read_csv(
    DATA / "TerraMax_H3_Terrain_v2.csv"
)

terrain = terrain.rename(columns={
    "h3Index": "h3_id",
    "elev_mean": "elevation_m",
    "slope_mean": "slope_deg",
    "elev_count": "elevation_pixel_count",
    "slope_count": "slope_pixel_count"
}).drop(columns=["fid"])

master = master.merge(
    terrain,
    on="h3_id",
    how="left",
    validate="one_to_one"
)

# 4. Langfristige Klimadaten
climate = pd.read_csv(
    DATA / "TerraMax_H3_Climate_Longterm.csv"
)

master = master.merge(
    climate,
    on="h3_id",
    how="left",
    validate="one_to_one"
)

# 5. Geschaetzte Betriebsdaten
farms = pd.read_csv(
    FARMS / "TerraMax_H3_Farm_Estimates.csv"
)

master = master.merge(
    farms,
    on="h3_id",
    how="left",
    validate="one_to_one"
)

# 6. Bundeslandzuordnung anhand der Agrarflaechen
weights = pd.read_csv(
    FARMS / "TerraMax_Municipality_H3_Weights.csv",
    dtype={"gkz": str}
)

municipalities = pd.read_csv(
    FARMS / "TerraMax_Municipality_Farm_Data.csv",
    dtype={"gkz": str}
)

regional = weights.merge(
    municipalities[["gkz", "state"]],
    on="gkz",
    how="left",
    validate="many_to_one"
)

if regional.state.isna().any():
    raise ValueError("Bundesland fehlt")

regional = regional.groupby(
    ["h3_id", "state"],
    as_index=False
).agricultural_area_ha.sum()

regional["state_share"] = (
    regional.agricultural_area_ha
    / regional.groupby("h3_id")
    .agricultural_area_ha.transform("sum")
)

dominant = regional.sort_values(
    ["h3_id", "state_share", "state"],
    ascending=[True, False, True]
).drop_duplicates("h3_id")

dominant = dominant[
    ["h3_id", "state", "state_share"]
].rename(columns={
    "state": "dominant_agricultural_state",
    "state_share": "dominant_state_share"
})

master = master.merge(
    dominant,
    on="h3_id",
    how="left",
    validate="one_to_one"
)

regional.to_csv(
    DATA / "TerraMax_H3_State_Shares.csv",
    index=False
)

# 7. Datenqualitaet
master["has_crop_data"] = (
    master.total_recorded_area_ha.notna()
)

master["has_terrain_data"] = (
    master.elevation_m.notna()
    & master.slope_deg.notna()
)

master["has_complete_climate_data"] = (
    master.valid_years == 10
)

master["has_farm_data"] = (
    master.estimated_farm_count.notna()
)

# Geschaetzte Betriebsflaeche je Hauptbetrieb
master["recorded_area_per_estimated_farm_ha"] = (
    master.total_recorded_area_ha
    / master.estimated_farm_count.where(
        master.estimated_farm_count > 0
    )
)

# Auffaellige bewaesserbare Flaeche markieren
known_irrigation = (
    master.estimated_irrigable_area_ha.notna()
    & master.total_recorded_area_ha.notna()
)

master["irrigable_area_exceeds_recorded_area"] = (
    master.estimated_irrigable_area_ha
    > master.total_recorded_area_ha
).astype("boolean").where(known_irrigation)

# 8. Validierung
assert len(master) == 2375
assert master.h3_id.is_unique

assert np.isclose(
    master.total_recorded_area_ha.sum(),
    crops.area_ha.sum(),
    rtol=0,
    atol=0.01
)

assert np.isclose(
    master.estimated_farm_count.sum(),
    farms.estimated_farm_count.sum(),
    rtol=0,
    atol=0.0001
)

assert np.allclose(
    regional.groupby("h3_id").state_share.sum(),
    1
)

output = DATA / "TerraMax_H3_Master_Dataset.csv"

master.to_csv(output, index=False)

print("=== MASTER DATASET ===")
print("H3-Zellen:", len(master))
print("Spalten:", len(master.columns))
print("Doppelte H3-IDs:", master.h3_id.duplicated().sum())

print("\n=== DATENVERFUEGBARKEIT ===")

for col in [
    "has_crop_data",
    "has_terrain_data",
    "has_complete_climate_data",
    "has_farm_data"
]:
    print(col, ":", int(master[col].sum()))

print("\n=== VALIDIERUNG ===")
print("Agrarflaeche ha:",
      round(master.total_recorded_area_ha.sum(), 2))
print("Geschaetzte Hauptbetriebe:",
      round(master.estimated_farm_count.sum(), 2))
print("Auffaellige Bewaesserungswerte:",
      master.irrigable_area_exceeds_recorded_area.sum())

print("\n=== BUNDESLAENDER ===")
print(master.dominant_agricultural_state.value_counts(
    dropna=False
))

print("\nDatei:", output)
