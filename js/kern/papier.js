/* Papierkorb: Gelöschtes bleibt 30 Tage im Grabstein des Datensatzes liegen. Ältere Versionen sehen dort nur „gelöscht“, der Abgleich braucht nichts Neues.
 * Grabstein: { id, k, p: Projekt, x: 1, am: gelöscht am, alt: alter Stand, g: gehört zu (gelöschter Kunde oder Sequenz) } */
import { setze } from './modell.js';
import { TAG } from './zeit.js';
export const TAGE = 30;
const WO = ['kunden', 'eintraege', 'aufgaben', 'meta', 'listen', 'vorlagen', 'einwaende', 'ansichten', 'belege', 'abos', 'projekte', 'pteile', 'rechte'];
const ohneU = ({ u, ...r }) => r;
export const grab = (r, g = '', now = Date.now()) => ({ id: r.id, x: 1, ...(r.k ? { k: r.k } : {}), ...(r.p ? { p: r.p } : {}), am: now, ...(g ? { g } : {}), alt: ohneU(r) });
export const imKorb = (r) => !!(r && r.alt && typeof r.alt === 'object' && (r.x || r.weg));
/* Was gelöscht wurde, das Neueste zuerst. Notizen eines gelöschten Kunden stehen nicht einzeln da, sie hängen am Kunden. */
export function korb(S) {
  const L = [], je = {}; for (const s of WO) for (const r of Object.values(S[s])) if (imKorb(r)) { const x = { s, r }; if (r.g) (je[r.g] = je[r.g] || []).push(x); else L.push(x); }
  const da = new Set(L.map((x) => x.r.id)); for (const g of Object.keys(je)) if (!da.has(g)) delete je[g];
  return L.map((x) => ({ ...x, id: x.r.id, am: x.r.am || 0, teile: je[x.r.id] || [] })).sort((a, b) => b.am - a.am);
}
export const restTage = (am, now = Date.now()) => Math.max(0, Math.ceil((am + TAGE * TAG - now) / TAG));
/* Grabstein ohne Inhalt. Die Zeit folgt aus dem Löschen, damit alle Geräte denselben Stand bekommen. */
const leeren = (S, s, r, now) => { const { alt, am, g, ...n } = r; setze(S, s, n, now); return s === 'meta' && String(r.id).includes('|dok_') ? [r.id.split('|dok_')[1]] : s === 'pteile' && String(r.id).startsWith('dat_') ? [r.id.slice(4)] : []; };
/* Alle Dateien mit eigenem Inhalt: beim Kunden und in Projekten. korb: liegt noch im Papierkorb, weg: endgültig gelöscht */
export const dateienVon = (S) => [...Object.values(S.meta).filter((m) => /\|dok_/.test(m.id)).map((m) => ({ id: m.id.split('|dok_')[1], korb: imKorb(m), weg: !!m.x || !m.v, g: +((m.v || {}).g) || 0 })), ...Object.values(S.pteile).filter((t) => String(t.id).startsWith('dat_')).map((t) => ({ id: t.id.slice(4), korb: imKorb(t), weg: !!t.x, g: +t.g || 0 }))];
export function endgueltig(S, x, now = Date.now()) { return [x, ...x.teile].flatMap((y) => leeren(S, y.s, y.r, now)); }
/* Nach 30 Tagen räumt sich der Papierkorb selbst auf. Gibt zurück, was sich geändert hat und welche Dokumente vom Gerät können. */
export function verfallen(S, now = Date.now()) {
  const samm = new Set(), doks = []; for (const s of WO) for (const r of Object.values(S[s])) if (imKorb(r) && (r.am || 0) + TAGE * TAG <= now) { samm.add(s); doks.push(...leeren(S, s, r, (r.am || 0) + TAGE * TAG)); }
  return { samm: [...samm], doks };
}
