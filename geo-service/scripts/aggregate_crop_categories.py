from pathlib import Path
import pandas as pd
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / "data"

crops = pd.read_csv(
    FOLDER / "TerraMax_H3_Crops_Res6.csv"
)

mapping = pd.read_csv(
    FOLDER / "TerraMax_Crop_Classification.csv"
)

merged = crops.merge(
    mapping,
    on="SNAR_BEZEICHNUNG",
    how="left",
    validate="many_to_one"
)

if merged.category_code.isna().any():
    raise ValueError("Nicht klassifizierte Kulturen")

result = merged.groupby(
    ["h3Index", "category_code", "category_name"],
    as_index=False
).agg(
    area_ha=("sum", "sum"),
    parcel_fragments=("count", "sum"),
    crop_count=("SNAR_BEZEICHNUNG", "nunique")
)

result = result.rename(
    columns={"h3Index": "h3_id"}
)

result["total_recorded_area_ha"] = (
    result.groupby("h3_id").area_ha.transform("sum")
)

result["area_share"] = (
    result.area_ha / result.total_recorded_area_ha
)

result["source"] = "INVEKOS 2024"
result["classification"] = "TerraMax"

if not np.isclose(
    crops["sum"].sum(),
    result.area_ha.sum(),
    rtol=0,
    atol=0.01
):
    raise ValueError("Flaechenverlust")

if result.duplicated(
    ["h3_id", "category_code"]
).any():
    raise ValueError("Doppelte Kategorien pro H3")

shares = result.groupby("h3_id").area_share.sum()

if not np.allclose(shares, 1):
    raise ValueError("Flaechenanteile fehlerhaft")

output = FOLDER / "TerraMax_H3_Crop_Categories.csv"

result.to_csv(output, index=False)

print("=== GESAMTERGEBNIS ===")
print("Datensaetze:", len(result))
print("H3-Zellen:", result.h3_id.nunique())
print("Kategorien:", result.category_code.nunique())
print("Gesamtflaeche ha:", round(result.area_ha.sum(), 2))
print("Flaechenanteile korrekt:", np.allclose(shares, 1))

print("\n=== KATEGORIEN ===")

print(result.groupby("category_name").agg(
    area_ha=("area_ha", "sum"),
    h3_cells=("h3_id", "nunique")
).sort_values(
    "area_ha", ascending=False
).round(2).to_string())

print("\nDatei:", output)
