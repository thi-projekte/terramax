from pathlib import Path
import pandas as pd
import geopandas as gpd

ROOT = Path(__file__).resolve().parents[1]

GEDABA = ROOT / "data/farms/gedaba"

MUNICIPALITIES = (
    ROOT / "data/municipalities/"
    "Austria_Municipalities_2024.gpkg"
)

municipalities = gpd.read_file(MUNICIPALITIES)

bev_ids = set(
    municipalities["GKZ"]
    .astype(str)
    .str.strip()
    .str.zfill(5)
)

print("BEV-Gemeinden:", len(bev_ids))

for path in sorted(GEDABA.glob("*.csv")):

    print("\n" + "=" * 70)
    print("DATEI:", path.name)

    df = pd.read_csv(
        path,
        sep=";",
        encoding="cp1252",
        dtype={"Gkz5": str}
    )

    df["Gkz5"] = (
        df["Gkz5"]
        .str.strip()
        .str.zfill(5)
    )

    print("Merkmale:")
    print(
        df[["Mc", "Merkmal", "Einheit"]]
        .drop_duplicates()
        .to_string(index=False)
    )

    print("Datensaetze:", len(df))
    print("Verfuegbare Jahre:",
          sorted(df["Jahr"].unique()))

    year = 2024 if 2024 in df["Jahr"].values \
        else df["Jahr"].max()

    selected = df[df["Jahr"] == year].copy()

    ids = set(selected["Gkz5"].dropna())

    matched = ids & bev_ids
    unmatched = ids - bev_ids
    missing = bev_ids - ids

    print("\nReferenzjahr:", year)
    print("Gemeinden in Statistik:", len(ids))
    print("Passende GKZ:", len(matched))
    print("Nicht zuordenbare GKZ:", len(unmatched))
    print("BEV-Gemeinden ohne Eintrag:", len(missing))

    print("Duplikate:", selected.duplicated(
        ["Gkz5", "Mc", "Jahr"]
    ).sum())

    if unmatched:
        print("\nNicht zuordenbare Gemeinden:")

        print(
            selected[
                selected["Gkz5"].isin(unmatched)
            ][["Gkz5", "Gemeindename", "Wert"]]
            .to_string(index=False)
        )
