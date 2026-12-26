/* Vergleich mit Betrieben derselben Branche in der Nähe. Grundlage sind nur Firmen, die schon im CRM oder in den Treffern stehen. */
import { falte } from './text.js';
import { webMaengel } from './check.js';
const km = (a, b) => (a.lat != null && b.lat != null ? Math.hypot((a.lat - b.lat) * 111.32, (a.lng - b.lng) * 111.32 * Math.cos((a.lat * Math.PI) / 180)) : null);
const ein = (x) => ({ id: x.id, treffer: x.www !== undefined || x.wort !== undefined, name: x.firma || x.name || '', br: [x.branche, ...(((x.k || x).kategorien) || [])].filter(Boolean).map(falte), ort: x.ort || (x.adresse || {}).ort || '', lat: x.lat, lng: x.lng, sterne: +x.sterne || 0, bew: +x.bewertungen || 0, ads: x.ads && x.ads.status === 'ja' ? +x.ads.n || 1 : x.ads && x.ads.status === 'nein' ? 0 : null, web: !!x.web, pruef: x.pruef || (x.www || {}).pruef || null, zu: !!x.zu, sperre: !!x.sperre });
const mitte = (L) => { const S = [...L].sort((a, b) => a - b), n = S.length; return n ? (n % 2 ? S[(n - 1) / 2] : (S[n / 2 - 1] + S[n / 2]) / 2) : 0; };
/* null, wenn es weniger als drei vergleichbare Betriebe mit Bewertungen gibt */
export function vergleich(l, L, treffer = [], umkreis = 25) {
  const ich = ein(l), br = new Set(ich.br); if (!br.size) return null; const da = new Set([falte(ich.name)]), ids = new Set([ich.id]), N = [];
  for (const x of [...L, ...treffer]) { if (ids.has(x.id)) continue; const y = ein(x); if (y.zu || !y.sterne || !y.br.some((b) => br.has(b))) continue; const d = km(ich, y); if (d == null ? !ich.ort || falte(ich.ort) !== falte(y.ort) : d > umkreis) continue; const n = falte(y.name); if (da.has(n)) continue; da.add(n); ids.add(y.id); N.push({ ...y, km: d }); }
  if (N.length < 3) return null; const W = N.sort((a, b) => (a.km ?? 0) - (b.km ?? 0)).slice(0, 15), sterne = Math.round((W.reduce((s, x) => s + x.sterne, 0) / W.length) * 10) / 10, bew = Math.round(mitte(W.map((x) => x.bew))), geprueft = W.filter((x) => x.pruef);
  return { ich, n: W.length, sterne, bew, mehrBew: W.filter((x) => x.bew > ich.bew).length, besser: W.filter((x) => x.sterne > ich.sterne).length, ads: W.filter((x) => x.ads).length, adsBekannt: W.filter((x) => x.ads != null).length, webBesser: ich.pruef ? geprueft.filter((x) => webMaengel(x.pruef).length < webMaengel(ich.pruef).length).length : 0, webN: ich.pruef ? geprueft.length : 0, top: [...W].sort((a, b) => b.bew - a.bew).slice(0, 5) };
}
const z = (n, en) => n.toLocaleString(en ? 'en-GB' : 'de-DE');
/* Für die Nachricht an den Kunden: ohne Namen der anderen */
export function vergleichText(v, firma, en) {
  const i = v.ich; if (en) return `Comparable businesses near you have ${z(v.sterne, 1)} stars and ${z(v.bew, 1)} Google reviews on average. ${firma} has ${i.sterne ? `${z(i.sterne, 1)} stars and ${z(i.bew, 1)} reviews` : 'no reviews yet'}.`;
  return `Vergleichbare Betriebe in Ihrer Umgebung haben im Schnitt ${z(v.sterne)} Sterne und ${z(v.bew)} Google-Bewertungen. Bei ${firma} sind es ${i.sterne ? `${z(i.sterne)} Sterne und ${z(i.bew)} Bewertungen` : 'noch keine Bewertungen'}.`;
}
