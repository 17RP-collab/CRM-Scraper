/* Wiederkehrende Rechnungen: { id, k, name, takt, ab: erster Tag, bis: letzter Tag oder leer, pause, vor: Vorlage der Rechnung }
 * Ist ein Tag erreicht, entsteht ein Entwurf. Verschickt wird nie von selbst. */
import { plusTag } from './beleg.js';
export const TAKTE = [['woche', 'Jede Woche'], ['monat', 'Jeden Monat'], ['quartal', 'Alle drei Monate'], ['halb', 'Alle sechs Monate'], ['jahr', 'Jedes Jahr']];
const MON = { monat: 1, quartal: 3, halb: 6, jahr: 12 }, istTag = (t) => /^\d{4}-\d\d-\d\d$/.test(t || '');
/* Der n-te Tag. Der 31. wird in kurzen Monaten zum letzten Tag und danach wieder zum 31. */
export function tagNr(a, n) { if (a.takt === 'woche') return plusTag(a.ab, 7 * n); const [j, m, t] = a.ab.split('-').map(Number), x = m - 1 + (MON[a.takt] || 1) * n, J = j + Math.floor(x / 12), M = ((x % 12) + 12) % 12, letzter = new Date(Date.UTC(J, M + 1, 0)).getUTCDate(); return `${J}-${String(M + 1).padStart(2, '0')}-${String(Math.min(t, letzter)).padStart(2, '0')}`; }
export const gueltigAbo = (a) => !!(a && !a.x && istTag(a.ab) && TAKTE.some(([k]) => k === a.takt) && a.vor && Array.isArray(a.vor.pos) && a.vor.an);
export function naechster(a, nach) { for (let n = 0; n < 3000; n++) { const t = tagNr(a, n); if (a.bis && t > a.bis) return ''; if (t > nach) return t; } return ''; }
export const entwurfId = (a, tag) => `abo-${a.id}-${tag}`;
/* Fällige Tage ohne Rechnung, höchstens die letzten 12. Auch gelöschte Entwürfe zählen als erledigt, sie sollen nicht wiederkommen. */
export function faellig(S, a, heute) { if (!gueltigAbo(a) || a.pause) return []; const T = []; for (let n = 0; n < 3000; n++) { const t = tagNr(a, n); if (t > heute || (a.bis && t > a.bis)) break; T.push(t); } return T.slice(-12).filter((t) => t >= (a.seit || a.ab) && !S.belege[entwurfId(a, t)]); }
const dat = (t) => t.split('-').reverse().join('.');
export function leistung(a, tag) { const d = new Date(tag + 'T12:00:00Z'); return a.takt === 'monat' ? d.toLocaleDateString('de-DE', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : `${dat(tag)} bis ${dat(plusTag(naechster({ ...a, bis: '' }, tag), -1))}`; }
/* Der Entwurf bekommt die Zeit seines Tages. Hat ein anderes Gerät ihn schon bearbeitet oder verschickt, gewinnt immer dessen Stand. */
export function entwurfAus(a, tag, von, ziel) { return { ...structuredClone(a.vor), id: entwurfId(a, tag), abo: a.id, art: 'rechnung', nr: '', stand: 'entwurf', k: a.k || '', datum: tag, bis: plusTag(tag, ziel), leistung: leistung(a, tag), von, ts: Date.parse(`${tag}T12:00:00Z`), u: Date.parse(`${tag}T00:00:00Z`) }; }
