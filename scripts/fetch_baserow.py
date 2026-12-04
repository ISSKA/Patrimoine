import json
import os
import urllib.request
from pathlib import Path

from pyproj import Transformer

# Configuration Baserow
API_URL = (
    "https://api.baserow.io/api/database/rows/table/"
    "1361608/?user_field_names=true&size=200"
)

TOKEN = os.environ.get("BASEROW_TOKEN")

if not TOKEN:
    raise RuntimeError("Le secret BASEROW_TOKEN est absent.")

# Conversion MN95 (EPSG:2056) vers WGS84 (EPSG:4326)
transformer = Transformer.from_crs(
    "EPSG:2056",
    "EPSG:4326",
    always_xy=True
)

# Champs autorisés dans le JSON public
FIELDS = [
    "Nom",
    "No fiche",
    "X MN95",
    "Y MN95",
    "z",
    "Type d'objet",
    "Etat des lieux",
    "Commune nom",
    "Canton",
]


def get_value(value):
    """Normalise les champs Baserow, notamment les champs de sélection."""
    if isinstance(value, dict):
        return value.get("value")
    if isinstance(value, list):
        return [get_value(item) for item in value]
    return value


def fetch_rows():
    """Récupère toutes les pages de la table Baserow."""
    url = API_URL
    rows = []

    while url:
        request = urllib.request.Request(
            url,
            headers={"Authorization": f"Token {TOKEN}"}
        )

        with urllib.request.urlopen(request, timeout=30) as response:
            result = json.loads(response.read().decode("utf-8"))

        rows.extend(result.get("results", []))
        url = result.get("next")

    return rows


def main():
    rows = fetch_rows()
    patrimoine = []

    for row in rows:
        item = {
            field: get_value(row.get(field))
            for field in FIELDS
        }

        try:
            x = float(item["X MN95"])
            y = float(item["Y MN95"])

            longitude, latitude = transformer.transform(x, y)

            item["longitude"] = longitude
            item["latitude"] = latitude

        except (TypeError, ValueError):
            item["longitude"] = None
            item["latitude"] = None

        patrimoine.append(item)

    output = Path("data/patrimoine.json")
    output.parent.mkdir(parents=True, exist_ok=True)

    output.write_text(
        json.dumps(patrimoine, ensure_ascii=False, indent=2),
        encoding="utf-8"
    )

    print(f"{len(patrimoine)} fiches récupérées.")
    print(f"Fichier créé : {output}")


if __name__ == "__main__":
    main()
