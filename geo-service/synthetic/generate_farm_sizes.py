from pathlib import Path
import pandas as pd
import data_designer.config as dd

from data_designer.interface import DataDesigner

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"

seeds = pd.read_csv(
    DATA / "synthetic/TerraMax_Farm_Seeds.csv"
)

stats = pd.read_csv(
    DATA / "farms/TerraMax_Farm_Size_Parameters.csv"
)

stats = stats[
    stats.mean_farm_area_ha.notna()
].copy()

designer = DataDesigner()
builder = dd.DataDesignerConfigBuilder()

builder.add_column(
    dd.SamplerColumnConfig(
        name="farm_size_class",
        sampler_type=dd.SamplerType.CATEGORY,
        params=dd.CategorySamplerParams(
            values=stats.category.tolist(),
            weights=(
                stats.farm_share / stats.farm_share.sum()
            ).tolist()
        )
    )
)

designer.validate(builder)

results = designer.create(
    builder,
    num_records=len(seeds),
    dataset_name="terramax_farm_sizes"
)

generated = results.load_dataset()

assert len(generated) == len(seeds)

seeds["farm_size_class"] = (
    generated.farm_size_class.to_numpy()
)

seeds.to_csv(
    DATA / "synthetic/TerraMax_Farms_With_Size_Class.csv",
    index=False
)

print("\n=== NVIDIA GENERIERUNG ===")
print("Generierte Betriebsprofile:", len(seeds))

print("\n=== BETRIEBSGROESSEN ===")

comparison = pd.DataFrame({
    "generated_share": seeds.farm_size_class
        .value_counts(normalize=True),
    "reference_share": stats.set_index("category")
        .farm_share / stats.farm_share.sum()
})

comparison["difference_pp"] = (
    comparison.generated_share
    - comparison.reference_share
) * 100

print(comparison.round(4).to_string())

print("\nGenerierung erfolgreich abgeschlossen.")
