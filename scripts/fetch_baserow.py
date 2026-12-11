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

# Seules ces colonnes seront exportées depuis Baserow.
EXPORT_FIELDS = [
    "Nom",
    "Numéro fiche",
    "Coord. Est LV95 [m]",
    "Coord. Nord LV95 [m]",
    "Altitude [m]",
    "Type d'objet",
    "Type d'objet autre",
    "N° Commune",
    "Nom Commune",
    "N° Cavite Gigon",
    "N° d'inventaire",
    "Pollution",
    "CANEPO",
    "Statut",
    "Entrée",
    "Année ajout objet",
    "Etat des lieux",
    "Texte fiche visite",
    "Date visite",
    "Qui",
    "Accompagnant.e.s",
    "Mesure",
    "Remarque",
    "Zone de protection des eaux",
    "Volume de déchets [m3]",
]


def get_value(value):
    """Normalise les valeurs Baserow."""

    if isinstance(value, list):
        return [get_value(item) for item in value]

    if isinstance(value, dict):
        if "value" in value:
            return get_value(value["value"])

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


def convertir_coordonnees(item):
    """Convertit les coordonnées LV95 en longitude et latitude."""

    try:
        x = float(str(item["Coord. Est LV95 [m]"]).strip().replace(",", "."))
        y = float(str(item["Coord. Nord LV95 [m]"]).strip().replace(",", "."))

        longitude, latitude = transformer.transform(x, y)

        item["longitude"] = longitude
        item["latitude"] = latitude

    except (KeyError, TypeError, ValueError):
        item["longitude"] = None
        item["latitude"] = None

    return item


def main():
    rows = fetch_rows()
    patrimoine = []

    # Date et heure de cette synchronisation
    date_actualisation = datetime.now(timezone.utc).isoformat()

    for row in rows:

        # Export uniquement des colonnes autorisées
        item = {
            field: get_value(row.get(field))
            for field in EXPORT_FIELDS
        }

        # Conversion des coordonnées LV95
        item = convertir_coordonnees(item)

        # Date de dernière synchronisation
        item["date_actualisation"] = date_actualisation

        patrimoine.append(item)

    # Création du fichier JSON
    output = Path("data/patrimoine.json")
    output.parent.mkdir(parents=True, exist_ok=True)

    output.write_text(
        json.dumps(patrimoine, ensure_ascii=False, indent=2),
        encoding="utf-8"
    )

    print(f"{len(patrimoine)} fiches récupérées.")
    print(f"Nombre de colonnes exportées : {len(EXPORT_FIELDS)}")
    print("Colonnes supplémentaires : longitude, latitude, date_actualisation")
    print(f"Date d'actualisation : {date_actualisation}")
    print(f"Fichier créé : {output}")


if __name__ == "__main__":
    main()
