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

/* ---------- Was steht in der Antwort? Nur ein Vorschlag, entschieden wird von Hand. ---------- */
export const ANTWORT = { ja: 'Interessiert', spaeter: 'Später', nein: 'Absage', frage: 'Hat eine Frage' };
const MONAT = ['jan', 'feb', 'm(?:ä|ae|a)r', 'apr', 'ma[iy]', 'jun', 'jul', 'aug', 'sep', 'o[kc]t', 'nov', 'de[zc]'], ZAHL = { ein: 1, einem: 1, einer: 1, one: 1, a: 1, zwei: 2, two: 2, drei: 3, three: 3, vier: 4, four: 4, fünf: 5, five: 5, sechs: 6, six: 6 };
/* Zitierte Mails und der Verlauf darunter zählen nicht */
export const ohneZitat = (t) => { const Z = String(t || '').slice(0, 8000).split(/\r?\n/), i = Z.findIndex((z) => /^\s*(am|on)\b.{4,120}(schrieb|wrote)\b.*:?\s*$/i.test(z) || /^\s*-{2,}\s*(original|urspr|weitergeleitete)/i.test(z) || /^\s*(von|from):\s.+@/i.test(z)); return (i > 0 ? Z.slice(0, i) : Z).filter((z) => !/^\s*>/.test(z)).join('\n').trim(); };
/* „in zwei Wochen“, „nächsten Monat“, „ab März“, „am 12.3.“ */
function wannDenn(t, now) {
  const d = new Date(now); d.setHours(10, 0, 0, 0); const plus = (n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; }, mon = (n) => { const x = new Date(d); x.setDate(1); x.setMonth(x.getMonth() + n); return x; }; let m;
  if ((m = /\b(\d{1,2})\.\s?(\d{1,2})\.(?:\s?(20\d\d))?/.exec(t)) && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) { const x = new Date(+(m[3] || d.getFullYear()), m[2] - 1, +m[1], 10); if (!m[3] && x < d) x.setFullYear(x.getFullYear() + 1); if (x > now) return x; }
  if ((m = /\bin\s+(?:etwa\s+|ca\.?\s+|circa\s+|about\s+)?(\d{1,2}|[a-zü]+)\s+(tag|day|woche|week|monat|month)/.exec(t))) { const n = +m[1] || ZAHL[m[1]]; if (n) return /^(tag|day)/.test(m[2]) ? plus(n) : /^(woche|week)/.test(m[2]) ? plus(n * 7) : plus(n * 30); }
  if (/(nächste|naechste|kommende|next)\w*\s+(woche|week)/.test(t)) return plus(7); if (/(nächste|naechste|kommende|next)\w*\s+(monat|month)/.test(t)) return mon(1); if (/(nächste|naechste|kommende|neue|next|new)\w*\s+(jahr|year)/.test(t)) return new Date(d.getFullYear() + 1, 0, 8, 10); if (/(nächste|naechste|kommende|next)\w*\s+(quartal|quarter)/.test(t)) return mon(3 - (d.getMonth() % 3));
  for (let i = 0; i < 12; i++) if (new RegExp(`\\b(ab|im|anfang|mitte|ende|bis|erst|in|from|until|early|late)\\s+(?:anfang\\s+|mitte\\s+|ende\\s+)?${MONAT[i]}[a-zä]*\\b`).test(t)) return mon((i - d.getMonth() + 12) % 12 || 12);
  if ((m = /\bnach\s+(?:den?|dem|unserem|meinem)\s+(urlaub|ferien|sommer|feiertagen|weihnachten)/.exec(t) || /\bafter\s+(?:the\s+|my\s+|our\s+)?(holidays?|vacation|summer|christmas)/.exec(t))) return plus(21); return null;
}
export function einordnen(text, now = Date.now()) {
  const t = ohneZitat(text).toLowerCase().replace(/\s+/g, ' '); if (t.length < 2) return null; const w = wannDenn(t, now), am = w ? +w : 0;
  if (/nicht (mehr|weiter|noch einmal|nochmal) (kontakt|anruf|anschreib|schreib|melde)|keine (weiteren |weitere )?(mails|e-mails|anrufe|werbung|nachrichten|kontaktaufnahme)|(daten|adresse) (bitte )?(löschen|entfernen)|aus (ihrem|dem|deinem) verteiler|abmelden|austragen|unsubscribe|remove (me|us)|stop (contacting|emailing)|do not contact|don't contact|abmahn/.test(t)) return { art: 'nein', sperre: true };
  const nein = /kein(en|e)? (interesse|bedarf|verwendung)|nicht interessiert|(danke|thanks),? (aber )?(nein|no\b)|nein,? danke|no,? thank|not interested|no (interest|need)|passt (leider )?nicht|haben (wir )?(schon|bereits) (jemand|einen|eine|agentur)|bereits (versorgt|vergeben)|sehen (davon|wir) ab|müssen (wir )?(leider )?absagen|we'll pass|already have (someone|an)/.test(t), jetztNicht = /(aktuell|derzeit|momentan|zurzeit|zur zeit|gerade|im moment|at the moment|right now|currently)/.test(t), spaeter = /später|spaeter|zu einem anderen zeitpunkt|noch einmal|nochmal|wieder melden|melden sie sich|meld dich|(noch|erst) nicht|keine zeit|im urlaub|nach den? |later|get back|reach out again|not (yet|now)|busy/.test(t);
  if (nein) return am || (jetztNicht && spaeter) ? { art: 'spaeter', am } : jetztNicht ? { art: 'spaeter', am: 0, tage: 90 } : { art: 'nein' };
  const ja = /interess|gerne?\b|klingt (gut|spannend|super)|hört sich (gut|spannend)|einverstanden|machen wir|passt (mir|uns|gut|super)|rufen sie (mich|uns|gern)|ruf (mich|gern)|termin|angebot (schicken|senden|machen)|(schicken|senden) sie|sounds (good|great|interesting)|happy to|let's|call me|yes\b|^ja\b/.test(t);
  if (am && (spaeter || !ja)) return { art: 'spaeter', am }; if (spaeter && !ja) return { art: 'spaeter', am: 0 }; if (ja) return { art: 'ja' }; return /\?/.test(t) ? { art: 'frage' } : null;
}
