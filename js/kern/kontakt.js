/* Telefonnummern und Namen */
export const sauber = (s) => String(s ?? '').replace(/[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g, ' ').replace(/[\u2010-\u2015\u2212\ufe58\ufe63\uff0d]/g, '-');
/* 0151, +49 151, +49 0151, 0049151, 49151 und 490151 sind dieselbe Nummer */
export function normTel(s) {
  if (!s) return '';
  let d = sauber(s).replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
  const m = d.match(/^(?:\+49|0049)0*(\d*)$/) || d.match(/^49(?=\d{9,}$|[89]\d{7}$)0*(\d+)$/);
  if (m) d = m[1] ? '0' + m[1] : '';
  else if (d.startsWith('00')) d = '+' + d.slice(2);
  else if (!d.startsWith('0') && !d.startsWith('+') && d.length >= 6) d = '0' + d;
  return d.replace(/^049(1[5-7]\d{8,9})$/, '0$1');
}
export const telOk = (n) => /^01[5-7]\d{8,9}$/.test(n) || /^0[2-9]\d{5,10}$/.test(n) || /^\+\d{7,15}$/.test(n);
export const telSchoen = (n) => { const m = /^(01[5-7]\d)(\d{3,5}?)(\d*)$/.exec(n || ''); return m ? `${m[1]} ${(m[2] + m[3]).replace(/(\d{3})(?=\d{2})/, '$1 ')}` : n || ''; };
export const e164 = (n) => { const d = normTel(n); return d.startsWith('+') ? d : d.startsWith('0') ? '+49' + d.slice(1) : ''; };
export const waNr = (n) => { const d = normTel(n); return /^01[5-7]\d{8,9}$/.test(d) ? '49' + d.slice(1) : /^\+(?!49)\d{7,15}$/.test(d) ? d.slice(1) : ''; };
export const mailOk = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || '').trim());

export function telFrage(q) {
  const t = sauber(q).trim().replace(/^(tel|telefon|telefonnummer|mobil|handy|nr|nummer)\.?\s*:?\s*(?=[+(\d])/i, '').replace(/[\s.,;]+$/, '');
  if (!/^[+(\d][\d\s+\-/().]*$/.test(t)) return null;
  const raw = t.replace(/\D/g, ''); if (raw.length < 3) return null;
  const m = raw.match(/^(?:0049|49|0)0*(\d*)$/);
  return { raw, rest: m ? m[1] : '' };
}
export function telTreffer(num, pq) {
  const n = normTel(num); if (!n || !pq) return false;
  if (n.startsWith('+')) return n.slice(1).includes(pq.raw.replace(/^00/, ''));
  return n.includes(pq.raw) || (pq.rest.length >= 2 && n.slice(1).startsWith(pq.rest));
}
export function telImText(text, pq) {
  if (!pq || !text) return false;
  for (const m of sauber(text).replace(/\b\d{1,2}\.\s?\d{1,2}\.\s?\d{2,4}\b|\b\d{4}-\d{2}-\d{2}/g, ' | ').matchAll(/[+(]?\d[\d /().-]{5,}\d/g)) if (telTreffer(m[0], pq)) return true;
  return false;
}
const gross = (w) => w.split('-').map((x) => (x === x.toLowerCase() || x === x.toUpperCase() ? x.charAt(0).toUpperCase() + x.slice(1).toLowerCase() : x)).join('-');
const SAMMEL = /^(info|kontakt|contact|office|mail|email|post|postfach|service|b(ü|ue|u)ro|praxis|kanzlei|verwaltung|admin|hallo|hello|rechnung|team|web|webmaster|privat|firma|noreply)$/i;
export function nameAusMail(email) {
  const at = String(email || '').indexOf('@'); if (at < 1) return { vor: '', nach: '' };
  const w = email.slice(0, at).split('+')[0].split(/[._-]+/).map((x) => x.replace(/\d+/g, '')).filter((x) => x && !SAMMEL.test(x));
  if (!w.some((x) => /[A-Za-zÄÖÜäöüß]{3}/.test(x))) return { vor: '', nach: '' };
  const n = w.slice(0, 3).map((x) => (x.length === 1 ? x.toUpperCase() + '.' : /^(dr|prof)$/i.test(x) ? gross(x.toLowerCase()) + '.' : gross(x)));
  if (n.length > 1 && /\.$/.test(n.at(-1)) && !/\.$/.test(n[0])) n.unshift(n.pop());
  return n.length > 1 ? { vor: n.slice(0, -1).join(' '), nach: n.at(-1) } : { vor: '', nach: n[0] };
}
/* Vor- und Nachname, nie ein Datum oder eine Zahl */
export const nameOk = (s) => { const t = sauber(s).trim(); return /[A-Za-zÀ-ž]{2}/.test(t) && !/\d{2}|@/.test(t) ? t : ''; };
/* Wie gut ist eine E-Mail-Adresse? person = eine bestimmte Person, info = Sammel-Adresse der Firma, frei = Gmail, GMX und Co, fremd = andere Domain als die Website, neben = Bewerbung, Datenschutz und Ähnliches */
const FREI = /^(gmail|googlemail|gmx|web|t-online|freenet|yahoo|ymail|hotmail|outlook|live|msn|icloud|me|aol|arcor|mail|online|posteo|mailbox|proton|protonmail|kabelmail|vodafonemail|versanet|bluewin|aon|chello)\.[a-z.]{2,6}$/, NEBEN = /^(datenschutz\w*|privacy|dsgvo|bewerb\w*|jobs?|karriere|career|presse|press|webmaster|abuse|hostmaster|postmaster|newsletter|buchhaltung|rechnung\w*|support|retoure\w*|einkauf|ausbildung)$/, SAMMEL2 = /^(info\w*|kontakt|contact|office|mail|email|post|service|b(ü|ue|u)ro|praxis|kanzlei|verwaltung|zentrale|empfang|anfragen?|anmeldung|termine?|hallo|hello|hi|moin|servus|team|shop|store|laden|verkauf|sales|vertrieb|marketing|bestellung(en)?|order|reservierung|willkommen|studio|werkstatt|firma|kundenservice|kunden|online(shop)?)$/;
export function mailArt(mail, web = '', name = {}) {
  const [vor, dom] = String(mail || '').toLowerCase().split('@'); if (!dom) return ''; const w = (() => { try { return new URL(web).hostname.toLowerCase().replace(/^www\./, '').split('.').slice(-2).join('.'); } catch { return ''; } })(), eng = (x) => String(x || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z]/g, ''), v = eng(vor), nach = eng(name.nach), vn = eng(name.vor);
  if (NEBEN.test(vor)) return 'neben'; const eigen = w && dom.split('.').slice(-2).join('.') === w; if (FREI.test(dom)) return 'frei'; if (w && !eigen) return 'fremd'; if (SAMMEL2.test(vor)) return 'info';
  return (nach.length > 2 && v.includes(nach)) || (vn.length > 2 && v === vn) || /^[a-zäöü]{1,15}[._-][a-zäöü-]{3,20}$/.test(vor) ? 'person' : 'info';
}
export const MAILART = { person: 'persönlich', info: 'allgemein', frei: 'Freemail', fremd: 'andere Domain', neben: 'Nebenadresse' };
const RANG = { person: 0, info: 1, frei: 2, fremd: 3, neben: 4 };
export const mailSort = (L, web, name) => [...L].sort((a, b) => RANG[mailArt(a, web, name)] - RANG[mailArt(b, web, name)]);
