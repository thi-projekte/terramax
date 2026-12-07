from pathlib import Path

import pandas as pd
import geopandas as gpd
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / "data/farms/gedaba"

OUTPUT = ROOT / "data/farms/TerraMax_Municipality_Farm_Data.csv"

MUNICIPALITIES = (
    ROOT / "data/municipalities/"
    "Austria_Municipalities_Harmonized.gpkg"
)

METRICS = {
    5: ("farm_count", 2024),
    10: ("mountain_farm_count", 2024),
    2100: ("cattle_farm_count", 2024),
    27: ("cattle_livestock_units", 2024),
    901: ("agricultural_farm_count", 2020),
    905: ("irrigable_area_ha", 2020)
}

municipalities = gpd.read_file(MUNICIPALITIES)

result = municipalities[
    ["GKZ", "PG", "BKZ", "BL_KZ", "BL", "area_ha"]
].copy()

result = result.rename(columns={
    "GKZ": "gkz",
    "PG": "municipality",
    "BKZ": "district_code",
    "BL_KZ": "state_code",
    "BL": "state",
    "area_ha": "municipality_area_ha"
})

result["gkz"] = result["gkz"].astype(str).str.zfill(5)

if len(result) != 2092 or not result.gkz.is_unique:
    raise ValueError("Ungueltige Gemeindegrundlage")

valid_ids = set(result.gkz)

vienna_ids = {
    f"9{i:02d}01" for i in range(1, 24)
}

processed = set()

for path in sorted(FOLDER.glob("*.csv")):

    df = pd.read_csv(
        path,
        sep=";",
        encoding="cp1252",
        dtype={"Gkz5": str, "Wert": str}
    )

    codes = df.Mc.unique()

    if len(codes) != 1:
        raise ValueError(f"Mehrere Merkmale: {path}")

    code = int(codes[0])

    if code not in METRICS or code in processed:
        raise ValueError(f"Unerwartetes Merkmal: {code}")

    column, year = METRICS[code]

    df = df[df.Jahr == year].copy()

    if df.empty:
        raise ValueError(f"Referenzjahr fehlt: {path}")

    df["Gkz5"] = df.Gkz5.str.strip().str.zfill(5)

    df["value"] = pd.to_numeric(
        df.Wert.str.strip().str.replace(",", ".", regex=False),
        errors="raise"
    )

    if not np.isfinite(df.value).all():
        raise ValueError(f"Ungueltige Werte: {path}")

    if (df.value < 0).any():
        raise ValueError(f"Negative Werte: {path}")

    if df.duplicated(["Gkz5"]).any():
        raise ValueError(f"Doppelte GKZ: {path}")

    total_before = df.value.sum()

    vienna = df.Gkz5.isin(vienna_ids)
    vienna_count = int(vienna.sum())

    if vienna_count > 0 and "90001" in set(df.Gkz5):
        raise ValueError("Wien: Gesamtwert und Bezirkswerte")

    if df.Gkz5.isin(["62252", "62267"]).any():
        raise ValueError("Alte Fuerstenfelder GKZ vorhanden")

    df.loc[vienna, "Gkz5"] = "90001"

    unknown = set(df.Gkz5) - valid_ids

    if unknown:
        raise ValueError(f"Unbekannte GKZ: {unknown}")

    grouped = (
        df.groupby("Gkz5", as_index=False)
        .agg(value=("value", "sum"))
        .rename(columns={
            "Gkz5": "gkz",
            "value": column
        })
    )

    total_after = grouped[column].sum()

    if not np.isclose(total_before, total_after):
        raise ValueError("Werteverlust bei Harmonisierung")

    result = result.merge(
        grouped,
        on="gkz",
        how="left",
        validate="one_to_one"
    )

    result[f"{column}_year"] = year

    result[f"{column}_status"] = np.where(
        result[column].notna(),
        "reported",
        "not_reported"
    )

    if vienna_count > 0:
        result.loc[
            result.gkz == "90001",
            f"{column}_status"
        ] = (
            "aggregated_districts"
            if vienna_count == 23
            else "partial_district_reporting"
        )

    result[f"{column}_vienna_districts"] = pd.NA

    result.loc[
        result.gkz == "90001",
        f"{column}_vienna_districts"
    ] = vienna_count

    processed.add(code)

    print("\n" + "=" * 60)
    print("Merkmal:", code, column)
    print("Referenzjahr:", year)
    print("Summe vorher:", round(total_before, 2))
    print("Summe nachher:", round(total_after, 2))
    print("Gemeinden mit Daten:", result[column].count())
    print("Gemeinden ohne Daten:", result[column].isna().sum())
    print("Wiener Bezirke:", vienna_count)
    print("Werteverlust: 0")

if processed != set(METRICS):
    raise ValueError("Nicht alle Merkmale verarbeitet")

result.to_csv(OUTPUT, index=False)

print("\n=== GESAMTERGEBNIS ===")
print("Gemeinden:", len(result))
print("Spalten:", len(result.columns))
print("Doppelte GKZ:", result.gkz.duplicated().sum())
print("Verarbeitete Merkmale:", len(processed))

print("\nWien und Fuerstenfeld:")
print(result.loc[
    result.gkz.isin(["90001", "62280"]),
    ["gkz", "municipality"] +
    [column for column, year in METRICS.values()]
].to_string(index=False))

print("\nDatei:", OUTPUT)
