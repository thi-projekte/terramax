from pathlib import Path

import numpy as np
import pandas as pd
import data_designer.config as dd

from data_designer.interface import DataDesigner

ROOT = Path(__file__).resolve().parents[1]
CONFIG = Path(__file__).resolve().parent
DATA = ROOT / "data/products"

farms = pd.read_csv(DATA / "farm_specializations.csv")

catalog = pd.read_csv(
    CONFIG / "john_deere_catalog.csv"
)

crop_rules = pd.read_csv(
    CONFIG / "crop_product_rules.csv"
)

segments = pd.read_csv(
    CONFIG / "product_segment_rules.csv"
)

assert catalog.series.is_unique
assert segments.series.is_unique
assert len(farms) == 101322
assert farms.synthetic_farm_id.is_unique

assert set(crop_rules.series).issubset(
    set(catalog.series)
)

assert set(catalog.series) == set(segments.series)

rules = crop_rules.merge(
    segments,
    on="series",
    validate="many_to_one"
)

# Statistical sampling using NVIDIA Data Designer.

designer = DataDesigner()
builder = dd.DataDesignerConfigBuilder()

bins = 1000

builder.add_column(
    dd.SamplerColumnConfig(
        name="product_draw",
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
    dataset_name="terramax_product_affinities"
)

generated = results.load_dataset()

assert len(generated) == len(farms)

draws = (
    generated.product_draw.astype(int).to_numpy() + 0.5
) / bins

assert np.all((draws > 0) & (draws < 1))

# Prepare crop-specific candidate rules.

rules_by_crop = {}

for category, group in rules.groupby("crop_category"):

    rules_by_crop[category] = []

    for row in group.itertuples(index=False):

        rules_by_crop[category].append({
            "series": row.series,
            "affinity": float(row.affinity_weight) / 5,
            "min_area": float(row.min_area_ha),
            "max_area": float(row.preferred_max_area_ha),
            "classes": [
                int(x)
                for x in str(row.power_classes).split("|")
            ]
        })

power_columns = [
    "tractors_up_to_40_kw",
    "tractors_41_60_kw",
    "tractors_61_100_kw",
    "tractors_101_plus_kw"
]

records = []

for i, farm in enumerate(farms.itertuples(index=False)):

    candidates = rules_by_crop.get(
        farm.synthetic_specialization, []
    )

    power_counts = np.array([
        getattr(farm, col)
        for col in power_columns
    ], dtype=float)

    scores = []

    for product in candidates:

        area = farm.farm_area_ha

        # Hard lower area threshold in our model.
        if area < product["min_area"]:
            continue

        # Preferred farm size.
        if area <= product["max_area"]:
            size_score = 1.0
        else:
            size_score = product["max_area"] / area

        # Existing power classes are only an indicator
        # of historical modeled machinery requirements.
        if power_counts.sum() > 0:

            matching = sum(
                power_counts[c - 1]
                for c in product["classes"]
            )

            power_score = matching / power_counts.sum()

            score = (
                0.50 * product["affinity"]
                + 0.30 * size_score
                + 0.20 * power_score
            )

        else:

            # Reweight when no machinery is present.
            score = (
                0.50 * product["affinity"]
                + 0.30 * size_score
            ) / 0.80

        scores.append((product["series"], score))

    scores.sort(key=lambda x: (-x[1], x[0]))

    if not scores:

        records.append({
            "synthetic_farm_id": farm.synthetic_farm_id,
            "h3_id": farm.h3_id,
            "crop_category": farm.synthetic_specialization,
            "primary_series": None,
            "alternative_series": None,
            "primary_affinity_score": None,
            "alternative_affinity_score": None,
            "data_type": "synthetic",
            "model_version": "product_affinity_v1"
        })

        continue

    weights = np.array([
        score ** 3 for _, score in scores
    ])

    cumulative = np.cumsum(
        weights / weights.sum()
    )

    cumulative[-1] = 1.0

    selected = min(
        np.searchsorted(
            cumulative,
            draws[i],
            side="right"
        ),
        len(scores) - 1
    )

    primary = scores[selected]

    alternatives = [
        item for item in scores
        if item[0] != primary[0]
    ]

    alternative = (
        alternatives[0]
        if alternatives else (None, None)
    )

    records.append({
        "synthetic_farm_id": farm.synthetic_farm_id,
        "h3_id": farm.h3_id,
        "crop_category": farm.synthetic_specialization,
        "primary_series": primary[0],
        "alternative_series": alternative[0],
        "primary_affinity_score": round(primary[1] * 100, 1),
        "alternative_affinity_score": (
            round(alternative[1] * 100, 1)
            if alternative[1] is not None else None
        ),
        "data_type": "synthetic",
        "model_version": "product_affinity_v1"
    })

output = pd.DataFrame(records)

assert len(output) == len(farms)
assert output.synthetic_farm_id.is_unique

assert set(output.primary_series.dropna()).issubset(
    set(catalog.series)
)

assert output.primary_affinity_score.dropna().between(
    0, 100
).all()

output.to_csv(
    DATA / "farm_product_affinities.csv",
    index=False
)

print("\n=== PRODUCT AFFINITY GENERATION ===")
print("Farm profiles:", len(output))
print("With recommendation:", output.primary_series.notna().sum())
print("Without recommendation:", output.primary_series.isna().sum())

print("\n=== PRODUCT DISTRIBUTION ===")

summary = output.groupby("primary_series").agg(
    synthetic_farms=("synthetic_farm_id", "count"),
    mean_affinity=("primary_affinity_score", "mean")
)

print(
    summary.sort_values(
        "synthetic_farms",
        ascending=False
    ).round(2).to_string()
)

print("\n=== ORCHARD RECOMMENDATIONS ===")

print(
    output.loc[
        output.crop_category == "orchard",
        "primary_series"
    ].value_counts().to_string()
)

print("\n=== VINEYARD RECOMMENDATIONS ===")

print(
    output.loc[
        output.crop_category == "vineyard",
        "primary_series"
    ].value_counts().to_string()
)

print("\nProduct affinity generation completed.")
