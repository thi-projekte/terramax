from pathlib import Path
import pandas as pd
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
OUTPUT = DATA / "synthetic"

rng = np.random.default_rng(42)

farms = pd.read_csv(
    OUTPUT / "TerraMax_Farms_Calibrated.csv"
)

stats = pd.read_csv(
    DATA / "farms/TerraMax_Farm_Size_Parameters.csv"
)

stats["category"] = stats["category"].str.split().str.join(" ")
farms["farm_size_class"] = farms["farm_size_class"].str.split().str.join(" ")

stats = stats.set_index("category")

profiles = farms[[
    "synthetic_farm_id",
    "h3_id",
    "state",
    "farm_size_class"
]].copy()

limits = {
    "unter 5 ha": (0.01, 5),
    "5 bis unter 10 ha": (5, 10),
    "10 bis unter 20 ha": (10, 20),
    "20 bis unter 30 ha": (20, 30),
    "30 bis unter 50 ha": (30, 50),
    "50 bis unter 100 ha": (50, 100),
    "100 bis unter 200 ha": (100, 200),
    "200 ha und mehr": (200, None)
}

binary_metrics = {
    "owns_tractor": "tractor_ownership_rate",
    "uses_shared_machines": "shared_machine_farms_rate",
    "uses_external_tractors": "external_tractor_farms_rate",
    "uses_precision_farming": "precision_farms_rate",
    "uses_gps": "gps_farms_rate",
    "uses_robotics": "robotics_farms_rate",
    "uses_variable_rate": "variable_rate_farms_rate"
}

power_columns = [
    "tractors_up_to_40_kw",
    "tractors_41_60_kw",
    "tractors_61_100_kw",
    "tractors_101_plus_kw"
]

profiles["farm_area_ha"] = 0.0
profiles["tractor_count"] = 0

for col in binary_metrics:
    profiles[col] = False

for col in power_columns:
    profiles[col] = 0

print("=== MASCHINENPROFILE GENERIEREN ===")

for category, group in profiles.groupby("farm_size_class"):

    idx = group.index
    n = len(idx)
    ref = stats.loc[category]

    lower, upper = limits[category]

    mean = float(ref.mean_farm_area_ha)

    # Betriebsflaeche innerhalb der Groessenklasse
    if upper is None:
        areas = lower + rng.exponential(
            mean - lower, n
        )
    else:
        p = (mean - lower) / (upper - lower)
        assert 0 < p < 1

        areas = lower + (upper - lower) * rng.beta(
            p * 6,
            (1 - p) * 6,
            n
        )

    profiles.loc[idx, "farm_area_ha"] = areas

    # Maschinenbesitz und Technologien
    for target, source in binary_metrics.items():

        probability = float(ref[source])

        assert 0 <= probability <= 1

        profiles.loc[idx, target] = (
            rng.random(n) < probability
        )

    # Traktoren pro Besitzer
    owners = profiles.loc[idx, "owns_tractor"].to_numpy()

    owner_mean = float(ref.tractors_per_owner)

    assert owner_mean >= 1

    counts = (
        np.floor(owner_mean)
        + (
            rng.random(n)
            < owner_mean - np.floor(owner_mean)
        )
    ).astype(int)

    counts = np.where(owners, counts, 0)

    profiles.loc[idx, "tractor_count"] = counts

    # Leistungsklassen
    probabilities = np.array([
        float(ref[f"{col}_share"])
        for col in power_columns
    ])

    probabilities /= probabilities.sum()

    power_counts = np.array([
        rng.multinomial(int(count), probabilities)
        for count in counts
    ])

    profiles.loc[idx, power_columns] = power_counts

    print(category, ":", n, "Betriebe")

profiles["data_type"] = "synthetic"
profiles["statistical_reference_year"] = 2023
profiles["regional_reference_year"] = 2024

# Validierung
assert len(profiles) == 101322
assert profiles.synthetic_farm_id.is_unique

assert (
    profiles[power_columns].sum(axis=1)
    == profiles.tractor_count
).all()

assert (
    profiles.owns_tractor
    == (profiles.tractor_count > 0)
).all()

assert (profiles.farm_area_ha > 0).all()

for category, (lower, upper) in limits.items():

    areas = profiles.loc[
        profiles.farm_size_class == category,
        "farm_area_ha"
    ]

    assert (areas >= lower).all()

    if upper is not None:
        assert (areas < upper).all()

profiles.to_csv(
    OUTPUT / "TerraMax_Synthetic_Farm_Profiles.csv",
    index=False
)

print("\n=== GESAMTERGEBNIS ===")
print("Betriebsprofile:", len(profiles))
print("H3-Zellen:", profiles.h3_id.nunique())
print("Spalten:", len(profiles.columns))
print("Modellierte Betriebsflaeche ha:",
      round(profiles.farm_area_ha.sum(), 2))
print("Traktoren insgesamt:",
      profiles.tractor_count.sum())
print("Betriebe mit eigenen Traktoren:",
      profiles.owns_tractor.sum())

print("\n=== LEISTUNGSKLASSEN ===")
print(profiles[power_columns].sum().to_string())

print("\n=== TECHNOLOGIEN ===")

for col in binary_metrics:
    print(col, ":", int(profiles[col].sum()),
          "|", round(profiles[col].mean()*100, 2), "%")

# Vergleich mit Statistik Austria
reference = stats.loc[list(limits)]

print("\n=== STATISTISCHER VERGLEICH ===")

comparison = profiles.groupby("farm_size_class").agg(
    generated_mean_area=("farm_area_ha", "mean"),
    generated_ownership=("owns_tractor", "mean"),
    generated_tractors_per_farm=("tractor_count", "mean"),
    generated_precision=("uses_precision_farming", "mean")
)

comparison["reference_mean_area"] = (
    reference.mean_farm_area_ha
)

comparison["reference_ownership"] = (
    reference.tractor_ownership_rate
)

comparison["reference_tractors_per_farm"] = (
    reference.tractors_per_farm
)

comparison["reference_precision"] = (
    reference.precision_farms_rate
)

print(comparison.round(4).to_string())

print("\nAlle Strukturpruefungen bestanden.")
