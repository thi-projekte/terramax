from pathlib import Path
import geopandas as gpd

ROOT = Path(__file__).resolve().parents[1]

INPUT = (
    ROOT / "data/municipalities/"
    "VGD_Oesterreich_gst_20241001/VGD.shp"
)

OUTPUT = (
    ROOT / "data/municipalities/"
    "Austria_Municipalities_2024.gpkg"
)

print("Verwaltungsgrenzen laden ...", flush=True)

gdf = gpd.read_file(INPUT)

gdf = gdf[
    ["GKZ", "PG", "BKZ", "PB",
     "BL_KZ", "BL", "geometry"]
].copy()

gdf["GKZ"] = gdf["GKZ"].astype(str).str.strip().str.zfill(5)

if not gdf["GKZ"].str.fullmatch(r"\d{5}").all():
    raise ValueError("Ungueltige Gemeindekennzahlen")

print("Katastralgemeinden:", len(gdf))
print("Politische Gemeinden:", gdf.GKZ.nunique())
print("Ungueltige Geometrien:", (~gdf.is_valid).sum())

print("Geometrien reparieren ...", flush=True)

gdf["geometry"] = gdf.geometry.make_valid()

print("Koordinatensystem transformieren ...", flush=True)

gdf = gdf.to_crs("EPSG:3035")

print("Gemeinden zusammenfassen ...", flush=True)

municipalities = gdf.dissolve(
    by="GKZ",
    aggfunc="first",
    as_index=False
)

municipalities["geometry"] = (
    municipalities.geometry.make_valid()
)

municipalities["area_ha"] = (
    municipalities.geometry.area / 10000
)

if len(municipalities) != 2093:
    raise ValueError("Unerwartete Gemeindeanzahl")

if not municipalities.geometry.is_valid.all():
    raise ValueError("Ungueltige Geometrien")

if municipalities.geometry.is_empty.any():
    raise ValueError("Leere Geometrien")

municipalities.to_file(
    OUTPUT,
    layer="municipalities",
    driver="GPKG"
)

print("\n=== ERGEBNIS ===")
print("Gemeinden:", len(municipalities))
print("Eindeutige GKZ:", municipalities.GKZ.nunique())
print("Koordinatensystem:", municipalities.crs)
print("Ungueltige Geometrien:",
      (~municipalities.is_valid).sum())

print("Gesamtflaeche km2:",
      round(municipalities.area_ha.sum() / 100, 2))

print("\nGemeinden je Bundesland:")
print(municipalities.groupby("BL").size())

print("\nDatei:", OUTPUT)
