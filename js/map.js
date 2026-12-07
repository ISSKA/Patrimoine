/* ==========================================
   PATRIMOINE ISSKA - CARTE INTERACTIVE
   ========================================== */

// ------------------------------------------
// 1. Initialisation
// ------------------------------------------

const map = L.map("map").setView([46.8, 8.2], 8);

// ------------------------------------------
// 2. Fonds Swisstopo
// ------------------------------------------

const fondNational = L.tileLayer.wms("https://wms.geo.admin.ch/", {
    layers: "ch.swisstopo.pixelkarte-farbe",
    format: "image/png",
    transparent: true,
    attribution: "© swisstopo"
});

const fondAerien = L.tileLayer.wms("https://wms.geo.admin.ch/", {
    layers: "ch.swisstopo.swissimage",
    format: "image/png",
    transparent: true,
    attribution: "© swisstopo"
});

const fondRelief = L.tileLayer.wms("https://wms.geo.admin.ch/", {
    layers: "ch.swisstopo.swissalti3d-reliefschattierung",
    format: "image/png",
    transparent: true,
    attribution: "© swisstopo"
});

fondNational.addTo(map);

// Le sélecteur des fonds est ajouté en premier.
// Le panneau des filtres sera donc placé juste en dessous.
L.control.layers({
    "Carte nationale": fondNational,
    "Vue aérienne": fondAerien,
    "Relief": fondRelief
}, null, {
    collapsed: false
}).addTo(map);


// ------------------------------------------
// 3. Catégories et symbologie
// ------------------------------------------

const typesObjets = [
    "Autre",
    "Carrière",
    "Cavité",
    "Combe",
    "Doline",
    "Galerie artificielle",
    "Lapiaz",
    "Mine",
    "Combe / doline"
];

const etatsLieux = [
    "Comblé",
    "Inconnu",
    "Peu pollué",
    "Pollué",
    "Propre",
    "Très pollué"
];

// Couleurs selon l'état des lieux
const couleursEtat = {
    "Comblé": "#795548",
    "Inconnu": "#64748B",
    "Peu pollué": "#E5C229",
    "Pollué": "#EA8615",
    "Propre": "#279653",
    "Très pollué": "#C62828"
};

// Symboles selon le type d'objet
const symbolesType = {
    "Autre": "●",
    "Carrière": "■",
    "Cavité": "◉",
    "Combe": "∪",
    "Doline": "⊙",
    "Galerie artificielle": "═",
    "Lapiaz": "╱",
    "Mine": "⚒",
};


// ------------------------------------------
// 4. Normalisation des valeurs Baserow
// ------------------------------------------

function normaliser(texte) {
    return String(texte || "")
        .trim()
        .toLocaleLowerCase("fr")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

function determinerType(valeur) {
    const type = normaliser(valeur);

    if (type.includes("carriere")) return "Carrière";
    if (type.includes("cavite")) return "Cavité";
    if (type.includes("galerie")) return "Galerie artificielle";
    if (type.includes("lapiaz")) return "Lapiaz";
    if (type.includes("mine")) return "Mine";
    if (type.includes("doline") && type.includes("combe")) {
        return "Combe / doline";
    }
    if (type.includes("doline")) return "Doline";
    if (type.includes("combe")) return "Combe";

    return "Autre";
}

function determinerEtat(valeur) {
    const etat = normaliser(valeur);

    if (etat === "comble") return "Comblé";
    if (etat === "inconnu") return "Inconnu";
    if (etat === "peu pollue") return "Peu pollué";
    if (etat === "pollue") return "Pollué";
    if (etat === "propre") return "Propre";
    if (etat === "tres pollue") return "Très pollué";

    return "Inconnu";
}


// ------------------------------------------
// 5. Création des marqueurs
// ------------------------------------------

function creerIcone(site) {
    const type = determinerType(site["Type d'objet"]);
    const etat = determinerEtat(site["Etat des lieux"]);

    const symbole = symbolesType[type] || "●";
    const couleur = couleursEtat[etat] || couleursEtat["Inconnu"];

    return L.divIcon({
        className: "patrimoine-marker",
        html: `
            <span class="patrimoine-symbole"
                  style="color:${couleur}">
                ${symbole}
            </span>
        `,
        iconSize: [26, 30],
        iconAnchor: [13, 15]
    });
}


// ------------------------------------------
// 6. Sécurisation des informations affichées
// ------------------------------------------

function echapperHTML(valeur) {
    return String(valeur ?? "Non renseigné").replace(
        /[&<>"']/g,
        caractere => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[caractere]
    );
}


// ------------------------------------------
// 7. Fenêtre d'information au clic
// ------------------------------------------

function creerPopup(site) {
    const champs = [
        ["No fiche", site["No fiche"]],
        ["Type d'objet", site["Type d'objet"]],
        ["État des lieux", site["Etat des lieux"]],
        ["Commune", site["Commune nom"]],
        ["Canton", site["Canton"]],
        ["Altitude", site["z"] ? `${site["z"]} m` : null],
        ["X MN95", site["X MN95"]],
        ["Y MN95", site["Y MN95"]]
    ];

    return `
        <div class="patrimoine-popup">
            <h3>${echapperHTML(site["Nom"])}</h3>
            <table>
                ${champs.map(([nom, valeur]) => `
                    <tr>
                        <th>${echapperHTML(nom)}</th>
                        <td>${echapperHTML(valeur)}</td>
                    </tr>
                `).join("")}
            </table>
        </div>
    `;
}


// ------------------------------------------
// 8. Étiquette permanente avec le nom
// ------------------------------------------

function ajouterEtiquette(marqueur, nom) {
    const etiquette = document.createElement("span");

    // textContent évite d'interpréter le nom comme du HTML
    etiquette.textContent = nom || "Site sans nom";

    marqueur.bindTooltip(etiquette, {
        permanent: true,
        direction: "right",
        offset: [9, 0],
        opacity: 0.95,
        className: "patrimoine-etiquette"
    });
}


// ------------------------------------------
// 9. Gestion des filtres
// ------------------------------------------

const typesSelectionnes = new Set(typesObjets);
const etatsSelectionnes = new Set(etatsLieux);

const marqueursPatrimoine = [];

function appliquerFiltres() {
    marqueursPatrimoine.forEach(element => {
        const typeVisible = typesSelectionnes.has(element.type);
        const etatVisible = etatsSelectionnes.has(element.etat);

        if (typeVisible && etatVisible) {
            if (!map.hasLayer(element.marqueur)) {
                element.marqueur.addTo(map);
            }
        } else {
            if (map.hasLayer(element.marqueur)) {
                map.removeLayer(element.marqueur);
            }
        }
    });
}


// ------------------------------------------
// 10. Panneau de filtres personnalisé
// ------------------------------------------

const filtreControl = L.control({
    position: "topright"
});

filtreControl.onAdd = function () {
    const container = L.DomUtil.create(
        "div",
        "leaflet-control patrimoine-filtres"
    );

    container.innerHTML = `
        <div class="patrimoine-filtres-titre">
            <strong>Filtrer les sites</strong>
            <button type="button"
                    class="patrimoine-filtres-toggle"
                    aria-expanded="true"
                    title="Afficher ou masquer les filtres">
                −
            </button>
        </div>

        <div class="patrimoine-filtres-contenu">

            <fieldset>
                <legend>Type d'objet</legend>
                <div class="patrimoine-actions">
                    <button type="button" data-action="types-all">
                        Tout
                    </button>
                    <button type="button" data-action="types-none">
                        Aucun
                    </button>
                </div>
                <div id="filtres-types"></div>
            </fieldset>

            <fieldset>
                <legend>État des lieux</legend>
                <div class="patrimoine-actions">
                    <button type="button" data-action="etats-all">
                        Tout
                    </button>
                    <button type="button" data-action="etats-none">
                        Aucun
                    </button>
                </div>
                <div id="filtres-etats"></div>
            </fieldset>

        </div>
    `;

    // Empêcher les clics et mouvements dans le panneau
    // de commander la carte.
    L.DomEvent.disableClickPropagation(container);
    L.DomEvent.disableScrollPropagation(container);

    const zoneTypes = container.querySelector("#filtres-types");
    const zoneEtats = container.querySelector("#filtres-etats");

    function creerCases(valeurs, groupe, zone) {
        valeurs.forEach((valeur, index) => {
            const id = `${groupe}-${index}`;
            const ligne = document.createElement("label");
            ligne.className = "patrimoine-filtre-ligne";

            const caseACocher = document.createElement("input");
            caseACocher.type = "checkbox";
            caseACocher.id = id;
            caseACocher.checked = true;
            caseACocher.dataset.groupe = groupe;
            caseACocher.dataset.valeur = valeur;

            const texte = document.createElement("span");
            texte.textContent = valeur;

            ligne.appendChild(caseACocher);
            ligne.appendChild(texte);
            zone.appendChild(ligne);

            caseACocher.addEventListener("change", () => {
                const selection = groupe === "type"
                    ? typesSelectionnes
                    : etatsSelectionnes;

                if (caseACocher.checked) {
                    selection.add(valeur);
                } else {
                    selection.delete(valeur);
                }

                appliquerFiltres();
            });
        });
    }

    creerCases(typesObjets, "type", zoneTypes);
    creerCases(etatsLieux, "etat", zoneEtats);

    // Boutons Tout / Aucun
    container.querySelectorAll("[data-action]").forEach(bouton => {
        bouton.addEventListener("click", () => {
            const action = bouton.dataset.action;

            const estType = action.startsWith("types");
            const selection = estType
                ? typesSelectionnes
                : etatsSelectionnes;

            const groupe = estType ? "type" : "etat";
            const zone = estType ? zoneTypes : zoneEtats;

            if (action.endsWith("all")) {
                (estType ? typesObjets : etatsLieux)
                    .forEach(valeur => selection.add(valeur));
            } else {
                selection.clear();
            }

            zone.querySelectorAll("input").forEach(input => {
                input.checked = selection.has(input.dataset.valeur);
            });

            appliquerFiltres();
        });
    });

    // Réduire / développer le panneau
    const boutonToggle = container.querySelector(
        ".patrimoine-filtres-toggle"
    );

    const contenu = container.querySelector(
        ".patrimoine-filtres-contenu"
    );

    boutonToggle.addEventListener("click", () => {
        const ouvert = contenu.hidden;

        contenu.hidden = !ouvert;
        boutonToggle.textContent = ouvert ? "−" : "+";
        boutonToggle.setAttribute("aria-expanded", String(ouvert));
    });

    return container;
};

filtreControl.addTo(map);


// ------------------------------------------
// 11. Chargement du fichier JSON
// ------------------------------------------

async function chargerPatrimoine() {
    try {
        const reponse = await fetch("./data/patrimoine.json");

        if (!reponse.ok) {
            throw new Error(`Erreur HTTP ${reponse.status}`);
        }

        const sites = await reponse.json();

        sites.forEach(site => {
            const latitude = Number(site.latitude);
            const longitude = Number(site.longitude);

            if (
                !Number.isFinite(latitude) ||
                !Number.isFinite(longitude) ||
                latitude < 45 ||
                latitude > 48 ||
                longitude < 5 ||
                longitude > 11
            ) {
                return;
            }

            const type = determinerType(site["Type d'objet"]);
            const etat = determinerEtat(site["Etat des lieux"]);

            const marqueur = L.marker(
                [latitude, longitude],
                { icon: creerIcone(site) }
            );

            marqueur.bindPopup(creerPopup(site));

            ajouterEtiquette(marqueur, site["Nom"]);

            marqueursPatrimoine.push({
                marqueur,
                type,
                etat
            });

            marqueur.addTo(map);
        });

        if (marqueursPatrimoine.length > 0) {
            const groupe = L.featureGroup(
                marqueursPatrimoine.map(item => item.marqueur)
            );

            map.fitBounds(groupe.getBounds(), {
                padding: [30, 30],
                maxZoom: 13
            });
        }

        console.log(
            `${marqueursPatrimoine.length} sites affichés sur la carte.`
        );

    } catch (erreur) {
        console.error(
            "Erreur de chargement du patrimoine :",
            erreur
        );

        alert("Impossible de charger les données du patrimoine.");
    }
}

chargerPatrimoine();
