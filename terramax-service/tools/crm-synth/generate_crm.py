"""Synthetische CRM-Daten (#128) mit NVIDIA NeMo Data Designer erzeugen.

Liest die Mock-Kunden aus src/main/resources/data/mock_customers.geojson und erzeugt je Kunde
Funnel-Stufe, Kaufinteresse und eine Kontakthistorie der letzten zwölf Monate. Ergebnis:
src/main/resources/data/synthetic_crm.json, das der CrmSeedImporter beim Start einliest.

Ohne API-Schlüssel laufen nur die Sampler von Data Designer (Verteilungen, abhängige Kategorien
je Stufe und Betriebsart). Mit --llm schreibt zusätzlich ein Nemotron-Modell über
build.nvidia.com die Gesprächsnotizen; dafür muss NVIDIA_API_KEY gesetzt sein (nie ins Repo).

    pip install -r requirements.txt
    python generate_crm.py            # nur Sampler
    python generate_crm.py --llm      # Notizen per LLM, braucht NVIDIA_API_KEY
"""

import argparse
import json
import random
from datetime import date
from pathlib import Path

import pandas as pd
import data_designer.config as dd
from data_designer.interface import DataDesigner

SERVICE_DIR = Path(__file__).resolve().parents[2]
CUSTOMERS = SERVICE_DIR / "src/main/resources/data/mock_customers.geojson"
OUTPUT = SERVICE_DIR / "src/main/resources/data/synthetic_crm.json"

HISTORY_DAYS = 365
MAX_CONTACTS = 6

# Gleiche Regeln wie SyntheticCrmGenerator in Java, damit beide Quellen zusammenpassen
STAGES = ["ERSTKONTAKT", "BEDARF", "ANGEBOT", "VERHANDLUNG", "GEWONNEN", "VERLOREN"]
STAGE_WEIGHTS = [20, 25, 20, 10, 15, 10]
INTEREST_BY_STAGE = {
    "ERSTKONTAKT": [0, 5, 5],
    "BEDARF": [3, 5, 2],
    "ANGEBOT": [6, 4, 0],
    "VERHANDLUNG": [6, 4, 0],
    "GEWONNEN": [0, 5, 5],
    "VERLOREN": [0, 0, 1],
}
INTERESTS = ["HOCH", "MITTEL", "NIEDRIG"]

CHANNELS = ["Telefonat", "Hofbesuch", "E-Mail", "Gespräch auf dem Feldtag", "Rückruf"]
TOPICS = {
    "Ackerbau": [
        "Ernteplanung und Mähdrescher-Auslastung",
        "Ersatzteile vor der Erntesaison",
        "Lenksystem und Teilbreitenschaltung",
        "Bodenbearbeitung im Herbst",
        "Wartung der Sämaschine",
        "Finanzierung für einen neuen Traktor",
        "Ertragskarten aus dem Operations Center",
    ],
    "Grünland": [
        "Futterernte und Schnittzeitpunkte",
        "Wartung des Mähwerks",
        "Ballenpresse für die nächste Saison",
        "Hofladertechnik und Teleskoplader",
        "Finanzierung für einen neuen Traktor",
        "Ersatzteile für den Frontlader",
    ],
}
OFFERS = {
    "Ackerbau": [
        "Angebot Mähdrescher S7 700",
        "Angebot Traktor 8R 410",
        "Angebot Sämaschine 1775NT",
        "Angebot Spritze R740i mit See & Spray",
        "Angebot Lenksystem StarFire 7500",
    ],
    "Grünland": [
        "Angebot Traktor 6M 155",
        "Angebot Mähwerk F441R",
        "Angebot Ballenpresse V451R",
        "Angebot Teleskoplader 3200",
        "Angebot Servicevertrag Grünlandtechnik",
    ],
}
DEMOS = {
    "Ackerbau": [
        "Vorführung Mähdrescher S7 auf dem eigenen Feld",
        "Demo Precision Ag mit Ertragskarten",
        "Probefahrt Traktor 8R",
        "Vorführung Spritze mit See & Spray",
    ],
    "Grünland": [
        "Vorführung Mähwerk auf der Wiese",
        "Probefahrt Traktor 6M",
        "Demo Teleskoplader am Hof",
    ],
}


def load_customers() -> pd.DataFrame:
    features = json.loads(CUSTOMERS.read_text(encoding="utf-8"))["features"]
    rows = [
        {
            "customer_id": f["properties"]["customer_id"],
            "name": f["properties"]["name"],
            "region": f["properties"]["region"],
            "segment": f["properties"]["segment"],
        }
        for f in features
    ]
    return pd.DataFrame(rows)


def interest_params(stage: str) -> dd.CategorySamplerParams:
    weights = INTEREST_BY_STAGE[stage]
    return dd.CategorySamplerParams(
        values=[i for i, w in zip(INTERESTS, weights) if w], weights=[w for w in weights if w]
    )


def add_by_segment(builder: dd.DataDesignerConfigBuilder, name: str, values: dict[str, list[str]]) -> None:
    """Wert passend zur Betriebsart des Kunden (Ackerbau, Grünland).

    Sampler können nicht von Spalten der Seed-Kunden abhängen, deshalb je Betriebsart eine Hilfsspalte und
    eine Jinja-Spalte, die anhand von {{ segment }} auswählt.
    """
    branches = []
    for n, (segment, segment_values) in enumerate(values.items()):
        helper = f"{name}_{n}"
        builder.add_column(
            dd.SamplerColumnConfig(
                name=helper,
                sampler_type=dd.SamplerType.CATEGORY,
                params=dd.CategorySamplerParams(values=segment_values),
                drop=True,
            )
        )
        branches.append((segment, helper))
    expr = "".join(
        f"{'{% if' if n == 0 else '{% elif'} segment == '{segment}' %}}{{{{ {helper} }}}}"
        for n, (segment, helper) in enumerate(branches)
    ) + "{% endif %}"
    builder.add_column(dd.ExpressionColumnConfig(name=name, expr=expr))


def build_config(customers: pd.DataFrame, use_llm: bool) -> dd.DataDesignerConfigBuilder:
    builder = dd.DataDesignerConfigBuilder()
    builder.with_seed_dataset(dd.DataFrameSeedSource(df=customers))

    builder.add_column(
        dd.SamplerColumnConfig(
            name="funnel_stage",
            sampler_type=dd.SamplerType.CATEGORY,
            params=dd.CategorySamplerParams(values=STAGES, weights=STAGE_WEIGHTS),
        )
    )
    builder.add_column(
        dd.SamplerColumnConfig(
            name="purchase_interest",
            sampler_type=dd.SamplerType.CATEGORY,
            # Standard ist VERLOREN; Data Designer nimmt höchstens fünf Bedingungen je Spalte an
            params=interest_params("VERLOREN"),
            conditional_params={
                f"funnel_stage == '{stage}'": interest_params(stage) for stage in STAGES if stage != "VERLOREN"
            },
        )
    )
    # Beta-Verteilung: die meisten Kunden hatten vor Kurzem Kontakt, wenige vor langer Zeit
    builder.add_column(
        dd.SamplerColumnConfig(
            name="days_since_last_contact",
            sampler_type=dd.SamplerType.SCIPY,
            params=dd.ScipySamplerParams(
                dist_name="beta", dist_params={"a": 0.8, "b": 1.6, "loc": 2, "scale": 198}, decimal_places=0
            ),
            convert_to="int",
        )
    )
    builder.add_column(
        dd.SamplerColumnConfig(
            name="contact_count",
            sampler_type=dd.SamplerType.CATEGORY,
            params=dd.CategorySamplerParams(values=[2, 3, 4, 5, 6]),
            conditional_params={"funnel_stage == 'ERSTKONTAKT'": dd.CategorySamplerParams(values=[1, 2])},
        )
    )
    for i in range(1, MAX_CONTACTS + 1):
        builder.add_column(
            dd.SamplerColumnConfig(
                name=f"channel_{i}",
                sampler_type=dd.SamplerType.CATEGORY,
                params=dd.CategorySamplerParams(values=CHANNELS, weights=[4, 3, 2, 1, 2]),
            )
        )
        add_by_segment(builder, f"topic_{i}", TOPICS)
        builder.add_column(
            dd.SamplerColumnConfig(
                name=f"gap_{i}",
                sampler_type=dd.SamplerType.UNIFORM,
                params=dd.UniformSamplerParams(low=10, high=59, decimal_places=0),
                convert_to="int",
            )
        )
    add_by_segment(builder, "offer", OFFERS)
    add_by_segment(builder, "demo", DEMOS)
    builder.add_column(
        dd.SamplerColumnConfig(
            name="has_demo", sampler_type=dd.SamplerType.BERNOULLI, params=dd.BernoulliSamplerParams(p=0.7)
        )
    )
    if use_llm:
        builder.add_column(
            dd.LLMTextColumnConfig(
                name="last_contact_note",
                model_alias="nvidia-text",
                prompt=(
                    "Du bist Vertriebler bei einem John-Deere-Händler in Österreich. Schreibe eine CRM-Notiz "
                    "auf Deutsch, höchstens 150 Zeichen, ohne Anführungszeichen, zum letzten Kontakt "
                    "({{ channel_1 }}) mit dem Betrieb {{ name }} ({{ segment }}, Region {{ region }}). "
                    "Thema: {{ topic_1 }}. Stand im Verkauf: {{ funnel_stage }}, Kaufinteresse: "
                    "{{ purchase_interest }}. Nur die Notiz, keine Erklärung."
                ),
            )
        )
    return builder


def to_profile(row: pd.Series, rng: random.Random) -> dict:
    """Setzt die Spalten eines Kunden zu Stufe, Interesse und Historie zusammen (älteste zuerst)."""
    stage = row["funnel_stage"]
    last_contact = int(row["days_since_last_contact"])
    activities = []
    day = last_contact
    for i in range(1, int(row["contact_count"]) + 1):
        if day > HISTORY_DAYS:
            break
        summary = f"{row[f'channel_{i}']}: {row[f'topic_{i}']}"
        if i == 1 and isinstance(row.get("last_contact_note"), str) and row["last_contact_note"].strip():
            summary = row["last_contact_note"].strip()[:255]
        activities.append({"type": "KONTAKT", "daysAgo": day, "summary": summary})
        day += int(row[f"gap_{i}"])

    def between(lower: int, upper: int) -> int:
        upper = min(upper, HISTORY_DAYS + 1)
        return lower if upper <= lower else rng.randrange(lower, upper)

    if STAGES.index(stage) >= STAGES.index("ANGEBOT") and stage != "VERLOREN":
        activities.append({"type": "ANGEBOT", "daysAgo": between(last_contact, day), "summary": row["offer"]})
    if stage in ("VERHANDLUNG", "GEWONNEN") and int(row["has_demo"]) == 1:
        activities.append({"type": "DEMO", "daysAgo": between(last_contact, day), "summary": row["demo"]})
    activities.sort(key=lambda a: -a["daysAgo"])
    return {
        "customerId": row["customer_id"],
        "funnelStage": stage,
        "purchaseInterest": row["purchase_interest"],
        "activities": activities,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--llm", action="store_true", help="Gesprächsnotizen per Nemotron (NVIDIA_API_KEY)")
    parser.add_argument("--seed", type=int, default=128, help="Startwert für die Termine von Angebot und Demo")
    args = parser.parse_args()

    customers = load_customers()
    designer = DataDesigner()
    result = designer.create(
        build_config(customers, args.llm), num_records=len(customers), dataset_name="terramax_crm"
    )
    df = result.load_dataset().sort_values("customer_id")

    rng = random.Random(args.seed)
    data = {
        "generator": "NVIDIA NeMo Data Designer" + (" + Nemotron" if args.llm else ""),
        "generatedOn": date.today().isoformat(),
        "note": "Synthetische Daten (#128), keine echten Kunden. daysAgo zählt vom Tag des Imports zurück.",
        "customers": [to_profile(row, rng) for _, row in df.iterrows()],
    }
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(data['customers'])} Kunden nach {OUTPUT.relative_to(SERVICE_DIR)} geschrieben")


if __name__ == "__main__":
    main()
