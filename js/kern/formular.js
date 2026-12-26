/* Kundendaten: Felder, Wert aus dem Scraper, eigener Wert.
 * Eigene Werte liegen einzeln in meta als d_<Feld> = { w, ts } und gehen immer vor. Ein neuer Scrape überschreibt sie nicht. */
import { normTel, telOk, telSchoen, mailOk } from './kontakt.js';
import { tagEingabe, tagZeigen } from './anlass.js';
import { instaName, instaLink, webOk, webKurz } from './text.js';
export const geld = (v) => { if (typeof v === 'number') return v > 0 ? v : 0; let t = String(v ?? '').replace(/[^\d.,]/g, ''); if (!t) return 0; if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else if (/\.\d{3}(\D|$)/.test(t)) t = t.replace(/\./g, ''); else t = t.replace(/,/g, ''); const n = parseFloat(t); return n > 0 && n < 1e8 ? n : 0; };
const deutsch = (iso) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : iso || ''; };
const mobil = (n) => /^01[5-7]/.test(n), nummer = (k, art) => { const T = [...new Set((k.tel || []).map(normTel).filter(Boolean))].filter((n) => mobil(n) === art); return T.find(telOk) || T[0] || ''; };
export const GRUPPEN = [['firma', 'Unternehmen'], ['person', 'Ansprechpartner'], ['adresse', 'Adresse'], ['deal', 'Deal'], ['online', 'Online-Profile'], ['eigene', 'Eigene Felder'], ['hinter', 'Hintergrund und Notizen']];
/* Schlüssel, Name, Gruppe, Art, Wert aus dem Scraper, Auswahl */
const F = [
  ['firma', 'Firma', 'firma', 'text', (k) => k.firma], ['branche', 'Branche', 'firma', 'liste', (k) => k.branche], ['web', 'Website', 'firma', 'web', (k) => k.web],
  ['mail', 'E-Mail', 'firma', 'mail', (k) => (k.mail || []).map((x) => String(x || '').trim()).find(mailOk)], ['tel', 'Telefon', 'firma', 'tel', (k) => nummer(k, false)], ['handy', 'Handy', 'firma', 'tel', (k) => nummer(k, true)], ['jubi', 'Gegründet am', 'firma', 'tag'],
  ['anrede', 'Anrede', 'person', 'wahl', (k) => k.anrede, ['Frau', 'Herr', 'Divers']], ['vor', 'Vorname', 'person', 'text', (k) => k.vorname], ['nach', 'Nachname', 'person', 'text', (k) => k.nachname], ['rolle', 'Position', 'person', 'text', (k) => k.rolle], ['gebu', 'Geburtstag', 'person', 'tag'],
  ['str', 'Straße und Hausnummer', 'adresse', 'text', (k) => (k.adresse || {}).str], ['plz', 'Postleitzahl', 'adresse', 'plz', (k) => (k.adresse || {}).plz], ['ort', 'Ort', 'adresse', 'text', (k) => (k.adresse || {}).ort],
  ['leistung', 'Produkt oder Leistung', 'deal', 'text'], ['wert', 'Deal-Wert (€)', 'deal', 'geld'], ['abschluss', 'Abschluss geplant', 'deal', 'datum'],
  ['facebook', 'Facebook', 'online', 'web', (k) => (k.social || {}).facebook], ['instagram', 'Instagram', 'online', 'web', (k) => (k.social || {}).instagram], ['linkedin', 'LinkedIn', 'online', 'web', (k) => (k.social || {}).linkedin], ['tiktok', 'TikTok', 'online', 'web', (k) => (k.social || {}).tiktok], ['youtube', 'YouTube', 'online', 'web', (k) => (k.social || {}).youtube],
  ['hinter', 'Hintergrund', 'hinter', 'lang', (k) => k.kommentar],
];
export const FELDER = F.map(([k, name, gr, art, v, liste]) => ({ k, name, gr, art, liste, lang: name.replace(/ \(€\)$/, ''), quelle: (x) => String((v && v(x)) || '') }));
export const FELD = Object.fromEntries(FELDER.map((f) => [f.k, f]));
/* ---------- Eigene Felder ---------- */
/* Gespeichert als { id, n, art, liste, p } in der Einstellung „eigeneFelder“, gelöschte mit weg: 1, damit ihre Werte erhalten bleiben. Werte liegen wie bei allen Feldern in meta als d_x_<id>. */
export const EIGEN_ARTEN = [['text', 'Text'], ['lang', 'Langer Text'], ['zahl', 'Zahl'], ['geld', 'Betrag in €'], ['datum', 'Datum'], ['wahl', 'Auswahl'], ['ja', 'Ja oder Nein'], ['web', 'Link']], EIGEN_MAX = 30;
const sauber = (t, n) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
export function eigeneLesen(v) {
  const da = new Set(), L = []; for (const r of Array.isArray(v) ? v : []) {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(r.id) || da.has(r.id) || L.length >= 100) continue; da.add(r.id);
    const art = EIGEN_ARTEN.some(([a]) => a === r.art) ? r.art : 'text', n = sauber(r.n, 40); if (!n) continue;
    L.push({ id: r.id, n, art, p: /^feld_[a-z0-9_]{1,40}$/.test(r.p) ? r.p : platzName(n, L), ...(art === 'wahl' ? { liste: [...new Set((Array.isArray(r.liste) ? r.liste : []).map((x) => sauber(x, 60)).filter(Boolean))].slice(0, 50) } : {}), ...(r.weg ? { weg: 1 } : {}) });
  } return L;
}
/* Platzhalter für Vorlagen, bleibt auch nach dem Umbenennen gleich */
export function platzName(n, L) { const b = 'feld_' + (n.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30) || 'eigen'); let p = b, i = 2; while (L.some((x) => x.p === p)) p = `${b}_${i++}`; return p; }
export function eigeneSetzen(v) {
  for (let i = FELDER.length - 1; i >= 0; i--) if (FELDER[i].gr === 'eigene') { delete FELD[FELDER[i].k]; FELDER.splice(i, 1); }
  for (const x of eigeneLesen(v).filter((y) => !y.weg).slice(0, EIGEN_MAX)) { const f = { k: 'x_' + x.id, name: x.art === 'geld' ? `${x.n} (€)` : x.n, gr: 'eigene', art: x.art === 'ja' ? 'wahl' : x.art, liste: x.art === 'ja' ? ['Ja', 'Nein'] : x.liste, lang: x.n, platz: x.p, ja: x.art === 'ja', quelle: () => '' }; FELDER.push(f); FELD[f.k] = f; }
}
export const eigene = () => FELDER.filter((f) => f.gr === 'eigene');
export const wert = (k, m, key) => { const d = m['d_' + key]; return d && typeof d === 'object' ? String(d.w ?? '') : FELD[key].quelle(k); };
export const werte = (k, m) => Object.fromEntries(FELDER.map((f) => [f.k, wert(k, m, f.k)]));
export const zeige = (key, w) => { const a = FELD[key].art; return !w ? '' : a === 'zahl' ? (+w).toLocaleString('de-DE', { maximumFractionDigits: 6, useGrouping: false }) : a === 'geld' ? (+w).toLocaleString('de-DE', { minimumFractionDigits: +w % 1 ? 2 : 0, maximumFractionDigits: 2, useGrouping: false }) : a === 'datum' ? deutsch(w) : a === 'tag' ? tagZeigen(w) : a === 'tel' ? telSchoen(w) : a === 'web' ? w.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') : w; };
/* Eingabe prüfen und in die gespeicherte Form bringen */
export function eingabe(key, roh) {
  const f = FELD[key], t = String(roh ?? '').trim().slice(0, f.art === 'lang' ? 4000 : f.art === 'web' ? 600 : 160); if (!t) return '';
  if (f.art === 'geld') { const n = geld(t); if (!n || /[a-z]/i.test(t.replace(/eur(o)?/i, ''))) throw new Error(`${f.lang}: Bitte nur eine Zahl eintragen.`); return String(Math.round(n * 100) / 100); }
  if (f.art === 'zahl') { const x = /^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(',', '.'); if (!/^-?\d{1,12}(\.\d{1,6})?$/.test(x)) throw new Error(`${f.lang}: Bitte nur eine Zahl eintragen.`); return String(+x); }
  if (f.art === 'tel') { const n = normTel(t); if (!telOk(n)) throw new Error('Diese Telefonnummer ist nicht vollständig.'); return n; }
  if (f.art === 'mail') { if (!mailOk(t)) throw new Error('Diese E-Mail-Adresse stimmt nicht.'); return t; }
  if (f.art === 'web') { const w = webOk(key === 'instagram' && instaName(t) ? instaLink(instaName(t)) : t); if (!w) throw new Error(`${f.lang}: Diese Adresse stimmt nicht.`); return w; }
  if (f.art === 'plz') { if (!/^[A-Z\d -]{4,10}$/i.test(t)) throw new Error('Diese Postleitzahl stimmt nicht.'); return t; }
  if (f.art === 'tag') { const d = tagEingabe(t); if (!d) throw new Error(`${f.lang}: Schreib das Datum so: 24.12. oder 24.12.1980`); return d; }
  if (f.art === 'datum') { const de = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(t); if (de) return eingabe(key, `${de[3]}-${de[2].padStart(2, '0')}-${de[1].padStart(2, '0')}`); const d = /^(\d{4})-\d\d-\d\d$/.exec(t); if (!d || isNaN(+new Date(t + 'T12:00')) || new Date(t + 'T12:00').getDate() !== +t.slice(8) || +d[1] < 1900 || +d[1] > 2100) throw new Error(`${f.lang}: Dieses Datum stimmt nicht.`); return t; }
  return t;
}
export { webKurz };
