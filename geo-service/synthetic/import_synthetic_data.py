from pathlib import Path
import subprocess
import csv
import io

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data/synthetic"

files = [
    (
        "synthetic_farm_profiles",
        "TerraMax_Synthetic_Farm_Profiles.csv"
    ),
    (
        "h3_machine_estimates",
        "TerraMax_H3_Machine_Estimates.csv"
    )
]

commands = [
    "\\set ON_ERROR_STOP on",
    "BEGIN;"
]

for table, filename in files:

    with (DATA / filename).open(
        encoding="utf-8", newline=""
    ) as file:

        reader = csv.reader(file)
        columns = next(reader)

        buffer = io.StringIO()
        writer = csv.writer(buffer, lineterminator="\n")

        writer.writerows(reader)

    column_list = ", ".join(
        '"' + col.replace('"', '""') + '"'
        for col in columns
    )

    commands.append(f"DELETE FROM {table};")

    commands.append(
        f"COPY {table} ({column_list}) "
        "FROM STDIN WITH (FORMAT CSV);"
    )

    commands.append(buffer.getvalue().rstrip("\n"))
    commands.append("\\.")

commands.append("""
DO $$
BEGIN
    IF (SELECT COUNT(*) FROM synthetic_farm_profiles) <> 101322
    THEN RAISE EXCEPTION 'Betriebsanzahl fehlerhaft';
    END IF;

    IF (SELECT COUNT(*) FROM h3_machine_estimates) <> 2298
    THEN RAISE EXCEPTION 'H3-Anzahl fehlerhaft';
    END IF;

    IF (SELECT SUM(tractor_count)
        FROM synthetic_farm_profiles) <> 251664
    THEN RAISE EXCEPTION 'Traktoranzahl fehlerhaft';
    END IF;

    IF (SELECT SUM(synthetic_tractor_count)
        FROM h3_machine_estimates) <> 251664
    THEN RAISE EXCEPTION 'Aggregierte Traktoranzahl fehlerhaft';
    END IF;

    IF (SELECT SUM(synthetic_farm_count)
        FROM h3_machine_estimates) <> 101322
    THEN RAISE EXCEPTION 'Aggregierte Betriebsanzahl fehlerhaft';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM (
            SELECT h3_id,
                   COUNT(*) AS farms,
                   SUM(tractor_count) AS tractors
            FROM synthetic_farm_profiles
            GROUP BY h3_id
        ) p
        FULL JOIN h3_machine_estimates m USING (h3_id)
        WHERE p.farms IS DISTINCT FROM m.synthetic_farm_count
           OR p.tractors IS DISTINCT FROM m.synthetic_tractor_count
    )
    THEN RAISE EXCEPTION 'Regionale Aggregation fehlerhaft';
    END IF;
END $$;

COMMIT;

SELECT
    COUNT(*) AS synthetic_farms,
    SUM(tractor_count) AS tractors,
    ROUND(SUM(farm_area_ha)::numeric, 2) AS area_ha
FROM synthetic_farm_profiles;

SELECT
    COUNT(*) AS h3_cells,
    SUM(synthetic_farm_count) AS farms,
    SUM(synthetic_tractor_count) AS tractors
FROM h3_machine_estimates;
""")

subprocess.run(
    [
        "docker", "exec", "-i",
        "terramax-ticket17-team-geo-db-1",
        "psql",
        "-U", "terramax_geo",
        "-d", "terramax_geo"
    ],
    input="\n".join(commands) + "\n",
    text=True,
    check=True
)

print("\n=== SYNTHETISCHE DATEN ERFOLGREICH IMPORTIERT ===")
