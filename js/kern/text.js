/* Texte vergleichen und Adressen prüfen */
export const falte = (s) => String(s || '').toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/* Nur echte Web-Adressen dürfen in einen Link. Alles andere, zum Beispiel javascript:, wird verworfen. */
export function webOk(u) {
  const t = String(u || '').trim(); if (!t || t.length > 600 || /[\s<>"']/.test(t)) return '';
  try { const x = new URL(/^https?:\/\//i.test(t) ? t : /^[a-z][a-z0-9+.-]*:/i.test(t) && !/^[\w.-]+:\d+(\/|$)/.test(t) ? 'ungueltig' : 'https://' + t); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') && !x.username && !x.password ? x.href : ''; } catch { return ''; }
}
/* Instagram: nur echte Profile, keine Beiträge, Reels oder Anmeldeseiten. Nimmt auch @name aus eigener Eingabe. */
const KEIN_PROFIL = /^(p|reels?|explore|accounts|stories|tv|about|legal|developer|direct|web|share|popular|directory|api|session|challenge|oauth|invites?)$/;
export function instaName(u) {
  const t = String(u || '').trim(); let n = t.startsWith('@') ? t.slice(1) : ''; if (!n) { const x = webOk(t), w = x && new URL(x); if (!w || !/(^|\.)instagram\.com$/.test(w.hostname)) return ''; const T = w.pathname.split('/').filter(Boolean); n = (T[0] === '_u' ? T[1] : T[0]) || ''; }
  n = n.toLowerCase(); return /^[a-z0-9_.]{1,30}$/.test(n) && !KEIN_PROFIL.test(n) ? n : '';
}
export const instaLink = (n) => (n ? `https://www.instagram.com/${n}/` : '');
/* Kein Profil bekannt: Suche bei Google, öffnet sich nur auf Klick */
export const instaSuche = (name, ort) => `https://www.google.com/search?q=${encodeURIComponent(`site:instagram.com ${name} ${ort || ''}`.trim())}`;
export const webKurz = (u) => { const x = webOk(u); return x ? new URL(x).hostname.replace(/^www\./, '') : ''; };
