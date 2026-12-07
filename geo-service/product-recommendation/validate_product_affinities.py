from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
CONFIG = Path(__file__).resolve().parent
DATA = ROOT / "data/products"

farms = pd.read_csv(
    DATA / "farm_specializations.csv"
)

products = pd.read_csv(
    DATA / "farm_product_affinities.csv"
)

catalog = pd.read_csv(
    CONFIG / "john_deere_catalog.csv"
)

rules = pd.read_csv(
    CONFIG / "crop_product_rules.csv"
)

segments = pd.read_csv(
    CONFIG / "product_segment_rules.csv"
)

assert len(farms) == len(products) == 101322
assert farms.synthetic_farm_id.is_unique
assert products.synthetic_farm_id.is_unique
assert farms.tractor_count.sum() == 251664

merged = farms.merge(
    products,
    on=["synthetic_farm_id", "h3_id"],
    validate="one_to_one"
)

assert len(merged) == 101322

assert (
    merged.synthetic_specialization
    == merged.crop_category
).all()

valid = merged[
    merged.primary_series.notna()
].copy()

assert set(valid.primary_series).issubset(
    set(catalog.series)
)

allowed = set(zip(
    rules.crop_category,
    rules.series
))

invalid_crop = valid[
    ~valid.apply(
        lambda r: (
            r.crop_category,
            r.primary_series
        ) in allowed,
        axis=1
    )
]

valid = valid.merge(
    segments,
    left_on="primary_series",
    right_on="series",
    validate="many_to_one"
)

invalid_size = valid[
    valid.farm_area_ha < valid.min_area_ha
]

assert len(invalid_crop) == 0
assert len(invalid_size) == 0

assert valid.primary_affinity_score.between(
    0, 100
).all()

print("=== VALIDIERUNG ===")
print("Betriebe:", len(merged))
print("Traktoren:", merged.tractor_count.sum())
print("Mit Empfehlung:", len(valid))
print("Ohne Empfehlung:", len(merged) - len(valid))
print("Ungueltige Kulturzuordnungen:", len(invalid_crop))
print("Ungueltige Betriebsgroessen:", len(invalid_size))

print("\n=== PRODUKTVERTEILUNG ===")

summary = valid.groupby("primary_series").agg(
    farms=("synthetic_farm_id", "count"),
    mean_area_ha=("farm_area_ha", "mean"),
    min_area_ha=("farm_area_ha", "min"),
    max_area_ha=("farm_area_ha", "max"),
    mean_affinity=("primary_affinity_score", "mean")
)

print(
    summary.sort_values(
        "farms",
        ascending=False
    ).round(2).to_string()
)

print("\n=== KULTUR UND PRODUKT ===")

print(pd.crosstab(
    valid.crop_category,
    valid.primary_series
).to_string())

print("\n=== OHNE PRODUKTEMPFEHLUNG ===")

print(
    merged.loc[
        merged.primary_series.isna(),
        "crop_category"
    ].value_counts().to_string()
)

print("\nAll validation checks passed.")
