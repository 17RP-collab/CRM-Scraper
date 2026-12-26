import { telFrage, telTreffer, telImText, sauber } from './kontakt.js';
import { zu } from './modell.js';
import { eigene } from './formular.js';
import { falte, webKurz, instaName } from './text.js';
import { kern } from './ads.js';
export { falte };
/* Tippfehler-Abstand, vertauschte Nachbarn zählen als einer */
export function abstand(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let pp = [], p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], pp[j - 2] + 1); }
    pp = p; p = c;
  }
  return p[b.length];
}
const notizen = (l) => [l.pin, l.kommentar, ...l.eintraege.map((e) => e.t || '')];
export function treffer(l, q) {
  const f = falte(sauber(q).trim()); if (!f) return 1;
  const n = falte(l.name); if (n.startsWith(f) || n.split(/[\s-]+/).some((x) => x.startsWith(f))) return 5;
  if (f.split(/\s+/).every((w) => n.includes(w))) return 4;
  const pq = telFrage(q); if (pq) return telTreffer(l.tel, pq) || telTreffer(l.tel2, pq) ? 5 : notizen(l).some((t) => telImText(t, pq)) ? 2 : 0;
  if (falte(l.mail).includes(f) || falte(l.person).includes(f) || falte(l.branche).includes(f) || falte(`${l.f.plz} ${l.ort}`).includes(f) || falte(webKurz(l.web)).includes(f) || falte(instaName(l.f.instagram)).includes(f.replace(/^@/, '')) || l.tags.some((t) => falte(t).includes(f)) || falte(l.status).includes(f) || eigene().some((x) => l.f[x.k] && falte(l.f[x.k]).includes(f))) return 3;
  return f.length >= 3 && notizen(l).some((t) => falte(t).includes(f)) ? 2 : 0;
}
export const suche = (L, q) => L.map((l) => [treffer(l, q), l]).filter(([t]) => t).sort((a, b) => b[0] - a[0] || zu(a[1]) - zu(b[1]) || a[1].name.localeCompare(b[1].name, 'de')).map(([, l]) => l);
export function aehnlich(L, q) {
  const w = falte(q).split(/\s+/).filter((x) => x.length >= 3); if (!w.length || /\d/.test(q)) return [];
  const pkt = (l) => { const teile = falte(l.name).split(/[\s.-]+/).filter((x) => x.length >= 3); let s = 0; for (const x of w) { const max = x.length >= 6 ? 2 : 1, d = Math.min(9, ...teile.map((t) => abstand(x, t, max))); if (d > max) return 9; s += d; } return s; };
  return L.map((l) => [pkt(l), l]).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0]).slice(0, 5).map(([, l]) => l);
}
export function dubletten(L) {
  const g = {}; for (const l of L) for (const k of [l.tel && l.tel.length >= 8 && 't' + l.tel, l.mail && 'm' + l.mail.toLowerCase(), l.k && l.k.placeId && 'p' + l.k.placeId, l.web && (l.f.plz || l.ort) && `w${webKurz(l.web).toLowerCase()}|${l.f.plz || falte(l.ort)}`, l.firma && (l.f.plz || l.ort) && `f${kern(l.firma)}|${l.f.plz || falte(l.ort)}`].filter(Boolean)) (g[k] = g[k] || new Set()).add(l);
  const gesehen = new Set(); return Object.values(g).filter((s) => s.size > 1).map((s) => [...s]).filter((a) => { const k = a.map((l) => l.id).sort().join(); return !gesehen.has(k) && gesehen.add(k); });
}
