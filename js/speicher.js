/* Speicher auf dem Gerät: IndexedDB, jede Sammlung einzeln verschlüsselt */
import { SAMMLUNGEN, leer, zusammen } from './kern/modell.js';
import { zufall, schluessel, zuJson, aufJson, zu, auf, einpacken, auspacken } from './krypto.js';
import { bioAnlegen, bioOeffnen } from './bio.js';
const NAME = 'lead-cockpit-crm'; /* bleibt so, sonst wären die Daten älterer Versionen weg */ let db, roh = null, key = null;
export const lokal = { get: (k, v = null) => { try { const x = localStorage.getItem('lcc.' + k); return x == null ? v : JSON.parse(x); } catch { return v; } }, set: (k, v) => { try { v == null ? localStorage.removeItem('lcc.' + k) : localStorage.setItem('lcc.' + k, JSON.stringify(v)); } catch { /* voll oder gesperrt */ } } };
const auftrag = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function oeffne() {
  if (db) return db; const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('dok', { keyPath: 'id' }).createIndex('k', 'k'); };
  db = await auftrag(r); db.onversionchange = () => { db.close(); db = null; }; db.onclose = () => { db = null; }; return db;
}
const lies = async (s, k) => auftrag((await oeffne()).transaction(s).objectStore(s).get(k));
async function schreibe(s, paare, loeschen = []) { const t = (await oeffne()).transaction(s, 'readwrite'), st = t.objectStore(s); for (const [k, v] of paare) k == null ? st.put(v) : st.put(v, k); for (const k of loeschen) st.delete(k); return new Promise((ok, no) => { t.oncomplete = ok; t.onerror = () => no(t.error); t.onabort = () => no(t.error || new Error('Speichern abgebrochen')); }); }

export async function start() {
  const p = await lies('kv', 'schluessel'); if (p && p.art === 'pin') return 'gesperrt';
  if (p) roh = p.roh; else { roh = zufall(32); await schreibe('kv', [['schluessel', { art: 'offen', roh }]]); }
  key = await schluessel(roh); return p ? 'offen' : 'neu';
}
export async function entsperren(pin) { const p = await lies('kv', 'schluessel'); const r = await auspacken(p, pin); if (!r) return false; roh = r; key = await schluessel(roh); return true; }
export async function pinSetzen(pin) { await schreibe('kv', [['schluessel', pin ? await einpacken(roh, pin) : { art: 'offen', roh }]], pin ? [] : ['bio']); }
/* Fingerabdruck oder Gesicht: nur zusätzlich zur PIN, nie allein */
export const bioDa = async () => { try { return !!(await lies('kv', 'bio')); } catch { return false; } };
export async function bioEin() { const p = await lies('kv', 'schluessel'); if (!roh || !p || p.art !== 'pin') throw new Error('Leg zuerst eine PIN fest.'); await schreibe('kv', [['bio', await bioAnlegen(roh)]]); }
export const bioAus = () => schreibe('kv', [], ['bio']);
export async function bioEntsperren() { const p = await lies('kv', 'bio'); if (!p) throw new Error('Das hat nicht geklappt. Nimm deine PIN.'); roh = await bioOeffnen(p); key = await schluessel(roh); return true; }
export const pinStimmt = async (pin) => !!(await auspacken(await lies('kv', 'schluessel'), pin));
export async function laden() { const S = leer(); for (const s of SAMMLUNGEN) { const p = await lies('kv', 's:' + s); if (p) S[s] = await aufJson(key, p); } return S; }
/* Zweiter Tab offen: erst mit dem gespeicherten Stand zusammenführen, dann schreiben */
export function sichern(S, welche) {
  const los = async () => {
    const alt = leer(); for (const s of welche) { const p = await lies('kv', 's:' + s); if (p) alt[s] = await aufJson(key, p); }
    zusammen(S, alt); const paare = []; for (const s of welche) paare.push(['s:' + s, await zuJson(key, S[s])]); await schreibe('kv', paare);
  };
  return navigator.locks ? navigator.locks.request('lcc-speicher', los) : los();
}
/* einfache Werte, zum Beispiel der gewählte Ordner für die Sicherung */
export const kv = { get: (k) => lies('kv', 'w:' + k), set: (k, v) => (v == null ? schreibe('kv', [], ['w:' + k]) : schreibe('kv', [['w:' + k, v]])) };
/* geheime Werte wie der Abgleich-Schlüssel, ebenfalls verschlüsselt */
export const geheim = { get: async (k) => { const p = await lies('kv', 'g:' + k); return p ? aufJson(key, p) : null; }, set: async (k, v) => (v == null ? schreibe('kv', [], ['g:' + k]) : schreibe('kv', [['g:' + k, await zuJson(key, v)]])),
  /* mehrere Werte in einem Schritt: entweder alle oder keiner */
  setzeAlle: async (o) => { const P = [], w = []; for (const [k, v] of Object.entries(o)) if (v == null) w.push('g:' + k); else P.push(['g:' + k, await zuJson(key, v)]); return schreibe('kv', P, w); },
  beiseite: async (k) => { const p = await lies('kv', 'g:' + k); if (p) await schreibe('kv', [['g:' + k + '-alt', p]], ['g:' + k]); } };
export async function dokDazu(k, datei, id = Date.now().toString(36) + '-' + crypto.randomUUID().slice(0, 8)) { const inhalt = await zu(key, new Uint8Array(await datei.arrayBuffer())), kopf = await zuJson(key, { name: datei.name, typ: datei.type, groesse: datei.size }); await schreibe('dok', [[null, { id, k, ts: Date.now(), kopf, inhalt }]]); return id; }
export async function doks(k) { const a = await auftrag((await oeffne()).transaction('dok').objectStore('dok').index('k').getAll(k)); return Promise.all(a.map(async (d) => ({ id: d.id, ts: d.ts, ...(await aufJson(key, d.kopf)) }))); }
export async function dokLesen(id) { const d = await lies('dok', id); if (!d) return null; const h = await aufJson(key, d.kopf); return new File([await auf(key, d.inhalt)], h.name, { type: h.typ }); }
export const dokWeg = (id) => schreibe('dok', [], [id]);
export async function allesLoeschen() { if (db) { db.close(); db = null; } await new Promise((ok, no) => { const r = indexedDB.deleteDatabase(NAME); r.onsuccess = ok; r.onerror = () => no(r.error); r.onblocked = () => no(new Error('Schließ zuerst die anderen Fenster vom CRM Scraper.')); }); for (const k of Object.keys(localStorage)) if (k.startsWith('lcc.')) localStorage.removeItem(k); }
