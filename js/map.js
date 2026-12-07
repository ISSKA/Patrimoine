
// ============================================================
// 1. INITIALISATION DE LA CARTE
// ============================================================

const map = L.map("map").setView([46.85, 8.2], 8);

// ============================================================
// 2. COUCHES SWISSTOPO
// ============================================================

const fondCarte = L.tileLayer.wms("https://wms.geo.admin.ch/", {
    layers: "ch.swisstopo.pixelkarte-farbe",
    format: "image/jpeg",
    transparent: false,
    version: "1.3.0",
    attribution: "© swisstopo"
});

const orthophoto = L.tileLayer.wms("https://wms.geo.admin.ch/", {
    layers: "ch.swisstopo.swissimage",
    format: "image/jpeg",
    transparent: false,
    version: "1.3.0",
    attribution: "© swisstopo"
});

const relief = L.tileLayer.wms("https://wms.geo.admin.ch/", {
    layers: "ch.swisstopo.swissalti3d-reliefschattierung",
    format: "image/png",
    transparent: true,
    version: "1.3.0",
    attribution: "© swisstopo"
});

fondCarte.addTo(map);

L.control.layers(
    {
        "Carte nationale": fondCarte,
        "Orthophoto": orthophoto,
        "Relief": relief
    },
    null,
    {
        position: "topright",
        collapsed: false
    }
).addTo(map);


// ============================================================
// 3. TYPES D'OBJETS ET LÉGENDE DES SYMBOLES
// ============================================================

const typesObjets = [
    "Autre",
    "Carrière",
    "Cavité",
    "Combe",
    "Doline",
    "Galerie artificielle",
    "Lapiaz",
    "Mine"
];

const symbolesType = {
    "Autre": "●",
    "Carrière": "■",
    "Cavité": "◉",
    "Combe": "∪",
    "Doline": "⊙",
    "Galerie artificielle": "═",
    "Lapiaz": "╱",
    "Mine": "⚒"
};


// ============================================================
// 4. ÉTATS DES LIEUX ET LÉGENDE DES COULEURS
// ============================================================

const etatsLieux = [
    "Comblé",
    "Inconnu",
    "Peu pollué",
    "Pollué",
    "Propre",
    "Très pollué"
];

const couleursEtat = {
    "Comblé": "#795548",
    "Inconnu": "#64748B",
    "Peu pollué": "#E5C229",
    "Pollué": "#EA8615",
    "Propre": "#279653",
    "Très pollué": "#C62828"
};


// ============================================================
// 5. NORMALISATION DES TEXTES
// ============================================================

function normaliser(texte) {
    return String(texte || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}


// ============================================================
// 6. DÉTERMINER LE TYPE D'OBJET
// ============================================================

function determinerType(site) {
    const type = normaliser(site["Type d'objet"]);
    const autre = normaliser(site["Type d'objet autre"]);
    const texte = type + " " + autre;

    if (texte.includes("carriere")) return "Carrière";
    if (texte.includes("cavite")) return "Cavité";
    if (texte.includes("galerie")) return "Galerie artificielle";
    if (texte.includes("lapiaz")) return "Lapiaz";
    if (texte.includes("mine")) return "Mine";
    if (texte.includes("doline")) return "Doline";
    if (texte.includes("combe")) return "Combe";

    return "Autre";
}


// ============================================================
// 7. DÉTERMINER L'ÉTAT DES LIEUX
// ============================================================

function determinerEtat(site) {
    const valeur = normaliser(site["Etat des lieux"]);

    if (valeur.includes("comble")) return "Comblé";
    if (valeur.includes("tres pollue")) return "Très pollué";
    if (valeur.includes("peu pollue")) return "Peu pollué";
    if (valeur.includes("pollue")) return "Pollué";
    if (valeur.includes("propre")) return "Propre";

    return "Inconnu";
}


// ============================================================
// 8. CRÉATION DES SYMBOLES SUR LA CARTE
// ============================================================

function creerIcone(site) {
    const type = determinerType(site);
    const etat = determinerEtat(site);

    const symbole = symbolesType[type] || "●";
    const couleur = couleursEtat[etat] || couleursEtat["Inconnu"];

    return L.divIcon({
        className: "patrimoine-marqueur",
        html: `
            <div class="patrimoine-symbole"
                 style="color:${couleur}">
                ${symbole}
            </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
    });
}


// ============================================================
// 9. PROTECTION DU TEXTE DANS LES POPUPS
// ============================================================

function echapperHTML(texte) {
    return String(texte ?? "").replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caractere]);
}


// ============================================================
// 10. FENÊTRE D'INFORMATION DU SITE
// ============================================================

function creerPopup(site, type, etat) {

    const nom = site["Nom"] || "Site sans nom";

    // Format de la date de dernière actualisation
    let dateActualisation = "date inconnue";

    if (site["date_actualisation"]) {
        const date = new Date(site["date_actualisation"]);

        if (!isNaN(date.getTime())) {
            dateActualisation = date.toLocaleDateString("fr-CH");
        }
    }

    // Recherche d'un champ sous plusieurs noms possibles
    function valeur(...noms) {
        for (const nomChamp of noms) {
            const v = site[nomChamp];

            if (v !== null && v !== undefined && v !== "") {
                return v;
            }
        }
        return null;
    }

    // Affichage des valeurs simples, listes et fichiers
    function afficherValeur(v) {

        if (v === null || v === undefined || v === "") {
            return "";
        }

        if (Array.isArray(v)) {
            return v.map(afficherValeur).filter(Boolean).join("<br>");
        }

        if (typeof v === "object") {

            // Fichier Baserow avec adresse URL
            if (v.url && /^https?:\/\//i.test(v.url)) {
                const nomFichier = v.name || "Ouvrir le fichier";

                return `<a href="${echapperHTML(v.url)}"
                    target="_blank"
                    rel="noopener noreferrer">
                    ${echapperHTML(nomFichier)}
                </a>`;
            }

            if (v.value !== undefined) {
                return afficherValeur(v.value);
            }

            return echapperHTML(JSON.stringify(v));
        }

        return echapperHTML(String(v));
    }

    // Organisation logique des métadonnées
    const sections = [

        {
            titre: "Identification",
            champs: [
                ["No fiche", ["No Fiche", "No fiche"]],
                ["No inventaire", ["No Inventaire", "no inv"]],
                ["No cavité Gigon", ["No cavité Gigon", "no cavite Gigon"]],
                ["No Gigon", ["No Gigon", "no Gigon"]],
                ["CNS", ["CNS"]]
            ]
        },

        {
            titre: "Localisation et coordonnées",
            champs: [
                ["Commune", ["Commune nom"]],
                ["Commune NE", ["Commune NE", "commune NE"]],
                ["Commune CH", ["Commune CH", "commune CH"]],
                ["Canton", ["Canton"]],
                ["X MN95", ["X MN95"]],
                ["Y MN95", ["Y MN95"]],
                ["Altitude", ["Z", "z"]],
                ["Précision des coordonnées", ["Précision coordonnées", "precision coordonnees"]]
            ]
        },

        {
            titre: "Caractéristiques de l'objet",
            champs: [
                ["Type d'objet", ["Type d'objet"]],
                ["Autre type d'objet", ["Type d'objet autre"]],
                ["Entrée", ["Entrée", "entree"]],
                ["Année d'ajout", ["Années d'ajout", "Annee ajout objet"]]
            ]
        },

        {
            titre: "État et environnement",
            champs: [
                ["État des lieux", ["Etat des lieux"]],
                ["Pollué ?", ["Pollué ?", "pollué ?"]],
                ["Statut", ["Statut", "statut"]],
                ["CANEPO", ["CANEPO"]],
                ["Zone de protection des eaux", ["Zone de protection des eaux", "zone de protection des eaux"]],
                ["Volume de déchets (m³)", ["Volume de déchets (m3)"]]
            ]
        },

        {
            titre: "Visites et observations",
            champs: [
                ["Date de visite", ["Date visite"]],
                ["Texte de la fiche de visite", ["Texte fiche visite"]],
                ["Mesure", ["Mesure"]],
                ["Remarques", ["Remarques", "Remarque"]]
            ]
        },

        {
            titre: "Documentation et gestion",
            champs: [
                ["Photos", ["Photos"]],
                ["Sélection 2026", ["Sélection 2026"]],
                ["Propriété", ["Propriété"]],
                ["Numéro de parcelle", ["Numéro de parcelle", "Numero de parcelle"]],
                ["Qui", ["Qui"]],
                ["Accompagnant.e.s", ["Accompagnant.e.s"]]
            ]
        }
    ];

    // Construction du tableau HTML
    let tableau = "";

    for (const section of sections) {

        const lignes = section.champs
            .map(([libelle, nomsChamps]) => {

                const v = valeur(...nomsChamps);

                if (v === null) {
                    return "";
                }

                const contenu = afficherValeur(v);

                if (!contenu) {
                    return "";
                }

                return `
                    <tr>
                        <td>${echapperHTML(libelle)}</td>
                        <td>${contenu}</td>
                    </tr>
                `;
            })
            .filter(Boolean)
            .join("");

        if (lignes) {
            tableau += `
                <tr class="patrimoine-popup-section">
                    <td colspan="2">${echapperHTML(section.titre)}</td>
                </tr>
                ${lignes}
            `;
        }
    }

    return `
        <div class="patrimoine-popup">

            <h3>
                ${echapperHTML(nom)}
                <span class="patrimoine-popup-date">
                    — état au ${echapperHTML(dateActualisation)}
                </span>
            </h3>

            <table class="patrimoine-popup-table">
                <tbody>
                    ${tableau}
                </tbody>
            </table>

        </div>
    `;
}


// ============================================================
// 11. ÉTIQUETTES DES SITES
// ============================================================

function ajouterEtiquette(marqueur, nom) {
    marqueur.bindTooltip(
        nom || "Site sans nom",
        {
            permanent: false,
            direction: "top",
            offset: [0, -14],
            opacity: 1,
            className: "patrimoine-etiquette",
            interactive: false
        }
    );
}


// ============================================================
// 12. FILTRES
// ============================================================

const typesSelectionnes = new Set(typesObjets);
const etatsSelectionnes = new Set(etatsLieux);

const marqueursPatrimoine = [];


// ============================================================
// 13. APPLICATION DES FILTRES
// ============================================================

function appliquerFiltres() {
    marqueursPatrimoine.forEach(element => {
        const typeVisible = typesSelectionnes.has(element.type);
        const etatVisible = etatsSelectionnes.has(element.etat);

        const doitAfficher = typeVisible && etatVisible;

        if (doitAfficher && !map.hasLayer(element.marqueur)) {
            element.marqueur.addTo(map);
        }

        if (!doitAfficher && map.hasLayer(element.marqueur)) {
            map.removeLayer(element.marqueur);
        }
    });

    actualiserEtiquettes();
}


// ============================================================
// 14. DÉTECTION AUTOMATIQUE DES COLLISIONS
// ============================================================

// Vérifie si deux rectangles se chevauchent.

function rectanglesSeChevauchent(a, b) {
    return !(
        a.right <= b.left ||
        a.left >= b.right ||
        a.bottom <= b.top ||
        a.top >= b.bottom
    );
}


// Calcule la largeur approximative d'une étiquette
// avec la mesure réelle du texte dans le navigateur.

function mesurerTexte(texte) {
    const canvas = mesurerTexte.canvas ||
        (mesurerTexte.canvas = document.createElement("canvas"));

    const contexte = canvas.getContext("2d");

    contexte.font = "600 11px Arial";

    return contexte.measureText(texte).width;
}


// Recalcule les étiquettes visibles.

function actualiserEtiquettes() {
    if (!map || !map.getSize()) return;

    // Attendre que Leaflet ait terminé le déplacement.
    requestAnimationFrame(() => {

        const tailleCarte = map.getSize();

        const candidats = marqueursPatrimoine
            .filter(element => map.hasLayer(element.marqueur))
            .map(element => {
                const point = map.latLngToContainerPoint(
                    element.marqueur.getLatLng()
                );

                const nom = element.nom || "Site sans nom";
                const largeur = mesurerTexte(nom) + 8;
                const hauteur = 17;

                const rectangle = {
                    left: point.x - largeur / 2,
                    right: point.x + largeur / 2,
                    top: point.y - 34,
                    bottom: point.y - 34 + hauteur
                };

                return {
                    element,
                    rectangle,
                    largeur,
                    longueur: nom.length,
                    x: point.x,
                    y: point.y
                };
            })
            // Priorité aux étiquettes les plus courtes.
            .sort((a, b) => a.longueur - b.longueur);

        const rectanglesAcceptes = [];
        const marge = 3;

        candidats.forEach(candidat => {
            const r = candidat.rectangle;

            // Ne pas afficher les étiquettes hors de la carte.
            const dansCarte =
                r.left >= 0 &&
                r.right <= tailleCarte.x &&
                r.top >= 0 &&
                r.bottom <= tailleCarte.y;

            if (!dansCarte) {
                candidat.element.marqueur.closeTooltip();
                return;
            }

            // Ajouter une petite marge autour des étiquettes
            // pour éviter qu'elles soient trop proches.
            const rectangleAvecMarge = {
                left: r.left - marge,
                right: r.right + marge,
                top: r.top - marge,
                bottom: r.bottom + marge
            };

            const collision = rectanglesAcceptes.some(autre =>
                rectanglesSeChevauchent(
                    rectangleAvecMarge,
                    autre
                )
            );

            if (collision) {
                candidat.element.marqueur.closeTooltip();
            } else {
                candidat.element.marqueur.openTooltip();
                rectanglesAcceptes.push(rectangleAvecMarge);
            }
        });
    });
}


// Recalcul après zoom, déplacement ou redimensionnement.

map.on("zoomend moveend resize", actualiserEtiquettes);


// ============================================================
// 15. FENÊTRE DE FILTRAGE AVEC SYMBOLES ET COULEURS
// ============================================================

const controleFiltres = L.control({
    position: "topright"
});

controleFiltres.onAdd = function () {
    const div = L.DomUtil.create(
        "div",
        "patrimoine-filtres leaflet-bar"
    );

    div.innerHTML = `
        <div class="patrimoine-filtres-entete">
            <strong>Filtrer les sites</strong>

            <button type="button"
                    class="patrimoine-toggle"
                    aria-label="Afficher ou masquer les filtres">
                −
            </button>
        </div>

        <div class="patrimoine-filtres-contenu">

            <!-- TYPES D'OBJETS -->

            <div class="patrimoine-section">
                <strong>Types d'objets</strong>

                <div class="patrimoine-actions">
                    <button type="button" data-action="types-tout">
                        Tout
                    </button>

                    <button type="button" data-action="types-aucun">
                        Aucun
                    </button>
                </div>

                <div class="patrimoine-options" id="liste-types"></div>
            </div>


            <!-- ÉTATS DES LIEUX -->

            <div class="patrimoine-section">
                <strong>États des lieux</strong>

                <div class="patrimoine-actions">
                    <button type="button" data-action="etats-tout">
                        Tout
                    </button>

                    <button type="button" data-action="etats-aucun">
                        Aucun
                    </button>
                </div>

                <div class="patrimoine-options" id="liste-etats"></div>
            </div>

        </div>
    `;


    const listeTypes = div.querySelector("#liste-types");
    const listeEtats = div.querySelector("#liste-etats");

    // CASES À COCHER DES TYPES AVEC SYMBOLES
    typesObjets.forEach(type => {
        const label = document.createElement("label");
        label.className = "patrimoine-checkbox";

        const symbole = document.createElement("span");
        symbole.className = "patrimoine-legende-symbole";
        symbole.textContent = symbolesType[type] || "●";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = true;
        checkbox.value = type;

        checkbox.addEventListener("change", () => {
            if (checkbox.checked) {
                typesSelectionnes.add(type);
            } else {
                typesSelectionnes.delete(type);
            }

            appliquerFiltres();
        });

        const texte = document.createElement("span");
        texte.textContent = type;

        label.appendChild(symbole);
        label.appendChild(checkbox);
        label.appendChild(texte);

        listeTypes.appendChild(label);
    });

    // CASES À COCHER DES ÉTATS AVEC PASTILLES DE COULEUR
    etatsLieux.forEach(etat => {
        const label = document.createElement("label");
        label.className = "patrimoine-checkbox";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = true;
        checkbox.value = etat;

        checkbox.addEventListener("change", () => {
            if (checkbox.checked) {
                etatsSelectionnes.add(etat);
            } else {
                etatsSelectionnes.delete(etat);
            }

            appliquerFiltres();
        });

        const pastille = document.createElement("span");
        pastille.className = "patrimoine-pastille";
        pastille.style.backgroundColor = couleursEtat[etat];

        const texte = document.createElement("span");
        texte.textContent = etat;

        label.appendChild(checkbox);
        label.appendChild(pastille);
        label.appendChild(texte);

        listeEtats.appendChild(label);
    });

    // BOUTONS TOUT / AUCUN POUR LES TYPES
    div.querySelector('[data-action="types-tout"]')
        .addEventListener("click", () => {

            typesObjets.forEach(type => {
                typesSelectionnes.add(type);
            });

            mettreAJourCases(div);
            appliquerFiltres();
        });


    div.querySelector('[data-action="types-aucun"]')
        .addEventListener("click", () => {

            typesSelectionnes.clear();

            mettreAJourCases(div);
            appliquerFiltres();
        });

    // BOUTONS TOUT / AUCUN POUR LES ÉTATS
    div.querySelector('[data-action="etats-tout"]')
        .addEventListener("click", () => {

            etatsLieux.forEach(etat => {
                etatsSelectionnes.add(etat);
            });

            mettreAJourCases(div);
            appliquerFiltres();
        });


    div.querySelector('[data-action="etats-aucun"]')
        .addEventListener("click", () => {

            etatsSelectionnes.clear();

            mettreAJourCases(div);
            appliquerFiltres();
        });

    // OUVRIR / FERMER LE PANNEAU
    const contenu = div.querySelector(
        ".patrimoine-filtres-contenu"
    );

    const boutonToggle = div.querySelector(
        ".patrimoine-toggle"
    );

    boutonToggle.addEventListener("click", () => {

        const ferme = contenu.style.display === "none";

        contenu.style.display = ferme ? "block" : "none";

        boutonToggle.textContent = ferme ? "−" : "+";
    });

    // EMPÊCHER LES INTERACTIONS AVEC LA CARTE
    L.DomEvent.disableClickPropagation(div);
    L.DomEvent.disableScrollPropagation(div);

    return div;
};

// METTRE À JOUR LES CASES APRÈS TOUT / AUCUN
function mettreAJourCases(div) {

    div.querySelectorAll("#liste-types input").forEach(checkbox => {
        checkbox.checked = typesSelectionnes.has(checkbox.value);
    });

    div.querySelectorAll("#liste-etats input").forEach(checkbox => {
        checkbox.checked = etatsSelectionnes.has(checkbox.value);
    });
}

// AJOUTER LE PANNEAU À LA CARTE
controleFiltres.addTo(map);


// ============================================================
// 16. CHARGEMENT DES DONNÉES BASEROW
// ============================================================

async function chargerPatrimoine() {
    try {
        const reponse = await fetch("data/patrimoine.json");

        if (!reponse.ok) {
            throw new Error("Impossible de charger patrimoine.json");
        }

        const sites = await reponse.json();

        const limites = [];

        sites.forEach(site => {
            const latitude = Number(site.latitude);
            const longitude = Number(site.longitude);

            // Vérifier les coordonnées.
            if (
                !Number.isFinite(latitude) ||
                !Number.isFinite(longitude) ||
                latitude < 45.7 ||
                latitude > 47.9 ||
                longitude < 5.8 ||
                longitude > 10.7
            ) {
                return;
            }

            const type = determinerType(site);
            const etat = determinerEtat(site);

            const nom = site["Nom"] || "Site sans nom";

            const marqueur = L.marker(
                [latitude, longitude],
                {
                    icon: creerIcone(site)
                }
            );

            marqueur.bindPopup(
                creerPopup(site, type, etat)
            );

            ajouterEtiquette(marqueur, nom);

            marqueursPatrimoine.push({
                marqueur,
                type,
                etat,
                nom
            });

            // Ajouter le marqueur si les filtres l'autorisent.
            if (
                typesSelectionnes.has(type) &&
                etatsSelectionnes.has(etat)
            ) {
                marqueur.addTo(map);
            }

            limites.push([latitude, longitude]);
        });

        if (limites.length > 0) {
            map.fitBounds(limites, {
                padding: [30, 30],
                maxZoom: 12
            });
        }

        actualiserEtiquettes();

        console.log(
            `${marqueursPatrimoine.length} sites patrimoniaux chargés.`
        );

    } catch (erreur) {
        console.error(
            "Erreur lors du chargement des sites patrimoniaux :",
            erreur
        );
    }
}


// ============================================================
// 17. LANCEMENT
// ============================================================

chargerPatrimoine();
