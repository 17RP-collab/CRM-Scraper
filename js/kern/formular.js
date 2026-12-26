/* Kundendaten: Felder, Wert aus dem Scraper, eigener Wert.
 * Eigene Werte liegen einzeln in meta als d_<Feld> = { w, ts } und gehen immer vor. Ein neuer Scrape überschreibt sie nicht. */
import { normTel, telOk, telSchoen, mailOk } from './kontakt.js';
import { instaName, instaLink, webOk, webKurz } from './text.js';
export const geld = (v) => { if (typeof v === 'number') return v > 0 ? v : 0; let t = String(v ?? '').replace(/[^\d.,]/g, ''); if (!t) return 0; if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else if (/\.\d{3}(\D|$)/.test(t)) t = t.replace(/\./g, ''); else t = t.replace(/,/g, ''); const n = parseFloat(t); return n > 0 && n < 1e8 ? n : 0; };
const deutsch = (iso) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : iso || ''; };
const mobil = (n) => /^01[5-7]/.test(n), nummer = (k, art) => { const T = [...new Set((k.tel || []).map(normTel).filter(Boolean))].filter((n) => mobil(n) === art); return T.find(telOk) || T[0] || ''; };
export const GRUPPEN = [['firma', 'Unternehmen'], ['person', 'Ansprechpartner'], ['adresse', 'Adresse'], ['deal', 'Deal'], ['online', 'Online-Profile'], ['hinter', 'Hintergrund und Notizen']];
/* Schlüssel, Name, Gruppe, Art, Wert aus dem Scraper, Auswahl */
const F = [
  ['firma', 'Firma', 'firma', 'text', (k) => k.firma], ['branche', 'Branche', 'firma', 'liste', (k) => k.branche], ['web', 'Website', 'firma', 'web', (k) => k.web],
  ['mail', 'E-Mail', 'firma', 'mail', (k) => (k.mail || []).map((x) => String(x || '').trim()).find(mailOk)], ['tel', 'Telefon', 'firma', 'tel', (k) => nummer(k, false)], ['handy', 'Handy', 'firma', 'tel', (k) => nummer(k, true)],
  ['anrede', 'Anrede', 'person', 'wahl', (k) => k.anrede, ['Frau', 'Herr', 'Divers']], ['vor', 'Vorname', 'person', 'text', (k) => k.vorname], ['nach', 'Nachname', 'person', 'text', (k) => k.nachname], ['rolle', 'Position', 'person', 'text', (k) => k.rolle],
  ['str', 'Straße und Hausnummer', 'adresse', 'text', (k) => (k.adresse || {}).str], ['plz', 'Postleitzahl', 'adresse', 'plz', (k) => (k.adresse || {}).plz], ['ort', 'Ort', 'adresse', 'text', (k) => (k.adresse || {}).ort],
  ['leistung', 'Produkt oder Leistung', 'deal', 'text'], ['wert', 'Deal-Wert (€)', 'deal', 'geld'], ['abschluss', 'Abschluss geplant', 'deal', 'datum'],
  ['facebook', 'Facebook', 'online', 'web', (k) => (k.social || {}).facebook], ['instagram', 'Instagram', 'online', 'web', (k) => (k.social || {}).instagram], ['linkedin', 'LinkedIn', 'online', 'web', (k) => (k.social || {}).linkedin], ['tiktok', 'TikTok', 'online', 'web', (k) => (k.social || {}).tiktok], ['youtube', 'YouTube', 'online', 'web', (k) => (k.social || {}).youtube],
  ['hinter', 'Hintergrund', 'hinter', 'lang', (k) => k.kommentar],
];
export const FELDER = F.map(([k, name, gr, art, v, liste]) => ({ k, name, gr, art, liste, lang: name.replace(/ \(€\)$/, ''), quelle: (x) => String((v && v(x)) || '') }));
export const FELD = Object.fromEntries(FELDER.map((f) => [f.k, f]));
export const wert = (k, m, key) => { const d = m['d_' + key]; return d && typeof d === 'object' ? String(d.w ?? '') : FELD[key].quelle(k); };
export const werte = (k, m) => Object.fromEntries(FELDER.map((f) => [f.k, wert(k, m, f.k)]));
export const zeige = (key, w) => { const a = FELD[key].art; return !w ? '' : a === 'geld' ? (+w).toLocaleString('de-DE', { minimumFractionDigits: +w % 1 ? 2 : 0, maximumFractionDigits: 2, useGrouping: false }) : a === 'datum' ? deutsch(w) : a === 'tel' ? telSchoen(w) : a === 'web' ? w.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') : w; };
/* Eingabe prüfen und in die gespeicherte Form bringen */
export function eingabe(key, roh) {
  const f = FELD[key], t = String(roh ?? '').trim().slice(0, f.art === 'lang' ? 4000 : f.art === 'web' ? 600 : 160); if (!t) return '';
  if (f.art === 'geld') { const n = geld(t); if (!n || /[a-z]/i.test(t.replace(/eur(o)?/i, ''))) throw new Error(`${f.lang}: Bitte nur eine Zahl eintragen.`); return String(Math.round(n * 100) / 100); }
  if (f.art === 'tel') { const n = normTel(t); if (!telOk(n)) throw new Error('Diese Telefonnummer ist nicht vollständig.'); return n; }
  if (f.art === 'mail') { if (!mailOk(t)) throw new Error('Diese E-Mail-Adresse stimmt nicht.'); return t; }
  if (f.art === 'web') { const w = webOk(key === 'instagram' && instaName(t) ? instaLink(instaName(t)) : t); if (!w) throw new Error(`${f.lang}: Diese Adresse stimmt nicht.`); return w; }
  if (f.art === 'plz') { if (!/^[A-Z\d -]{4,10}$/i.test(t)) throw new Error('Diese Postleitzahl stimmt nicht.'); return t; }
  if (f.art === 'datum') { const d = /^(\d{4})-\d\d-\d\d$/.exec(t); if (!d || +d[1] < 1900 || +d[1] > 2100) throw new Error(`${f.lang}: Dieses Datum stimmt nicht.`); return t; }
  return t;
}
export { webKurz };
