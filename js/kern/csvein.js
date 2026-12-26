/* Eigene Listen einlesen: Zeichensatz und Trennzeichen erkennen, Spalten zuordnen, Werte prüfen */
import { eingabe, eigene } from './formular.js';
import { falte } from './text.js';
import { schluessel } from './treffer.js';
export const entschluessle = (u8) => { if (u8[0] === 0xff && u8[1] === 0xfe) return new TextDecoder('utf-16le').decode(u8); try { return new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch { return new TextDecoder('windows-1252').decode(u8); } };
export function zeilen(text, max = 20001) {
  const t = String(text).replace(/^\ufeff/, '').replace(/^sep=(.)\r?\n/i, ''), kopf = t.slice(0, 5000).split(/\r?\n/)[0].replace(/"[^"]*"/g, ''), tr = [';', '\t', ',', '|'].map((c) => [kopf.split(c).length, c]).sort((a, b) => b[0] - a[0])[0][1], L = []; let z = [], f = '', q = false;
  const ende = () => { z.push(f.trim().replace(/^'(?=[=+\-@])/, '')); f = ''; }, neu = () => { ende(); if (z.some(Boolean)) L.push(z); z = []; };
  for (let i = 0; i < t.length && L.length < max; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; } else if (c === '"' && !f.trim()) { q = true; f = ''; } else if (c === tr) ende(); else if (c === '\n') neu(); else if (c !== '\r') f += c; }
  if (L.length < max && (f || z.length)) neu(); return L;
}
export const spalten = () => [...SPALTEN, ...eigene().map((f) => f.k)];
export const SPALTEN = ['firma', 'branche', 'anrede', 'vor', 'nach', 'rolle', 'tel', 'handy', 'mail', 'web', 'str', 'plz', 'ort', 'facebook', 'instagram', 'linkedin', 'leistung', 'wert', 'hinter'];
const WORT = { firma: ['firma', 'unternehmen', 'firmenname', 'company', 'name', 'betrieb', 'organisation', 'title'], branche: ['branche', 'kategorie', 'category', 'gewerbe', 'industry'], anrede: ['anrede', 'salutation'], vor: ['vorname', 'first name', 'firstname'], nach: ['nachname', 'last name', 'lastname', 'familienname', 'ansprechpartner'], rolle: ['position', 'rolle', 'funktion', 'job title'], tel: ['telefon', 'tel', 'telefonnummer', 'festnetz', 'phone', 'rufnummer', 'nummer'], handy: ['handy', 'mobil', 'mobile', 'mobiltelefon', 'mobilnummer'], mail: ['e mail', 'email', 'mail', 'e mail adresse', 'mailadresse'], web: ['website', 'webseite', 'web', 'homepage', 'url', 'internet'], str: ['strasse', 'strasse und hausnummer', 'adresse', 'anschrift', 'street', 'address'], plz: ['plz', 'postleitzahl', 'zip', 'postal code'], ort: ['ort', 'stadt', 'city'], facebook: ['facebook'], instagram: ['instagram'], linkedin: ['linkedin'], leistung: ['leistung', 'produkt', 'produkt oder leistung', 'service', 'product or service'], wert: ['wert', 'deal wert', 'deal wert €', 'umsatz', 'deal value'], hinter: ['notiz', 'notizen', 'bemerkung', 'kommentar', 'hintergrund', 'info', 'note', 'notes'] };
const rein = (s) => falte(s).replace(/[^a-z0-9€]+/g, ' ').trim();
/* Welche Spalte ist was? Erst genau, dann als Wortanfang. Jedes Feld nur einmal. */
export function zuordnen(kopf) { const r = kopf.map(() => ''), da = new Set(), K = kopf.map(rein); /* Eigene Felder zuerst und nur bei gleichem Namen */ for (const f of eigene()) { const w = [rein(f.name), rein(f.lang)], i = K.findIndex((k, n) => k && !r[n] && w.includes(k)); if (i >= 0) r[i] = f.k; } for (const genau of [true, false]) for (const f of SPALTEN) { if (da.has(f)) continue; const i = K.findIndex((k, n) => k && !r[n] && WORT[f].some((w) => (genau ? k === w : w.length > 3 && k.startsWith(w)))); if (i >= 0) { r[i] = f; da.add(f); } } return r; }
export const hatKopf = (z) => !!z && zuordnen(z).filter(Boolean).length >= 2 && !z.some((x) => /@|\d{5}/.test(x));
/* Ungültige Werte fallen weg, die Zeile bleibt */
export function lies(Z, karte) {
  const L = []; let kaputt = 0; for (const z of Z) { const o = {}; karte.forEach((f, i) => { const v = String(z[i] ?? '').trim().slice(0, 2000); if (!f || !v) return; try { const w = eingabe(f, v); if (w) o[f] = w; } catch { kaputt++; } }); if (o.firma || o.nach || o.mail || o.tel || o.handy) L.push(o); } return { L, kaputt };
}
/* Was ist neu, was gibt es schon? Gleiche Nummer, E-Mail oder gleicher Name am gleichen Ort zählt als derselbe Kunde, auch innerhalb der Datei. */
const keys = (name, tel, mail, web, plz, ort) => [...schluessel({ name, tel, web, plz, ort }), ...mail.filter(Boolean).map((m) => 'm' + m.toLowerCase())];
export function einordnen(Z, L) {
  const da = new Map(), neu = []; let n = 0, sperre = 0; for (const l of L) for (const k of keys(l.name, [l.tel, l.tel2], [l.mail], l.web, l.f.plz, l.f.ort)) if (!da.has(k) || l.sperre) da.set(k, l);
  for (const o of Z) { const K = keys(o.firma || [o.vor, o.nach].filter(Boolean).join(' '), [o.tel, o.handy], [o.mail], o.web || '', o.plz || '', o.ort || ''), T = K.map((k) => da.get(k)).filter(Boolean); if (T.length) { T.some((l) => l.sperre) ? sperre++ : n++; continue; } neu.push(o); for (const k of K) da.set(k, o); }
  return { neu, da: n, sperre };
}
