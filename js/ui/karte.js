/* Karte mit Umkreis und Treffern. Ein einziges Element, das beim Neuzeichnen der Seite erhalten bleibt. */
import { sprache } from '../kern/zeit.js';
let L = null, karte = null, box = null, kreis = null, punkte = null, klick = () => {}, da = '';
export async function karteLaden() { if (!L) { await import('../lib/leaflet/leaflet.js'); L = globalThis.leaflet || globalThis.L; } return L; }
function bauen() {
  box = document.createElement('div'); box.className = 'karte-box'; box.style.position = 'absolute'; karte = L.map(box, { preferCanvas: true, zoomControl: true, worldCopyJump: true, minZoom: 3 }).setView([51.2, 10.3], 5);
  karte.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener noreferrer">Leaflet</a>');
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>-Mitwirkende' }).addTo(karte);
  punkte = L.layerGroup().addTo(karte); karte.on('click', (e) => { const p = e.latlng.wrap(); klick({ lat: +p.lat.toFixed(5), lng: +p.lng.toFixed(5) }); });
}
export async function karteIn(host, beiKlick) { klick = beiKlick; await karteLaden(); if (!host.isConnected) return; if (!box) bauen(); if (box.parentElement !== host) host.replaceChildren(box); karte.invalidateSize({ animate: false }); }
export function umkreis(M, km) {
  if (!karte) return; const neu = M.map((p) => `${p.lat},${p.lng},${km}`).join(';'); if (neu === da) return; da = neu; if (kreis) { kreis.remove(); kreis = null; } if (!M.length) return;
  kreis = L.featureGroup(M.flatMap((p) => [L.circle([p.lat, p.lng], { radius: km * 1000, color: '#2563eb', weight: 2, dashArray: '6 5', fillOpacity: 0.07, interactive: false }), L.circleMarker([p.lat, p.lng], { radius: 5, color: '#fff', weight: 2, fillColor: '#dc2626', fillOpacity: 1, interactive: false })])).addTo(karte); karte.fitBounds(kreis.getBounds(), { animate: false, padding: [6, 6] });
}
/* Punkte: orange = schaltet Ads, blau = keine oder noch nicht geprüft. Der Name kommt als reiner Text in den Hinweis. */
export function treffer(T, beiWahl) {
  if (!karte) return; punkte.clearLayers();
  for (const t of T) if (t.lat != null) { const ads = t.ads && t.ads.status === 'ja', m = L.circleMarker([t.lat, t.lng], { radius: 6, color: '#fff', weight: 1.5, fillColor: ads ? '#d97706' : '#2563eb', fillOpacity: 0.95, bubblingMouseEvents: false }); m.bindTooltip(() => { const e = document.createElement('span'); e.textContent = `${t.name}${t.sterne ? `, ${t.sterne.toLocaleString(sprache.ort)} Sterne (${t.bewertungen})` : ''}${ads ? ', schaltet Ads' : ''}`; return e; }); m.on('click', () => beiWahl(t.id)); punkte.addLayer(m); }
}
/* Kunden auf der Karte. Der Ausschnitt springt nur, wenn sich die Auswahl ändert. */
let auswahl = null; export const ausschnittNeu = () => { auswahl = null; };
export function kundenPunkte(T) {
  if (!karte) return; punkte.clearLayers(); karte.closePopup(); for (const t of T) { const m = L.circleMarker([t.lat, t.lng], { radius: 7, color: '#fff', weight: 1.5, fillColor: t.farbe, fillOpacity: 0.95, bubblingMouseEvents: false }); m.bindTooltip(() => { const e = document.createElement('span'); e.textContent = t.name; return e; }); m.bindPopup(t.inhalt); punkte.addLayer(m); }
  const neu = T.map((t) => t.id).sort().join(); if (neu === auswahl) return; auswahl = neu; if (T.length) karte.fitBounds(L.latLngBounds(T.map((t) => [t.lat, t.lng])), { animate: false, padding: [28, 28], maxZoom: 13 });
}
