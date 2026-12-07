from pathlib import Path
import pandas as pd
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / "data/farms"

refs = pd.read_csv(
    FOLDER / "TerraMax_Statistical_References.csv"
)

def extract(sheet, section, column, name):

    data = refs[
        (refs.sheet == sheet)
        & refs.section.str.strip().str.startswith(section)
        & (refs.source_column == column)
    ][["category", "value"]].copy()

    if data.empty:
        raise ValueError(f"Keine Daten: {sheet}, {section}, {column}")

    if data.category.duplicated().any():
        raise ValueError(f"Doppelte Kategorien: {name}")

    return data.rename(columns={"value": name})


def build_parameters(section):

    result = extract(
        "UebersichtLandwBetriebe",
        section, 2, "farm_count_2023"
    )

    sources = [
        ("UebersichtLandwBetriebe", 4, "agricultural_area_ha"),
        ("Traktoren", 1, "tractor_owner_farms"),
        ("Traktoren", 2, "tractor_count"),
        ("Traktoren", 3, "tractors_up_to_40_kw"),
        ("Traktoren", 4, "tractors_41_60_kw"),
        ("Traktoren", 5, "tractors_61_100_kw"),
        ("Traktoren", 6, "tractors_101_plus_kw"),
        ("MaschinenFremd2023", 1, "shared_machine_farms"),
        ("MaschinenFremd2023", 2, "external_tractor_farms"),
        ("AnwendgPräzisionslandwVerfahren", 1, "precision_farms"),
        ("AnwendgPräzisionslandwVerfahren", 2, "gps_farms"),
        ("AnwendgPräzisionslandwVerfahren", 3, "robotics_farms"),
        ("AnwendgPräzisionslandwVerfahren", 6, "variable_rate_farms")
    ]

    for sheet, column, name in sources:

        data = extract(sheet, section, column, name)

        result = result.merge(
            data,
            on="category",
            how="left",
            validate="one_to_one"
        )

    result["farm_share"] = (
        result.farm_count_2023
        / result.farm_count_2023.sum()
    )

    result["mean_farm_area_ha"] = (
        result.agricultural_area_ha
        / result.farm_count_2023
    )

    result["tractor_ownership_rate"] = (
        result.tractor_owner_farms
        / result.farm_count_2023
    )

    result["tractors_per_farm"] = (
        result.tractor_count
        / result.farm_count_2023
    )

    result["tractors_per_owner"] = (
        result.tractor_count
        / result.tractor_owner_farms
    )

    for col in [
        "tractors_up_to_40_kw",
        "tractors_41_60_kw",
        "tractors_61_100_kw",
        "tractors_101_plus_kw"
    ]:

        result[f"{col}_share"] = (
            result[col] / result.tractor_count
        )

    for col in [
        "shared_machine_farms",
        "external_tractor_farms",
        "precision_farms",
        "gps_farms",
        "robotics_farms",
        "variable_rate_farms"
    ]:

        result[f"{col}_rate"] = (
            result[col] / result.farm_count_2023
        )

    result["reference_year"] = 2023
    result["source"] = "Statistik Austria"

    return result


sizes = build_parameters(
    "Größenklasse der landwirtschaftlich"
)

states = build_parameters("Bundesland")

for name, data in [
    ("Farm_Size", sizes),
    ("Federal_State", states)
]:

    path = FOLDER / f"TerraMax_{name}_Parameters.csv"

    data.to_csv(path, index=False)

    print("\n" + "=" * 70)
    print("MODELLPARAMETER:", name)
    print("Kategorien:", len(data))
    print("Spalten:", len(data.columns))
    print("Betriebsanteile:", data.farm_share.sum())

    print(data[[
        "category",
        "farm_count_2023",
        "mean_farm_area_ha",
        "tractor_ownership_rate",
        "tractors_per_owner",
        "precision_farms_rate"
    ]].round(4).to_string(index=False))

    print("\n=== VALIDIERUNG ===")

    for col in data.columns:

        if col.endswith("_rate") or col.endswith("_share"):

            invalid = (
                (data[col] < 0)
                | (data[col] > 1)
            )

            if invalid.any():
                print("WARNUNG:", col)
                print(data.loc[invalid, ["category", col]])

    power_cols = [
        "tractors_up_to_40_kw_share",
        "tractors_41_60_kw_share",
        "tractors_61_100_kw_share",
        "tractors_101_plus_kw_share"
    ]

    power_sum = data[power_cols].sum(
        axis=1, min_count=4
    ).dropna()

    print(
        "Leistungsklassen ergeben 100 Prozent:",
        np.allclose(power_sum, 1, atol=0.0001)
    )

    print("Datei:", path)
