/* Zu welchem Kunden gehört eine eingegangene Mail? */
import { adsDomain } from './check.js';
/* Abwesenheit und Rückläufer sind keine Antwort */
const AUTO = /^(re:\s*|aw:\s*)*(automatische antwort|automatic reply|auto(matic)?[- ]?reply|abwesenheit|abwesend|out of office|undeliver|unzustellbar|delivery status|mail delivery|zustellung)/i;
/* Gehört die Mail zu einem Kunden, dem vorher geschrieben wurde? Erst die genaue Adresse, sonst die eigene Domain der Firma. */
export function zuordnen(m, L) {
  const von = String(m.von || '').toLowerCase(), dom = von.split('@')[1] || ''; if (!dom || AUTO.test(m.betreff || '')) return null;
  const raus = L.filter((l) => l.nachrichten.some((e) => e.typ === 'mail' && e.ts < m.ts) && !(l.geantwortet >= m.ts)), genau = raus.filter((l) => [l.mail, ...(l.k.mail || [])].some((x) => String(x || '').toLowerCase() === von)); if (genau.length) return genau[0];
  const d = raus.filter((l) => { const w = adsDomain(l.web); return w && (dom === w || dom.endsWith('.' + w)); }); return d.length === 1 ? d[0] : null;
}
