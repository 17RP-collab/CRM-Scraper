/* Zwei Karteikarten derselben Firma zusammenlegen. Reine Rechnung: was die bleibende Karte dazubekommt, und was als Notiz festgehalten wird. */
import { FELDER, zeige } from './formular.js';
import { mindestens, STUFEN } from './modell.js';
/* Welche Karte bleibt? Die mit dem meisten Verlauf, sonst die ältere */
export const haupt = (L) => [...L].sort((a, b) => b.eintraege.length - a.eintraege.length || (a.neuSeit || 9e15) - (b.neuSeit || 9e15))[0];
const eins = (a, b) => [...new Set([...(a || []), ...(b || [])])];
export function plan(h, n, now = Date.now()) {
  const meta = {}, anders = [], hm = h.m, nm = n.m;
  for (const f of FELDER) { const a = h.f[f.k], b = n.f[f.k]; if (!b || a === b) continue; if (!a) meta['d_' + f.k] = { w: b, ts: now }; else if (f.art === 'lang') meta['d_' + f.k] = { w: `${a}\n${b}`.slice(0, 4000), ts: now }; else if (String(a).toLowerCase() !== String(b).toLowerCase()) anders.push(`${f.lang}: ${zeige(f.k, b)}`); }
  for (const k of ['stern', 'hot', 'sperre', 'keinDoppel']) if (nm[k] && !hm[k]) meta[k] = nm[k];
  for (const k of ['stimmung', 'entscheider', 'quelle', 'seq', 'prio', 'anlaesse', 'geo']) if (nm[k] && !hm[k]) meta[k] = nm[k];
  for (const k of ['pause', 'antwort', 'einord']) if ((nm[k] || 0) > (hm[k] || 0)) meta[k] = nm[k];
  for (const k of ['ads', 'gads', 'pruef']) if (nm[k] && (!hm[k] || (nm[k].ts || 0) > (hm[k].ts || 0))) meta[k] = nm[k];
  for (const k of ['bedarf', 'check']) if (nm[k]) meta[k] = { ...nm[k], ...(hm[k] || {}) };
  if ((nm.tags || []).length) meta.tags = eins(hm.tags, nm.tags); if (nm.pin && nm.pin !== hm.pin) meta.pin = [hm.pin, nm.pin].filter(Boolean).join(' / ');
  for (const [k, v] of Object.entries(nm)) if (k.startsWith('dok_') && v) meta[k] = v;
  /* Google-Daten: die Lücken füllen, bei Sternen zählt der Eintrag mit mehr Bewertungen */
  const a = h.k, b = n.k, k = { ...ohneU(a) }; for (const f of ['placeId', 'lat', 'lng', 'zeiten', 'profil', 'kategorien', 'pruef', 'gelesen', 'cid']) { const leer = (x) => x == null || x === '' || (Array.isArray(x) && !x.length); if (leer(k[f]) && !leer(b[f])) k[f] = b[f]; }
  if ((+b.bewertungen || 0) > (+a.bewertungen || 0)) { k.sterne = b.sterne; k.bewertungen = b.bewertungen; } k.tel = eins(a.tel, b.tel); k.mail = eins(a.mail, b.mail); if (b.zuerst && (!a.zuerst || b.zuerst < a.zuerst)) k.zuerst = b.zuerst;
  if (b.quelle === 'Google Maps' && a.quelle !== 'Google Maps') { k.quelle = b.quelle; if (!meta.quelle && !hm.quelle && a.quelle) meta.quelle = a.quelle; }
  const s = h.eigeneStufe, t = n.eigeneStufe, weiter = STUFEN.some((x) => x[0] === t) && (s === 'neu' || (s !== 'kein' && mindestens(t, s)));
  return { kunde: k, meta, stufe: weiter ? t : s, notiz: `Zusammengeführt mit ${n.name}.${anders.length ? ` Andere Angaben dort: ${anders.join(', ')}.` : ''}` };
}
const ohneU = ({ u, ...r }) => r;
