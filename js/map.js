// ==========================================
// PATRIMOINE ISSKA - Carte interactive
// ==========================================

// Initialisation de la carte
const map = L.map("map").setView([46.8, 8.2], 8);

// Fonds Swisstopo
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

// Fond initial
fondNational.addTo(map);

// Sélecteur des fonds
L.control.layers({
    "Carte nationale": fondNational,
    "Vue aérienne": fondAerien,
    "Relief": fondRelief
}).addTo(map);

// ==========================================
// Symbologie
// ==========================================

// Couleur selon l'état des lieux
function couleurEtat(etat) {
    const couleurs = {
        "comblé": "#64748B",
        "inconnu": "#A1A1AA",
        "peu pollué": "#EAB308",
        "pollué": "#EA580C",
        "propre": "#16A34A",
        "très pollué": "#DC2626"
    };

    return couleurs[(etat || "").trim().toLowerCase()] || "#64748B";
}

// Forme selon le type d'objet
function symboleType(type) {
    const symboles = {
        "autre": "●",
        "carrière": "■",
        "cavité": "●",
        "combe dolline": "▲",
        "gallerie artificielle": "▬",
        "lapiaz": "◆",
        "mine et pou": "⬢"
    };

    return symboles[(type || "").trim().toLowerCase()] || "●";
}

// Icône Leaflet combinant couleur et symbole
function creerIcone(site) {
    const couleur = couleurEtat(site["Etat des lieux"]);
    const symbole = symboleType(site["Type d'objet"]);

    return L.divIcon({
        className: "patrimoine-marker",
        html: `
            <div style="
                width: 28px;
                height: 28px;
                display: flex;
                align-items: center;
                justify-content: center;
                color: ${couleur};
                font-size: 25px;
                font-weight: bold;
                text-shadow:
                    -1px -1px 0 white,
                    1px -1px 0 white,
                    -1px 1px 0 white,
                    1px 1px 0 white;
            ">${symbole}</div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
    });
}

// ==========================================
// Fenêtre d'information
// ==========================================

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

function creerPopup(site) {
    const champs = [
        ["Nom", site["Nom"]],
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

// ==========================================
// Chargement des données Baserow
// ==========================================

async function chargerPatrimoine() {
    try {
        const reponse = await fetch("./data/patrimoine.json");

        if (!reponse.ok) {
            throw new Error(`Erreur HTTP ${reponse.status}`);
        }

        const sites = await reponse.json();

        const marqueurs = [];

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

            const marqueur = L.marker(
                [latitude, longitude],
                { icon: creerIcone(site) }
            );

            marqueur.bindPopup(creerPopup(site));
            marqueur.addTo(map);

            marqueurs.push(marqueur);
        });

        if (marqueurs.length > 0) {
            const groupe = L.featureGroup(marqueurs);
            map.fitBounds(groupe.getBounds(), {
                padding: [30, 30],
                maxZoom: 13
            });
        }

        console.log(`${marqueurs.length} sites affichés sur la carte.`);

    } catch (erreur) {
        console.error("Erreur de chargement du patrimoine :", erreur);
        alert("Impossible de charger les données du patrimoine.");
    }
}

chargerPatrimoine();
