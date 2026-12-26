/* Geburtstage, Firmenjubiläen und eigene Anlässe. Gespeichert als JJJJ-MM-TT oder ohne Jahr als MM-TT. */
import { tagStart, tagDiff, plusTage } from './zeit.js';
const RE = /^(?:(\d{4})-)?(\d\d)-(\d\d)$/, TM = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export function tagLesen(t) { const m = RE.exec(t || ''); if (!m) return null; const j = m[1] ? +m[1] : 0, mo = +m[2], d = +m[3]; if (mo < 1 || mo > 12 || d < 1 || d > TM[mo - 1] || (j && (j < 1700 || j > 2100 || (mo === 2 && d === 29 && new Date(j, 1, 29).getMonth() !== 1)))) return null; return { j, mo, d }; }
/* Eingabe „24.12.“, „24.12.1980“ oder aus einem Datumsfeld */
export function tagEingabe(t) { const s = String(t || '').trim(), m = /^(\d{1,2})\.\s?(\d{1,2})\.?\s?(\d{4})?$/.exec(s), z = (n) => String(n).padStart(2, '0'), r = m ? `${m[3] ? m[3] + '-' : ''}${z(m[2])}-${z(m[1])}` : s; return tagLesen(r) ? r : ''; }
export const tagZeigen = (t) => { const x = tagLesen(t), z = (n) => String(n).padStart(2, '0'); return x ? `${z(x.d)}.${z(x.mo)}.${x.j || ''}` : ''; };
/* Der nächste Jahrestag ab heute. Der 29. Februar fällt sonst auf den 28. */
export function naechster(t, now = Date.now()) { const x = tagLesen(t); if (!x) return 0; const heute = tagStart(now), im = (j) => { const d = new Date(j, x.mo - 1, x.d); return d.getMonth() === x.mo - 1 ? d : new Date(j, 1, 28); }; let d = im(heute.getFullYear()); if (d < heute) d = im(heute.getFullYear() + 1); return +d; }
export const jahre = (t, am) => { const x = tagLesen(t); return x && x.j ? new Date(am).getFullYear() - x.j : 0; };
const eigene = (l) => (Array.isArray(l.m.anlaesse) ? l.m.anlaesse : []).filter((x) => x && typeof x.id === 'string' && tagLesen(x.d));
/* Alle Anlässe eines Kunden, der nächste zuerst */
export function anlaesse(l, now = Date.now()) {
  return [l.f.gebu && { id: 'gebu', art: 'geburtstag', n: 'Geburtstag', d: l.f.gebu }, l.f.jubi && { id: 'jubi', art: 'jubilaeum', n: 'Firmenjubiläum', d: l.f.jubi }, ...eigene(l).map((x) => ({ id: x.id, art: 'anlass', n: String(x.n || 'Anlass').slice(0, 60), d: x.d }))].filter((x) => x && tagLesen(x.d)).map((x) => { const am = naechster(x.d, now); return { ...x, am, in: tagDiff(am, now), jahre: jahre(x.d, am) }; }).sort((a, b) => a.in - b.in);
}
/* Was in den nächsten Tagen ansteht und noch nicht erledigt ist */
export const bald = (L, tage, now = Date.now()) => L.filter((l) => !l.sperre).flatMap((l) => anlaesse(l, now).filter((x) => x.in <= tage && !erledigt(l, x)).map((x) => ({ l, ...x }))).sort((a, b) => a.in - b.in || a.l.name.localeCompare(b.l.name, 'de'));
export const erledigt = (l, x) => { const ab = +plusTage(x.am, -14); return (((l.m.anlassOk || {})[x.id]) || 0) >= ab || l.nachrichten.some((e) => e.ts >= ab && String(e.vorlage || '').replace(/^wa_/, '') === x.art); };
