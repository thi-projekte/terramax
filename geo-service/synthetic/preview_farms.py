from pathlib import Path
import pandas as pd
import data_designer.config as dd

from data_designer.interface import DataDesigner

ROOT = Path(__file__).resolve().parents[1]

stats = pd.read_csv(
    ROOT / "data/farms/TerraMax_Farm_Size_Parameters.csv"
)

stats = stats[stats.mean_farm_area_ha.notna()].copy()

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

preview = designer.preview(
    builder,
    num_records=10
)

preview.display_sample_record()

print("\n=== NVIDIA GENERIERUNG ERFOLGREICH ===")
