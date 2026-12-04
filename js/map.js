/* =====================================
   PATRIMOINE - ISSKA
   Initialisation de la carte Leaflet
   ===================================== */

// Centre initial de la carte : Suisse
const map = L.map("map", {
    center: [46.8, 8.2],
    zoom: 8,
    minZoom: 6,
    maxZoom: 18
});

// Adresse du service WMS Swisstopo
const swisstopoWMS = "https://wms.geo.admin.ch/";

// -------------------------------------
// 1. FONDS DE CARTE
// -------------------------------------

// Carte nationale en couleurs
const carteNationale = L.tileLayer.wms(swisstopoWMS, {
    layers: "ch.swisstopo.pixelkarte-farbe",
    format: "image/png",
    transparent: false,
    version: "1.3.0",
    attribution: "© swisstopo"
});

// Vue aérienne SWISSIMAGE
const vueAerienne = L.tileLayer.wms(swisstopoWMS, {
    layers: "ch.swisstopo.swissimage",
    format: "image/jpeg",
    transparent: false,
    version: "1.3.0",
    attribution: "© swisstopo"
});

// Estompage du relief swissALTI3D
const relief = L.tileLayer.wms(swisstopoWMS, {
    layers: "ch.swisstopo.swissalti3d-reliefschattierung",
    format: "image/png",
    transparent: false,
    version: "1.3.0",
    attribution: "© swisstopo"
});

// -------------------------------------
// 2. AFFICHAGE INITIAL
// -------------------------------------

// La carte nationale est affichée au démarrage
carteNationale.addTo(map);

// -------------------------------------
// 3. CONTROLE DES FONDS DE CARTE
// -------------------------------------

const fondsDeCarte = {
    "Carte nationale": carteNationale,
    "Vue aérienne": vueAerienne,
    "Relief swissALTI3D": relief
};

L.control.layers(
    fondsDeCarte,
    null,
    {
        collapsed: false,
        position: "topright"
    }
).addTo(map);

// -------------------------------------
// 4. ECHELLE CARTOGRAPHIQUE
// -------------------------------------

L.control.scale({
    position: "bottomleft",
    metric: true,
    imperial: false
}).addTo(map);

// -------------------------------------
// 5. INFORMATION DE DEMARRAGE
// -------------------------------------

console.log("Carte Patrimoine ISSKA initialisée.");
