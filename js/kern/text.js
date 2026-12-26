/* Texte vergleichen und Adressen prüfen */
export const falte = (s) => String(s || '').toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/* Nur echte Web-Adressen dürfen in einen Link. Alles andere, zum Beispiel javascript:, wird verworfen. */
export function webOk(u) {
  const t = String(u || '').trim(); if (!t || t.length > 600 || /[\s<>"']/.test(t)) return '';
  try { const x = new URL(/^https?:\/\//i.test(t) ? t : /^[a-z][a-z0-9+.-]*:/i.test(t) && !/^[\w.-]+:\d+(\/|$)/.test(t) ? 'ungueltig' : 'https://' + t); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') && !x.username && !x.password ? x.href : ''; } catch { return ''; }
}
export const webKurz = (u) => { const x = webOk(u); return x ? new URL(x).hostname.replace(/^www\./, '') : ''; };
