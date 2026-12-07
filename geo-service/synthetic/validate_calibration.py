from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data/synthetic"

before = pd.read_csv(
    OUTPUT / "TerraMax_H3_Machine_Estimates_Baseline.csv"
)

after = pd.read_csv(
    OUTPUT / "TerraMax_H3_Machine_Estimates.csv"
)

def summarize(df):

    ratio = df.modeled_to_recorded_area_ratio

    return {
        "Betriebe": df.synthetic_farm_count.sum(),
        "Traktoren": df.synthetic_tractor_count.sum(),
        "Betriebsflaeche ha": df.synthetic_farm_area_ha.sum(),
        "H3-Zellen": len(df),
        "Zellen ueber INVEKOS": (ratio > 1).sum(),
        "Zellen ueber 150 Prozent": (ratio > 1.5).sum(),
        "Zellen ueber 200 Prozent": (ratio > 2).sum(),
        "Maximales Flaechenverhaeltnis": ratio.max(),
        "Median Flaechenverhaeltnis": ratio.median(),
        "Standardabweichung": ratio.std(),
        "Median absolute Abweichung von 1": (ratio - 1).abs().median()
    }

comparison = pd.DataFrame({
    "Vorher": summarize(before),
    "Nachher": summarize(after)
})

assert before.synthetic_farm_count.sum() == 101322
assert after.synthetic_farm_count.sum() == 101322

print("=== VORHER-NACHHER-VERGLEICH ===")
print(comparison.round(4).to_string())
