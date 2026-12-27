/* Ablauf für Interamt: je Ort erst prüfen, wie viele neue Stellen es gibt, dann auf Klick so viele holen, wie gewünscht. Gelesen wird im Add-on. */
import { listeSauber, stelleSauber, standSauber, frisch, doppelt, wunschOk, kmOk, sortOk, sortiert, STELLEN_MAX, ORTE_MAX, kundeAusStelle, stelleText } from './kern/stellen.js';
import { crmIndex } from './kern/treffer.js';
import { neueId } from './kern/modell.js';
import { tagKey } from './kern/zeit.js';
import * as Sp from './speicher.js';
import { auftrag, GRUND, scLaeuft, schlossHolen, schlossFrei, anAddon } from './scraper.js';
import { A, haken, setze, tu, toast, mehrz, handy } from './ui/app.js';

const warte = (ms) => new Promise((r) => setTimeout(r, ms)), zufall = (a, b) => a + Math.random() * (b - a), SEHMAX = 60000;
/* Pause zwischen zwei Seiten, damit Interamt nicht belastet wird */
export const PAUSE = [2500, 5000];
/* Im Übungsmodus eine eigene, leere Liste, die nie gespeichert wird */
const uebung = standSauber(null); export const stellen = () => (A.uebung ? uebung : (A.st = A.st || standSauber(null)));
/* In der gewählten Reihenfolge, damit bei einer kleinen Wunschanzahl die richtigen zuerst kommen */
export const neue = (o) => sortiert(frisch(o.liste, stellen().gesehen), stellen().sort, tagKey());
const zeig = () => haken.stellen && haken.stellen();

/* ---------- Speichern: verschlüsselt auf dem Gerät ---------- */
let da = null; export const stellenLaden = () => (da = da || Sp.geheim.get('stellen').then((x) => { A.st = standSauber(x); }));
/* Hat ein anderes Fenster inzwischen gespeichert, gilt dessen Stand. Schreiben darf nur, wer vorher frisch gelesen hat. */
const sperre = (f) => (navigator.locks ? navigator.locks.request('lcc-stellen', f) : f());
async function aendern(fn) {
  await stellenLaden(); if (A.uebung) return fn(stellen());
  return sperre(async () => { A.st = standSauber(await Sp.geheim.get('stellen')); const r = fn(A.st), K = Object.keys(A.st.gesehen); if (K.length > SEHMAX) for (const k of K.sort((a, b) => A.st.gesehen[a] - A.st.gesehen[b]).slice(0, K.length - SEHMAX)) if (!A.st.T[k]) delete A.st.gesehen[k]; await Sp.geheim.set('stellen', A.st); return r; });
}
export const stellenNeu = async () => { if (A.uebung || A.stLauf) return; try { A.st = standSauber(await Sp.geheim.get('stellen')); zeig(); } catch { /* bleibt, wie es ist */ } };
const ortVon = (id) => stellen().orte.find((o) => o.id === id);

export async function ortDazu(ort, q, km) {
  ort = String(ort || '').replace(/\s+/g, ' ').trim().slice(0, 80); q = String(q || '').replace(/\s+/g, ' ').trim().slice(0, 80); if (!ort) throw new Error('Gib einen Ort ein.'); const gl = (o) => `${o.ort}|${o.q}|${o.km}`.toLowerCase(); km = kmOk(km);
  const r = await aendern((s) => { if (s.orte.some((o) => gl(o) === gl({ ort, q, km }))) return 'da'; if (s.orte.length >= ORTE_MAX) return 'voll'; s.orte.unshift({ id: neueId(), ort, q, km, plz: '', ts: 0, n: 0, mehr: false, liste: [], wunsch: 10 }); return ''; }); zeig(); if (r === 'da') throw new Error('Diesen Ort gibt es schon in der Liste.'); if (r === 'voll') throw new Error(`Höchstens ${ORTE_MAX} Orte. Lösch zuerst einen.`);
}
/* Geholte Stellen und ihre Nummern bleiben, damit nichts doppelt kommt, wenn der Ort wieder dazukommt */
export const ortWeg = (id) => aendern((s) => { s.orte = s.orte.filter((o) => o.id !== id); }).then(zeig);
export const wunschSetzen = (id, v) => aendern((s) => { const o = s.orte.find((x) => x.id === id); if (o) o.wunsch = wunschOk(v); });
export const sortSetzen = (v) => aendern((s) => { s.sort = sortOk(v); }).then(zeig);
export const stellenWeg = (ids) => aendern((s) => { for (const id of ids) delete s.T[id]; }).then(zeig);

/* ---------- Lauf ---------- */
async function beginn(id, art) {
  if (A.uebung) throw new Error('Im Übungsmodus wird nichts geöffnet.'); if (handy() || !A.addon) throw new Error('Dafür brauchst du das Add-on in Chrome am Mac.'); if (scLaeuft()) throw new Error('Der Scraper läuft gerade. Warte, bis er fertig ist.');
  const x = (A.stLauf = { id, art, i: 0, n: 0 }); if (!(await schlossHolen())) { if (A.stLauf === x) A.stLauf = null; throw new Error('Der Scraper läuft schon in einem anderen Fenster der App.'); } await stellenLaden(); zeig(); return x;
}
const ende = (x) => { if (A.stLauf !== x) return; A.stLauf = null; anAddon({ art: 'fertigAlles' }); schlossFrei(); };
const lebt = (x) => A.stLauf === x;

/* Schritt 1: nur nachsehen, wie viele neue es gibt. Geholt wird dabei noch nichts. */
export async function ortPruefen(id) {
  const o = ortVon(id); if (!o) return; const x = await beginn(id, 'liste'), L = new Map();
  try {
    const r = await auftrag({ art: 'stellen', modus: 'liste', ort: o.ort, q: o.q, km: o.km }, (T) => { for (const t of listeSauber(T)) if (!L.has(t.id)) L.set(t.id, t); x.n = L.size; if (lebt(x)) zeig(); }); if (!lebt(x)) return;
    if (!r.ok) throw new Error(ST_GRUND[r.grund] || GRUND[r.grund] || GRUND.netz);
    const n = await aendern((s) => { const y = s.orte.find((z) => z.id === id); if (!y) return 0; const F = frisch([...L.values()], s.gesehen); Object.assign(y, { ts: Date.now(), n: Math.max(L.size, Math.min(1e6, Math.round(+(r.erg || {}).gesamt) || 0)), plz: /^\d{5}$/.test((r.erg || {}).plz) ? r.erg.plz : '', mehr: !!(r.erg || {}).mehr, liste: F }); return F.length; });
    toast(n ? `${o.ort}: ${mehrz(n, 'neue Stelle', 'neue Stellen')}` : `${o.ort}: keine neuen Stellen`, [], 6000);
  } finally { ende(x); zeig(); }
}
const ST_GRUND = { ort: 'Interamt kennt diesen Ort nicht. Prüf die Schreibweise oder nimm die Postleitzahl.', format: 'Interamt ließ sich nicht lesen. Vielleicht hat sich dort etwas geändert.' };
/* Schritt 2: so viele neue Stellen holen, wie gewünscht. Doppelte und verschwundene zählen nicht mit, dafür kommt die nächste dran. */
export async function ortHolen(id, wunsch) {
  const o = ortVon(id); if (!o) return; const x = await beginn(id, 'holen'); x.soll = wunschOk(wunsch); let dop = 0, weg = 0, fehl = 0, text = ''; const dran = new Set();
  try {
    await wunschSetzen(id, x.soll);
    while (lebt(x) && x.i < x.soll) {
      const y = ortVon(id), z = y && neue(y).find((t) => !dran.has(t.id)); if (!z) break; dran.add(z.id); if (Object.keys(stellen().T).length >= STELLEN_MAX) { text = `Bei ${STELLEN_MAX} Stellen ist Schluss. Lösch zuerst alte.`; break; }
      if (dran.size > 1) await warte(zufall(...PAUSE)); if (!lebt(x)) break;
      const r = await auftrag({ art: 'stellen', modus: 'detail', id: z.id }); if (!lebt(x)) break;
      if (r.ok && (r.erg || {}).weg) { weg++; fehl = 0; await aendern((s) => { s.gesehen[z.id] = Date.now(); }); zeig(); continue; }
      const t = r.ok && stelleSauber(r.erg, z); if (!t) { if (['zu', 'alt'].includes(r.grund) || ++fehl >= 3) throw new Error(ST_GRUND[r.grund] || GRUND[r.grund] || GRUND.netz); continue; } fehl = 0;
      const d = await aendern((s) => { s.gesehen[t.id] = Date.now(); if (doppelt(t, s.T)) return true; s.T[t.id] = { ...t, von: id }; return false; }); if (d) dop++; else x.i++; zeig();
    }
    if (lebt(x)) toast(text || [x.i ? `${mehrz(x.i, 'Stelle', 'Stellen')} geholt` : 'Keine neue Stelle geholt', x.i < x.soll && 'mehr neue gibt es gerade nicht', dop && `${dop} doppelt und nicht mitgezählt`, weg && `${weg} nicht mehr online`].filter(Boolean).join(', '), [], 7000);
  } finally { ende(x); zeig(); }
}

/* ---------- Ins CRM ---------- */
export function stellenUebernehmen(ids) {
  const im = crmIndex(A.L), je = new Map(), n = { neu: 0, da: 0, sperre: 0 }, jetzt = Date.now();
  tu(() => { for (const id of ids) { const t = stellen().T[id]; if (!t) continue; const k = kundeAusStelle(t, jetzt), name = k.firma.toLowerCase(), alt = im({ id: k.id, name: k.firma, tel: '', web: k.web, adresse: k.adresse }); if (alt && alt.sperre) { n.sperre++; continue; } let ziel = alt ? alt.id : je.get(name); if (ziel) n.da++; else { setze('kunden', k); ziel = k.id; je.set(name, ziel); n.neu++; }
    const eid = 'st_' + t.id; if (!A.S.eintraege[eid] || A.S.eintraege[eid].x) setze('eintraege', { id: eid, k: ziel, typ: 'notiz', t: stelleText(t), ts: jetzt }); } },
    () => [n.neu && `${mehrz(n.neu, 'Behörde', 'Behörden')} übernommen`, n.da && `${n.da} zu vorhandenen Kunden notiert`, n.sperre && `${n.sperre} auf der Sperrliste`].filter(Boolean).join(', ') || 'Nichts ausgewählt');
  return n;
}
