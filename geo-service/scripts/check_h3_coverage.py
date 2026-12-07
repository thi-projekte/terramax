from pathlib import Path
import geopandas as gpd
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]

municipalities = gpd.read_file(
    ROOT / "data/municipalities/"
    "Austria_Municipalities_Harmonized.gpkg"
).to_crs("EPSG:3035")

h3 = gpd.read_file(
    ROOT.parent / "frontend/public/"
    "austria_h3_resolution6.geojson"
).to_crs("EPSG:3035")

weights = pd.read_csv(
    ROOT / "data/farms/"
    "TerraMax_Municipality_H3_Weights.csv",
    dtype={"gkz": str}
)

municipalities["GKZ"] = (
    municipalities.GKZ.astype(str).str.zfill(5)
)

missing = municipalities[
    ~municipalities.GKZ.isin(weights.gkz)
].copy()

h3_union = h3.geometry.union_all()

missing["area_total_ha"] = (
    missing.geometry.area / 10000
)

missing["area_covered_ha"] = (
    missing.geometry.intersection(h3_union).area / 10000
)

missing["coverage_percent"] = (
    missing.area_covered_ha
    / missing.area_total_ha * 100
)

print("=== H3-ABDECKUNG FEHLENDER GEMEINDEN ===")

print(missing[[
    "GKZ",
    "PG",
    "area_total_ha",
    "area_covered_ha",
    "coverage_percent"
]].round(2).to_string(index=False))

print("\n=== ZUSAMMENFASSUNG ===")
print("H3-Zellen:", len(h3))
print("Untersuchte Gemeinden:", len(missing))
print("Ohne H3-Abdeckung:",
      (missing.area_covered_ha == 0).sum())
print("Teilweise abgedeckt:",
      ((missing.coverage_percent > 0) &
       (missing.coverage_percent < 99.99)).sum())
print("Vollstaendig abgedeckt:",
      (missing.coverage_percent >= 99.99).sum())
