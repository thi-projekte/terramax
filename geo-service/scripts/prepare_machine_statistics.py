from pathlib import Path
import pandas as pd
import re

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / "data/farms/statistik_austria"

OUTPUT = ROOT / "data/farms/TerraMax_Statistical_References.csv"

records = []

for path in sorted(FOLDER.glob("*.ods")):

    excel = pd.ExcelFile(path, engine="odf")

    for sheet in excel.sheet_names:

        df = pd.read_excel(
            excel,
            sheet_name=sheet,
            header=None
        )

        labels = df.iloc[:, 0].astype(str).str.strip()

        national_rows = df.index[labels == "Österreich"]

        if len(national_rows) != 1:
            raise ValueError(f"Oesterreich-Zeile fehlt: {sheet}")

        start = national_rows[0]

        section = "Österreich"
        count_before = len(records)

        for idx in range(start, len(df)):

            row = df.iloc[idx]

            if pd.isna(row.iloc[0]):
                continue

            label = str(row.iloc[0]).strip()

            if label.startswith("Q:"):
                break

            values = row.iloc[1:]

            if values.isna().all():
                section = label
                continue

            for col in range(1, len(row)):

                raw = row.iloc[col]

                if pd.isna(raw):
                    value = None
                    status = "missing"

                elif str(raw).strip() in ["-", "–", "—"]:
                    value = None
                    status = "source_dash"

                else:
                    value = pd.to_numeric(
                        raw, errors="raise"
                    )
                    status = "reported"

                headers = []

                for header_row in range(1, start):

                    h = df.iloc[header_row, col]

                    if pd.notna(h):
                        headers.append(str(h).strip())

                records.append({
                    "source_file": path.name,
                    "sheet": sheet,
                    "section": section,
                    "category": label,
                    "source_row": idx,
                    "source_column": col,
                    "metric_header": " | ".join(headers),
                    "value": value,
                    "status": status,
                    "source": "Statistik Austria"
                })

        print(
            sheet,
            "| Extrahierte Werte:",
            len(records) - count_before
        )

result = pd.DataFrame(records)

if result.duplicated([
    "source_file",
    "sheet",
    "source_row",
    "source_column"
]).any():
    raise ValueError("Doppelte Referenzwerte")

result.to_csv(OUTPUT, index=False)

print("\n=== GESAMTERGEBNIS ===")
print("Dateien:", result.source_file.nunique())
print("Tabellen:", result.sheet.nunique())
print("Referenzwerte:", len(result))

print("\nStatus:")
print(result.status.value_counts())

print("\nStrukturmerkmale:")
print(result.section.value_counts())

print("\nRegionale Referenzwerte:")
print(
    result[result.section == "Bundesland"]
    .groupby("sheet").size()
)

print("\nDatei:", OUTPUT)
