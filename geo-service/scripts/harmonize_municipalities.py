from pathlib import Path
import geopandas as gpd
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / "data/municipalities"

INPUT = FOLDER / "Austria_Municipalities_2024.gpkg"
OUTPUT = FOLDER / "Austria_Municipalities_Harmonized.gpkg"

gdf = gpd.read_file(INPUT)

gdf["GKZ"] = gdf["GKZ"].astype(str).str.zfill(5)

if len(gdf) != 2093:
    raise ValueError("Unerwartete Gemeindeanzahl")

old_ids = {"62252", "62267"}

if not old_ids.issubset(set(gdf.GKZ)):
    raise ValueError("Alte Gemeindekennzahlen fehlen")

if "62280" in set(gdf.GKZ):
    raise ValueError("Neue GKZ bereits vorhanden")

area_before = gdf.geometry.area.sum()

print("Gemeinden vorher:", len(gdf))

mask = gdf.GKZ.isin(old_ids)

print("\nZusammenzufassende Gemeinden:")
print(gdf.loc[mask, ["GKZ", "PG", "area_ha"]])

gdf.loc[mask, "GKZ"] = "62280"
gdf.loc[mask, "PG"] = "Fürstenfeld"

result = gdf.dissolve(
    by="GKZ",
    aggfunc="first",
    as_index=False
)

result["geometry"] = result.geometry.make_valid()
result["area_ha"] = result.geometry.area / 10000

area_after = result.geometry.area.sum()

if len(result) != 2092:
    raise ValueError("Unerwartete Gemeindeanzahl")

if not result.GKZ.is_unique:
    raise ValueError("Doppelte Gemeindekennzahlen")

if not result.geometry.is_valid.all():
    raise ValueError("Ungueltige Geometrien")

if result.geometry.is_empty.any():
    raise ValueError("Leere Geometrien")

if not np.isclose(area_before, area_after, rtol=1e-8):
    raise ValueError("Flaechensumme hat sich veraendert")

result.to_file(
    OUTPUT,
    layer="municipalities",
    driver="GPKG"
)

print("\n=== ERGEBNIS ===")
print("Gemeinden:", len(result))
print("Eindeutige GKZ:", result.GKZ.nunique())
print("Ungueltige Geometrien:", (~result.is_valid).sum())
print("Flaeche vorher km2:", round(area_before / 1e6, 2))
print("Flaeche nachher km2:", round(area_after / 1e6, 2))

print("\nNeue Gemeinde:")
print(result.loc[
    result.GKZ == "62280",
    ["GKZ", "PG", "area_ha"]
])

print("\nDatei:", OUTPUT)
