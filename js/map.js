
// ============================================================
// 1. INITIALISATION DE LA CARTE
// ============================================================

const map = L.map("map", {
    zoomControl: false
}).setView([46.85, 8.2], 8);

let vueInitiale = null;

// Ajouter les boutons de zoom en bas à droite
L.control.zoom({
    position: "bottomright"
}).addTo(map);

// Bouton retour à la vue initiale
const boutonAccueil = L.control({ position: "bottomright" });

boutonAccueil.onAdd = function () {

    const bouton = L.DomUtil.create(
        "button",
        "patrimoine-bouton-accueil"
    );

    bouton.type = "button";
    bouton.title = "Revenir à la vue initiale";
    bouton.setAttribute("aria-label", "Revenir à la vue initiale");

    bouton.innerHTML = `
        <svg viewBox="0 0 24 24"
             width="19"
             height="19"
             fill="none"
             stroke="currentColor"
             stroke-width="2"
             stroke-linecap="round"
             stroke-linejoin="round">
            <path d="M3 10.5L12 3l9 7.5"></path>
            <path d="M5.5 9.5V21h13V9.5"></path>
            <path d="M9.5 21v-7h5v7"></path>
        </svg>
    `;

    bouton.addEventListener("click", function () {
        if (vueInitiale) {
            map.fitBounds(vueInitiale.bounds, vueInitiale.options);
        } else {
            map.setView([46.85, 8.2], 8);
        }
    });

    L.DomEvent.disableClickPropagation(bouton);

    return bouton;
};

boutonAccueil.addTo(map);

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

const geoCover = L.tileLayer.wms("https://wms.geo.admin.ch/", {
    layers: [
        "ch.swisstopo.geologie-swissgeocover2d_bedrock",
        "ch.swisstopo.geologie-swissgeocover2d_unconsolidated",
        "ch.swisstopo.geologie-swissgeocover2d_lines",
        "ch.swisstopo.geologie-swissgeocover2d_tecto_lines",
        "ch.swisstopo.geologie-swissgeocover2d_points",
        "ch.swisstopo.geologie-swissgeocover2d_surfaces"
    ].join(","),
    format: "image/png",
    transparent: true,
    version: "1.3.0",
    attribution: "© swisstopo"
});

fondCarte.addTo(map);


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
    "Autre": "Autre.svg",
    "Carrière": "Carrière.svg",
    "Cavité": "Cavité.svg",
    "Combe": "Combe.svg",
    "Doline": "Doline.svg",
    "Galerie artificielle": "Galerie artificielle.svg",
    "Lapiaz": "Lapiaz.svg",
    "Mine": "Mine.svg"
};


// ============================================================
// 4. ÉTATS DES LIEUX ET LÉGENDE DES COULEURS
// ============================================================

const etatsLieux = [
    "Inconnu",
    "Comblé",
    "Peu pollué",
    "Pollué",
    "Propre",
    "Très pollué"
];

const couleursEtat = {
    "Inconnu": "#64748B",
    "Comblé": "#795548",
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

// Taille des symboles selon le niveau de zoom
function tailleSymboleSelonZoom(zoom) {
    const tailleMin = 11;
    const tailleMax = 30;

    const taille = tailleMin * Math.pow(1.13, zoom - 8);

    return Math.round(
        Math.max(tailleMin, Math.min(tailleMax, taille))
    );
}

function creerIcone(site) {
    const type = determinerType(site);
    const etat = determinerEtat(site);

    const fichier = symbolesType[type] || "Autre.svg";
    const couleur = couleursEtat[etat] || couleursEtat["Inconnu"];
    const chemin = `./symboles/${encodeURIComponent(fichier)}`;

    const taille = tailleSymboleSelonZoom(map.getZoom());

    return L.divIcon({
        className: "patrimoine-marqueur",
        html: `
            <div class="patrimoine-symbole"
                 style="
                    width: ${taille}px;
                    height: ${taille}px;
                    background-color: ${couleur};
                    -webkit-mask: url('${chemin}') center / contain no-repeat;
                    mask: url('${chemin}') center / contain no-repeat;
                 ">
            </div>
        `,
        iconSize: [taille, taille],
        iconAnchor: [taille / 2, taille / 2]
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

function formaterDate(date) {
    if (!date) return "";

    const correspondance = String(date).match(
        /^(\d{4})-(\d{2})-(\d{2})/
    );

    if (!correspondance) return date;

    return `${correspondance[3]}.${correspondance[2]}.${correspondance[1]}`;
}

function creerPopup(site, type, etat) {

    const nom = site["Nom"] || "Site sans nom";

    function valeur(...noms) {
        for (const nomChamp of noms) {
            const v = site[nomChamp];
            if (v !== undefined && v !== null && v !== "") {
                return v;
            }
        }
        return null;
    }

    function afficherValeur(v) {
        if (v === null || v === undefined || v === "") {
            return "—";
        }

        if (Array.isArray(v)) {
            return v.map(afficherValeur).join(", ");
        }

        if (typeof v === "object") {
            if (v.url && /^https?:\/\//i.test(v.url)) {
                const nomFichier = echapperHTML(v.name || "Ouvrir le fichier");
                const url = echapperHTML(v.url);

                return `<a href="${url}" target="_blank" rel="noopener noreferrer">${nomFichier}</a>`;
            }

            if (v.value !== undefined) {
                return afficherValeur(v.value);
            }

            return echapperHTML(JSON.stringify(v));
        }

        return echapperHTML(String(v));
    }

    const dateActualisation = formaterDate(site["date_actualisation"]);

    const titre = dateActualisation
        ? `${nom} - état au ${dateActualisation}`
        : nom;

    const champs = [
        ["Nom", ["Nom"]],
        ["Numéro fiche", ["Numéro fiche"]],
        ["Coord. Est LV95 [m]", ["Coord. Est LV95 [m]"]],
        ["Coord. Nord LV95 [m]", ["Coord. Nord LV95 [m]"]],
        ["Altitude [m]", ["Altitude [m]"]],
        ["Type d'objet", ["Type d'objet"]],
        ["Type d'objet autre", ["Type d'objet autre"]],
        ["N° Commune", ["N° Commune"]],
        ["Nom Commune", ["Nom Commune"]],
        ["N° Cavite Gigon", ["N° Cavite Gigon"]],
        ["N° d'inventaire", ["N° d'inventaire"]],
        ["Pollution", ["Pollution"]],
        ["CANEPO", ["CANEPO"]],
        ["Statut", ["Statut"]],
        ["Entrée", ["Entrée"]],
        ["Année ajout objet", ["Année ajout objet"]],
        ["Etat des lieux", ["Etat des lieux"]],
        ["Texte fiche visite", ["Texte fiche visite"]],
        ["Date visite", ["Date visite"]],
        ["Qui", ["Qui"]],
        ["Accompagnant.e.s", ["Accompagnant.e.s"]],
        ["Mesure", ["Mesure"]],
        ["Remarque", ["Remarque"]],
        ["Zone de protection des eaux", ["Zone de protection des eaux"]],
        ["Volume de déchets [m3]", ["Volume de déchets [m3]"]]
    ];

    let tableau = "";

    champs.forEach(([libelle, noms], index) => {
        const v = valeur(...noms);

        if (v === null) return;

        const classe = index % 2 === 0
            ? "patrimoine-popup-pair"
            : "patrimoine-popup-impair";

        tableau += `
            <tr class="${classe}">
                <td>${echapperHTML(libelle)}</td>
                <td>${afficherValeur(v)}</td>
            </tr>
        `;
    });

    return `
        <div class="patrimoine-popup">

            <h3>${echapperHTML(titre)}</h3>

            <div class="patrimoine-popup-actions">

                <button
                    type="button"
                    class="patrimoine-popup-zoom"
                    title="Zoomer sur l'objet"
                    aria-label="Zoomer sur l'objet"
                >
                    <svg class="patrimoine-popup-zoom-icone"
                         viewBox="0 0 24 24"
                         width="18"
                         height="18"
                         fill="none"
                         stroke="currentColor"
                         stroke-width="2"
                         stroke-linecap="round">
                        <circle cx="10.5" cy="10.5" r="6.5"></circle>
                        <path d="M15.5 15.5L21 21"></path>
                        <path d="M10.5 7.5V13.5M7.5 10.5H13.5"></path>
                    </svg>
                    Zoom sur l'objet
                </button>

                <div class="patrimoine-popup-actions-gauche">

                    <button
                        type="button"
                        class="patrimoine-popup-ancrer"
                        title="Ancrer la fiche"
                        aria-label="Ancrer la fiche"
                    >
                        <svg viewBox="0 0 24 24"
                             width="17"
                             height="17"
                             fill="none"
                             stroke="currentColor"
                             stroke-width="1.8"
                             stroke-linecap="round"
                             stroke-linejoin="round">
                            <path d="M12 22V12"></path>
                            <path d="M5 3h14l-2 6H7L5 3z"></path>
                            <path d="M8 9l-2 3h12l-2-3"></path>
                        </svg>
                    </button>

                    <button
                        type="button"
                        class="patrimoine-popup-toggle"
                        title="Réduire la fiche"
                        aria-label="Réduire la fiche"
                    >
                        <svg viewBox="0 0 24 24"
                             width="17"
                             height="17"
                             fill="none"
                             stroke="currentColor"
                             stroke-width="2"
                             stroke-linecap="round"
                             stroke-linejoin="round">
                            <path d="M6 14l6-6 6 6"></path>
                        </svg>
                    </button>

                    <button
                        type="button"
                        class="patrimoine-popup-fermer"
                        title="Fermer la fiche"
                        aria-label="Fermer la fiche"
                    >
                        <svg viewBox="0 0 24 24"
                             width="17"
                             height="17"
                             fill="none"
                             stroke="currentColor"
                             stroke-width="2"
                             stroke-linecap="round">
                            <path d="M18 6L6 18M6 6l12 12"></path>
                        </svg>
                    </button>

                </div>
            </div>

            <div class="patrimoine-popup-separateur"></div>

            <div class="patrimoine-popup-table-wrap">
                <table class="patrimoine-popup-table">
                    <tbody>
                        ${tableau}
                    </tbody>
                </table>
            </div>

        </div>
    `;
}

// Commandes de la fenêtre popup
function activerCommandesPopup(popup, map, latlng, marqueur) {

    const fiche = popup.querySelector(".patrimoine-popup");

    if (!fiche) return;

    function lierCommandes(element, estAncree = false) {

        const tableau = element.querySelector(
            ".patrimoine-popup-table-wrap"
        );

        const boutonZoom = element.querySelector(
            ".patrimoine-popup-zoom"
        );

        const boutonAncrer = element.querySelector(
            ".patrimoine-popup-ancrer"
        );

        const boutonToggle = element.querySelector(
            ".patrimoine-popup-toggle"
        );

        const boutonFermer = element.querySelector(
            ".patrimoine-popup-fermer"
        );

        if (!tableau || !boutonZoom || !boutonAncrer ||
            !boutonToggle || !boutonFermer) return;

        // Restaurer l'état réduit
        if (marqueur._ficheRepliee) {
            tableau.classList.add("patrimoine-popup-replie");
        }

        function actualiserIconeToggle() {

            const repliee = tableau.classList.contains(
                "patrimoine-popup-replie"
            );

            boutonToggle.innerHTML = repliee
                ? `<svg viewBox="0 0 24 24" width="17" height="17"
                       fill="none" stroke="currentColor"
                       stroke-width="2" stroke-linecap="round"
                       stroke-linejoin="round">
                       <path d="M6 10l6 6 6-6"></path>
                   </svg>`
                : `<svg viewBox="0 0 24 24" width="17" height="17"
                       fill="none" stroke="currentColor"
                       stroke-width="2" stroke-linecap="round"
                       stroke-linejoin="round">
                       <path d="M6 14l6-6 6 6"></path>
                   </svg>`;

            boutonToggle.title = repliee
                ? "Développer la fiche"
                : "Réduire la fiche";
        }

        // Réduire / développer
        boutonToggle.addEventListener("click", function () {

            tableau.classList.toggle("patrimoine-popup-replie");

            marqueur._ficheRepliee =
                tableau.classList.contains("patrimoine-popup-replie");

            actualiserIconeToggle();
        });

        actualiserIconeToggle();

        // Zoom
        boutonZoom.addEventListener("click", function () {
            map.setView(latlng, Math.max(map.getZoom(), 17));
        });

        // Ancrer / désancrer
        boutonAncrer.addEventListener("click", function () {

            if (estAncree) {

                // Mémoriser l'état de la fiche
                marqueur._ficheRepliee =
                    tableau.classList.contains("patrimoine-popup-replie");

                // Supprimer la fiche ancrée
                element.remove();

                // Rouvrir la popup sur le marqueur
                marqueur.openPopup();

                return;
            }

            // Créer la fiche ancrée
            const copie = element.cloneNode(true);

            copie.classList.add("patrimoine-popup-ancree");

            document.body.appendChild(copie);

            // Fermer la popup Leaflet
            map.closePopup();

            // Activer les commandes de la copie
            lierCommandes(copie, true);
        });

        // Fermer
        boutonFermer.addEventListener("click", function () {

            if (estAncree) {
                element.remove();
            } else {
                map.closePopup();
            }
        });
    }

    lierCommandes(fiche);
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

// Actualiser la taille des symboles à chaque changement de zoom
map.on("zoomend", function () {
    marqueursPatrimoine.forEach(element => {
        element.marqueur.setIcon(creerIcone(element.site));
    });
});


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
    position: "topleft"
});

controleFiltres.onAdd = function () {

    const div = L.DomUtil.create("div", "patrimoine-menu");

    div.innerHTML = `
        <button type="button"
                class="patrimoine-menu-toggle"
                aria-label="Ouvrir les couches et les filtres"
                aria-expanded="false"
                title="Couches et filtres">

            <svg viewBox="0 0 24 24"
                 width="25"
                 height="25"
                 fill="none"
                 stroke="currentColor"
                 stroke-width="1.8"
                 stroke-linecap="round"
                 stroke-linejoin="round">
                <path d="M12 3 3 8l9 5 9-5-9-5z"/>
                <path d="m3 12 9 5 9-5"/>
                <path d="m3 16 9 5 9-5"/>
            </svg>

        </button>

        <div class="patrimoine-filtres patrimoine-menu-panneau"
             style="display:none;">

            <div class="patrimoine-filtres-entete">
                <strong>Couches et filtres</strong>
            </div>

            <div class="patrimoine-filtres-contenu">

                <!-- COUCHES CARTOGRAPHIQUES -->

                <div class="patrimoine-section">
                    <strong>Fond de carte</strong>
                    <div class="patrimoine-options" id="liste-couches"></div>
                </div>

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
        </div>
    `;

    // OUVRIR / FERMER LE MENU COMMUN
    const boutonMenu = div.querySelector(".patrimoine-menu-toggle");
    const panneau = div.querySelector(".patrimoine-menu-panneau");

    boutonMenu.addEventListener("click", () => {

        const ouvert = panneau.style.display === "none";

        panneau.style.display = ouvert ? "block" : "none";

        boutonMenu.setAttribute("aria-expanded", ouvert);

    });

    // COUCHES CARTOGRAPHIQUES
    const listeCouches = div.querySelector("#liste-couches");

    const fondsCartographiques = [
        ["Carte nationale", fondCarte],
        ["Orthophoto", orthophoto],
        ["Relief", relief],
        ["GeoCover", geoCover]
    ];

    const nomGroupe = "fond-cartographique-" + L.stamp(map);

    // Vérifier le fond actuellement actif
    let fondActif = fondsCartographiques.find(
        ([nom, couche]) => map.hasLayer(couche)
    );

    // Si aucun fond n'est actif, utiliser la carte nationale
    if (!fondActif) {
        map.addLayer(fondCarte);
    }

    fondsCartographiques.forEach(([nom, couche]) => {

        const label = document.createElement("label");
        label.className = "patrimoine-checkbox";

        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = nomGroupe;
        radio.value = nom;
        radio.checked = map.hasLayer(couche);

        radio.addEventListener("change", () => {

            if (!radio.checked) return;

            fondsCartographiques.forEach(([nomFond, autreCouche]) => {
                if (map.hasLayer(autreCouche)) {
                    map.removeLayer(autreCouche);
                }
            });

            map.addLayer(couche);
        });

        const texte = document.createElement("span");
        texte.textContent = nom;

        label.appendChild(radio);
        label.appendChild(texte);

        listeCouches.appendChild(label);
    });

    // CASES À COCHER DES TYPES AVEC SYMBOLES
    const listeTypes = div.querySelector("#liste-types");
    const listeEtats = div.querySelector("#liste-etats");

    typesObjets.forEach(type => {

        const label = document.createElement("label");
        label.className = "patrimoine-checkbox";

        const symbole = document.createElement("span");
        symbole.className = "patrimoine-legende-symbole";
        
        const fichier = symbolesType[type] || "Autre.svg";
        const chemin = `./symboles/${encodeURIComponent(fichier)}`;
        
        symbole.style.backgroundColor = "#64748B";
        symbole.style.webkitMask = `url("${chemin}") center / contain no-repeat`;
        symbole.style.mask = `url("${chemin}") center / contain no-repeat`;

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

        label.appendChild(checkbox);
        label.appendChild(symbole);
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

    // Empêcher les interactions avec la carte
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


// Ajouter le menu commun à la carte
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

            marqueur.bindPopup(creerPopup(site, type, etat));
            
            marqueur.on("popupopen", function (e) {
                activerCommandesPopup(
                    e.popup.getElement(),
                    map,
                    marqueur.getLatLng(),
                    marqueur
                );
            });

            ajouterEtiquette(marqueur, nom);

            marqueursPatrimoine.push({
                marqueur,
                type,
                etat,
                nom,
                site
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
        
            const optionsVue = {
                padding: [30, 30],
                maxZoom: 12
            };
        
            map.fitBounds(limites, optionsVue);
        
            vueInitiale = {
                bounds: L.latLngBounds(limites),
                options: optionsVue
            };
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
