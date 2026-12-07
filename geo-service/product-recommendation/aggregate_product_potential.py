from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data/products"

farms = pd.read_csv(
    DATA / "farm_specializations.csv"
)

products = pd.read_csv(
    DATA / "farm_product_affinities.csv"
)

crops = pd.read_csv(
    DATA / "regional_crops.csv"
)

merged = farms.merge(
    products,
    on=["synthetic_farm_id", "h3_id"],
    validate="one_to_one"
)

assert len(merged) == 101322
assert merged.synthetic_farm_id.is_unique
assert merged.tractor_count.sum() == 251664

valid = merged[
    merged.primary_series.notna()
].copy()

# Preserve all farms as regional reference population.

regional_totals = (
    merged.groupby("h3_id")
    .size()
    .rename("total_synthetic_farms")
    .reset_index()
)

crop_totals = (
    merged.groupby(["h3_id", "crop_category"])
    .size()
    .rename("total_crop_farms")
    .reset_index()
)

# Aggregation by H3, crop and product.

crop_products = (
    valid.groupby([
        "h3_id",
        "crop_category",
        "primary_series"
    ])
    .agg(
        synthetic_farm_count=(
            "synthetic_farm_id", "count"
        ),
        modeled_farm_area_ha=(
            "farm_area_ha", "sum"
        ),
        associated_tractor_count=(
            "tractor_count", "sum"
        ),
        mean_affinity_score=(
            "primary_affinity_score", "mean"
        )
    )
    .reset_index()
    .rename(columns={
        "primary_series": "series"
    })
)

crop_products = crop_products.merge(
    crop_totals,
    on=["h3_id", "crop_category"],
    validate="many_to_one"
)

crop_products = crop_products.merge(
    crops.rename(columns={
        "category_code": "crop_category",
        "area_ha": "recorded_crop_area_ha"
    }),
    on=["h3_id", "crop_category"],
    how="left",
    validate="many_to_one"
)

crop_products["crop_farm_share"] = (
    crop_products.synthetic_farm_count
    / crop_products.total_crop_farms
)

assert crop_products.recorded_crop_area_ha.notna().all()

# Aggregation by H3 and product series.

regional_products = (
    valid.groupby(["h3_id", "primary_series"])
    .agg(
        synthetic_farm_count=(
            "synthetic_farm_id", "count"
        ),
        modeled_farm_area_ha=(
            "farm_area_ha", "sum"
        ),
        associated_tractor_count=(
            "tractor_count", "sum"
        ),
        mean_affinity_score=(
            "primary_affinity_score", "mean"
        )
    )
    .reset_index()
    .rename(columns={
        "primary_series": "series"
    })
)

regional_products = regional_products.merge(
    regional_totals,
    on="h3_id",
    validate="many_to_one"
)

regional_products["regional_farm_share"] = (
    regional_products.synthetic_farm_count
    / regional_products.total_synthetic_farms
)

# A separate relative opportunity index per series.
# Reference: 95th percentile of positive farm counts.

regional_products["reference_p95"] = (
    regional_products.groupby("series")
    .synthetic_farm_count
    .transform(lambda x: x.quantile(0.95))
)

regional_products["normalized_farm_count"] = (
    regional_products.synthetic_farm_count
    / (
        regional_products.synthetic_farm_count
        + 0.4 * regional_products.reference_p95
    )
)

regional_products["product_potential_score"] = (
    100 * (
        0.70 * regional_products.normalized_farm_count
        + 0.30 * (
            regional_products.mean_affinity_score / 100
        )
    )
)

for frame in [crop_products, regional_products]:

    frame["data_type"] = "synthetic"
    frame["model_version"] = "product_affinity_v1"

    frame["mean_affinity_score"] = (
        frame.mean_affinity_score.round(2)
    )

    frame["modeled_farm_area_ha"] = (
        frame.modeled_farm_area_ha.round(2)
    )

regional_products["product_potential_score"] = (
    regional_products.product_potential_score.round(1)
)

# Validation.

expected = len(valid)

assert crop_products.synthetic_farm_count.sum() == expected
assert regional_products.synthetic_farm_count.sum() == expected

assert (
    regional_products.associated_tractor_count.sum()
    == valid.tractor_count.sum()
)

assert regional_products.product_potential_score.between(
    0, 100
).all()

assert crop_products.crop_farm_share.between(
    0, 1
).all()

assert regional_products.regional_farm_share.between(
    0, 1
).all()

assert not crop_products.duplicated([
    "h3_id", "crop_category", "series"
]).any()

assert not regional_products.duplicated([
    "h3_id", "series"
]).any()

crop_products.to_csv(
    DATA / "h3_crop_product_affinities.csv",
    index=False
)

regional_products.to_csv(
    DATA / "h3_product_potential.csv",
    index=False
)

print("=== REGIONAL PRODUCT AGGREGATION ===")
print("Synthetic farms:", len(merged))
print("Farms with affinity:", expected)
print("H3 crop product rows:", len(crop_products))
print("H3 product rows:", len(regional_products))
print("H3 cells:", regional_products.h3_id.nunique())
print("Product series:", regional_products.series.nunique())

print("\n=== PRODUCT SUMMARY ===")

summary = regional_products.groupby("series").agg(
    farms=("synthetic_farm_count", "sum"),
    cells=("h3_id", "nunique"),
    mean_potential=("product_potential_score", "mean"),
    max_potential=("product_potential_score", "max")
)

print(
    summary.sort_values(
        "farms", ascending=False
    ).round(2).to_string()
)

print("\n=== TOP 10 REGIONS FOR 5ML ===")

print(
    regional_products[
        regional_products.series == "5ML"
    ].nlargest(
        10, "product_potential_score"
    )[[
        "h3_id",
        "synthetic_farm_count",
        "mean_affinity_score",
        "product_potential_score"
    ]].to_string(index=False)
)

print("\nAll aggregation checks passed.")
