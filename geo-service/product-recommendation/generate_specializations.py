from pathlib import Path

import numpy as np
import pandas as pd
import data_designer.config as dd

from data_designer.interface import DataDesigner

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data/products"

farms = pd.read_csv(DATA / "farm_profiles.csv")
crops = pd.read_csv(DATA / "regional_crops.csv")

assert len(farms) == 101322
assert farms.synthetic_farm_id.is_unique
assert not crops.duplicated(
    ["h3_id", "category_code"]
).any()

assert crops.area_ha.notna().all()
assert np.isfinite(crops.area_ha).all()
assert (crops.area_ha > 0).all()

# NVIDIA generates random quantile classes.
# Python maps them to regional crop distributions.

designer = DataDesigner()
builder = dd.DataDesignerConfigBuilder()

bins = 1000

builder.add_column(
    dd.SamplerColumnConfig(
        name="regional_draw",
        sampler_type=dd.SamplerType.CATEGORY,
        params=dd.CategorySamplerParams(
            values=[str(i) for i in range(bins)],
            weights=[1.0 / bins] * bins
        )
    )
)

designer.validate(builder)

results = designer.create(
    builder,
    num_records=len(farms),
    dataset_name="terramax_farm_specializations"
)

generated = results.load_dataset()

assert len(generated) == len(farms)

farms["regional_draw"] = (
    generated.regional_draw.astype(int).to_numpy()
)

assert farms.regional_draw.between(0, bins - 1).all()

# Convert sampled classes to quantiles.

farms["draw"] = (
    farms.regional_draw + 0.5
) / bins

distributions = {}

for h3_id, group in crops.groupby("h3_id"):

    group = group.sort_values("category_code")

    shares = (
        group.area_ha / group.area_ha.sum()
    ).to_numpy()

    cumulative = np.cumsum(shares)
    cumulative[-1] = 1.0

    distributions[h3_id] = (
        group.category_code.to_numpy(),
        cumulative
    )

farms["synthetic_specialization"] = "unknown"

for h3_id, indexes in farms.groupby("h3_id").groups.items():

    if h3_id not in distributions:
        continue

    categories, cumulative = distributions[h3_id]

    draws = farms.loc[indexes, "draw"].to_numpy()

    positions = np.searchsorted(
        cumulative,
        draws,
        side="right"
    )

    positions = np.minimum(
        positions,
        len(categories) - 1
    )

    farms.loc[
        indexes,
        "synthetic_specialization"
    ] = categories[positions]

farms["specialization_data_type"] = "synthetic"
farms["specialization_method"] = "regional_crop_share_v1"

output = farms.drop(
    columns=["regional_draw", "draw"]
)

assert len(output) == 101322
assert output.synthetic_farm_id.is_unique

output.to_csv(
    DATA / "farm_specializations.csv",
    index=False
)

print("\n=== NVIDIA SPECIALIZATION GENERATION ===")
print("Farm profiles:", len(output))
print("H3 cells:", output.h3_id.nunique())

print("\n=== SYNTHETIC SPECIALIZATIONS ===")

summary = output.groupby(
    "synthetic_specialization"
).agg(
    farms=("synthetic_farm_id", "count"),
    modeled_area_ha=("farm_area_ha", "sum"),
    tractors=("tractor_count", "sum")
)

summary["farm_share_pct"] = (
    summary.farms / len(output) * 100
)

print(
    summary.sort_values(
        "farms",
        ascending=False
    ).round(2).to_string()
)

print("\nUnknown specializations:",
      (output.synthetic_specialization == "unknown").sum())

print("Total tractors:", output.tractor_count.sum())

print("\nSpecialization generation completed.")
