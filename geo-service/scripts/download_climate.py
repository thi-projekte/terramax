from pathlib import Path
from urllib.request import urlretrieve

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data/climate"

BASE_URL = (
    "https://public.hub.geosphere.at/datahub/"
    "resources/spartacus-v3-1m-1km/filelisting"
)

PARAMETERS = ["TM24", "TX", "TN", "RR", "SA"]
YEARS = range(2015, 2025)

OUTPUT.mkdir(parents=True, exist_ok=True)

successful = 0
failed = []

for parameter in PARAMETERS:
    folder = OUTPUT / parameter
    folder.mkdir(exist_ok=True)

    for year in YEARS:
        filename = f"SPARTACUS3-MONTHLY_{parameter}_{year}.nc"
        url = f"{BASE_URL}/{parameter}/{filename}"
        target = folder / filename
        temp = target.with_suffix(".nc.part")

        if target.exists() and target.stat().st_size > 0:
            print(f"Bereits vorhanden: {filename}")
            successful += 1
            continue

        try:
            print(f"Download: {filename}")
            urlretrieve(url, temp)

            with temp.open("rb") as file:
                magic = file.read(8)

            if not (
                magic.startswith(b"CDF")
                or magic == b"\x89HDF\r\n\x1a\n"
            ):
                raise ValueError("Keine gueltige NetCDF-Datei")

            temp.replace(target)
            successful += 1

        except Exception as error:
            temp.unlink(missing_ok=True)
            failed.append(filename)
            print(f"FEHLER: {filename}: {error}")

print("\nDownload abgeschlossen")
print(f"Verfuegbare Dateien: {successful}/50")
print(f"Fehlgeschlagen: {len(failed)}")

for filename in failed:
    print(filename)
