
import json
import os
import urllib.request
from datetime import datetime, timezone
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

# Champs techniques ajoutés automatiquement par Baserow,
# et qui ne sont pas des colonnes de l'inventaire.
SYSTEM_FIELDS = {
    "id",
    "order",
    "created_on",
    "updated_on",
}


def get_value(value):
    """Normalise les valeurs Baserow sans perdre les fichiers ou objets complexes."""

    if isinstance(value, list):
        return [get_value(item) for item in value]

    if isinstance(value, dict):
        # Pour les champs de sélection et les relations Baserow
        if "value" in value:
            return get_value(value["value"])

        # Pour les fichiers et autres objets complexes,
        # conserver les informations disponibles.
        return {
            key: get_value(item)
            for key, item in value.items()
        }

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

    # Date et heure de cette synchronisation
    date_actualisation = datetime.now(timezone.utc).isoformat()

    for row in rows:

        # Récupération automatique de toutes les colonnes
        item = {
            field: get_value(value)
            for field, value in row.items()
            if field not in SYSTEM_FIELDS
        }

        # Conversion des coordonnées MN95 en longitude / latitude
        try:
            x = float(item["X MN95"])
            y = float(item["Y MN95"])

            longitude, latitude = transformer.transform(x, y)

            item["longitude"] = longitude
            item["latitude"] = latitude

        except (KeyError, TypeError, ValueError):
            item["longitude"] = None
            item["latitude"] = None

        # Date de dernière synchronisation
        item["date_actualisation"] = date_actualisation

        patrimoine.append(item)

    output = Path("data/patrimoine.json")
    output.parent.mkdir(parents=True, exist_ok=True)

    output.write_text(
        json.dumps(patrimoine, ensure_ascii=False, indent=2),
        encoding="utf-8"
    )

    print(f"{len(patrimoine)} fiches récupérées.")
    print(f"Nombre de colonnes : {len(patrimoine[0]) if patrimoine else 0}")
    print(f"Date d'actualisation : {date_actualisation}")
    print(f"Fichier créé : {output}")


if __name__ == "__main__":
    main()
