/* Umkreis-Suche: Entfernung und Kartenausschnitte. Reine Rechnung, ohne Oberfläche. */
import { sprache } from './zeit.js';
export const RADIEN = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
const RAD = Math.PI / 180, KM = 111.32;
export const punktOk = (p) => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 85 && Math.abs(p.lng) <= 180;
export function entfernung(a, b) {
  const dLat = (b.lat - a.lat) * RAD, dLng = (b.lng - a.lng) * RAD, h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const radiusOk = (r) => Math.min(1000, Math.max(1, Math.round(+r || 0) || 1));
/* Google zeigt je Ausschnitt nur begrenzt viele Firmen. Ein großer Umkreis wird deshalb in Waben zerlegt.
 * Ringe um die Mitte: 0 = 1 Ausschnitt, 1 = 7, 2 = 19, 3 = 37, 4 = 61, 5 = 91 */
export const TIEFE = [['schnell', 'Schnell'], ['normal', 'Normal'], ['gruendlich', 'Gründlich']];
export function ringe(radius, tiefe) { const g = radius <= 5 ? 0 : radius <= 50 ? 1 : radius <= 200 ? 2 : 3; return { schnell: [0, 0, 1, 2], normal: [0, 1, 2, 3], gruendlich: [1, 2, 3, 5] }[tiefe in { schnell: 1, normal: 1, gruendlich: 1 } ? tiefe : 'normal'][g]; }
export function ausschnitte(mitte, radius, tiefe = 'normal') {
  const R = radiusOk(radius), k = ringe(R, tiefe); if (!k) return [{ lat: mitte.lat, lng: mitte.lng, r: R }];
  const s = R / (k * 0.8660254 + 0.2886751), c = (s / 1.7320508) * 1.08, L = [];
  for (let q = -k; q <= k; q++) for (let r = Math.max(-k, -q - k); r <= Math.min(k, -q + k); r++) {
    const x = s * (q + r / 2), y = s * 0.8660254 * r, d = Math.hypot(x, y); if (d - c >= R) continue;
    const lat = mitte.lat + y / KM; if (Math.abs(lat) > 84) continue; const lng = mitte.lng + x / (KM * Math.cos(lat * RAD));
    L.push({ lat: +lat.toFixed(5), lng: +(((lng + 540) % 360) - 180).toFixed(5), r: +c.toFixed(2), d });
  }
  return L.sort((a, b) => a.d - b.d).map(({ d, ...x }) => x);
}
/* Suchbegriffe: einer je Zeile oder mit Komma getrennt */
export const begriffe = (t) => [...new Map(String(t || '').split(/[\n,;]+/).map((x) => x.trim().replace(/\s+/g, ' ').slice(0, 80)).filter(Boolean).map((x) => [x.toLowerCase(), x])).values()].slice(0, 10);
export const kmText = (d) => (d < 10 ? d.toLocaleString(sprache.ort, { maximumFractionDigits: 1 }) : String(Math.round(d))) + ' km';
/* Mehrere Orte in einem Feld: „Köln, Bonn; 40210“. Eine Straße mit Hausnummer oder „Köln, Deutschland“ bleibt ein Ort. */
const KEIN_ORT = /^(deutschland|germany|österreich|oesterreich|austria|schweiz|switzerland|nrw|nordrhein-westfalen|bayern|hessen|sachsen|sachsen-anhalt|thüringen|niedersachsen|brandenburg|saarland|baden-württemberg|rheinland-pfalz|schleswig-holstein|mecklenburg-vorpommern)$/i;
export function orteAus(t) {
  const T = String(t || '').split(/[;\n]+/).flatMap((x) => { const K = x.split(',').map((y) => y.trim().replace(/\s+/g, ' ')).filter(Boolean); return K.length > 1 && (K.some((y) => KEIN_ORT.test(y)) || K.some((y) => /\d/.test(y) && !/^\d{4,5}( [^\d]+)?$/.test(y))) ? [K.join(', ')] : K; }).map((x) => x.trim().slice(0, 80)).filter(Boolean);
  const da = new Set(); return T.filter((x) => { const k = x.toLowerCase(); return !da.has(k) && da.add(k); }).slice(0, 30);
}
/* Entfernung zum nächsten Mittelpunkt */
export const naechste = (M, p) => Math.min(...(Array.isArray(M) ? M : [M]).map((m) => entfernung(m, p)));
