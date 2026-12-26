/* Facebook-Ads: Welche Anzeigen aus der Werbebibliothek gehören wirklich zu dieser Firma? Die Suche dort findet auch fremde. */
import { falte } from './text.js';
const FORM = /\b(gmbh|mbh|ug|haftungsbeschraenkt|ag|kg|kgaa|ohg|gbr|se|ek|e k|ev|e v|eg|partg|co|cie|inh|inhaber|inhaberin|ltd|llc|inc)\b/g;
export const kern = (n) => falte(n).replace(/[^a-z0-9]+/g, ' ').replace(FORM, ' ').replace(/\s+/g, ' ').trim();
export const suchName = (n) => String(n || '').replace(/[|–—•].*$/, '').replace(/\s+-\s+.*$/, '').replace(/\b(gmbh|mbh|ug|ag|kg|ohg|gbr|e\.\s?k\.?|e\.\s?v\.?|inh\.?.*)(?=\W|$)/gi, ' ').replace(/\(.*?\)|&\s*co\.?/gi, ' ').replace(/[\s,.&]+$/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || String(n || '').slice(0, 80);
export const host = (u) => { try { return new URL(/^https?:\/\//i.test(u) ? u : 'https://' + u).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; } };
const PORTAL = /(^|\.)(facebook|instagram|google|goo|linktr|youtube|tiktok|linkedin|whatsapp|wa|jimdosite|jimdofree|wixsite|business|myshopify|wordpress|blogspot|github|webflow|netlify|vercel|etsy|ebay|amazon|kleinanzeigen|gelbeseiten)\.[a-z.]+$/;
export const fbName = (u) => { const h = host(u); if (!/(^|\.)facebook\.com$/.test(h)) return ''; try { const p = new URL(/^https?:/i.test(u) ? u : 'https://' + u); return (p.searchParams.get('id') || p.pathname.split('/').filter(Boolean)[0] || '').toLowerCase(); } catch { return ''; } };
const ALLGEMEIN = new Set('fotograf fotografie fotostudio restaurant friseur autohaus zahnarzt zahnarztpraxis immobilien kosmetik kosmetikstudio fitnessstudio handwerker steuerberater rechtsanwalt physiotherapie baeckerei apotheke marketing photography hairstyle werkstatt outdoor camping sport sports messer angeln angel jagd survival bushcraft trekking wandern klettern bergsport freizeit reise fahrrad fahrraeder bike bikes zweirad rad mode fashion schuhe schuhhaus army military waffen caravan caravaning wohnmobile haushaltswaren geschenke das der die und fuer the and'.split(' '));
const allgemein = (w) => w.length < 3 || ALLGEMEIN.has(w) || /(laden|shop|geschaeft|bedarf|markt|center|handel|ausruestung|zubehoer|bekleidung)$/.test(w), eigen = (m) => m.length >= 4 && m.split(' ').some((w) => !allgemein(w));
/* „Decathlon Düsseldorf City“ und „Decathlon Deutschland“ sind dieselbe Marke: Ort und Beiwörter weg */
const BEI = new Set('deutschland germany oesterreich austria schweiz switzerland europe europa official offiziell store stores filiale outlet flagship city online onlineshop de at ch com'.split(' '));
const ohneOrt = (W, ort) => { const o = new Set(kern(ort).split(' ').filter((x) => x.length >= 3)); return W.filter((w) => { const k = kern(w); return !k.split(' ').every((x) => o.has(x) || BEI.has(x)); }); };
export const marke = (n, ort = '') => ohneOrt(kern(n).split(' '), ort).join(' ');
const wurzel = (h) => { const T = h.split('.'); return T.slice(/^(co|com|org|net|gv|or|ac)$/.test(T.at(-2)) && T.length > 2 ? -3 : -2).join('.'); }, eng = (x) => falte(x).replace(/[^a-z0-9]/g, '');
/* Der Name in der Internet-Adresse, zum Beispiel jackwolfskin aus www.jack-wolfskin.de */
const label = (h) => { if (!h || PORTAL.test(h)) return ''; const l = eng(wurzel(h).split('.')[0]); return l.length >= 5 && !allgemein(l) ? l : ''; };
/* Womit gesucht wird: so kurz wie möglich, denn jedes Wort zu viel blendet Anzeigen aus */
export function adsSuche(name, ort, web) {
  const voll = suchName(name), W = ohneOrt(voll.split(/\s+/), ort), l = label(host(web)); if (l) for (let a = 0; a < W.length; a++) for (let b = a + 1; b <= W.length; b++) if (eng(W.slice(a, b).join('')) === l) return W.slice(a, b).join(' ');
  const q = W.join(' ').replace(/^[\s,&-]+|[\s,&-]+$/g, ''); return eigen(kern(q)) ? q : voll;
}
const enthaelt = (a, b) => { if (!a || !b) return false; if (a === b) return a.length > 2 && eigen(a); const [k, l] = a.length < b.length ? [a, b] : [b, a]; return k.length >= 6 && eigen(k) && ` ${l} `.includes(` ${k} `) && (k.includes(' ') || k.length >= 8); };
export function gehoertZu(ad, firma) {
  const fb = fbName(firma.facebook), s = fbName(ad.seiteUrl); if (fb && s && fb === s) return true;
  const w = host(firma.web), z = host(ad.link); if (w && z && !PORTAL.test(w) && !PORTAL.test(z) && wurzel(z) === wurzel(w)) return true;
  const a = kern(ad.seite), b = kern(firma.name), l = label(w); if (a && a === b && a.length > 2) return true;
  if (l && (eng(marke(ad.seite)) === l || eng(s) === l || (label(z) === l && eng(firma.name).includes(l)))) return true;
  return enthaelt(a, b) || enthaelt(marke(ad.seite, firma.ort), marke(firma.name, firma.ort));
}
/* Ergebnis je Firma: status ja, nein oder fehler. roh = so viele Anzeigen standen da, fremd = von wem sie waren. v = Stand der Prüfung. */
export function bewerte(liste, firma, now = Date.now()) {
  const L = [], da = new Set(), F = new Set(), A = Array.isArray(liste) ? liste : []; for (const x of A) if (x && x.id && !da.has(x.id)) { da.add(x.id); if (gehoertZu(x, firma)) L.push(x); else if (x.seite && F.size < 3) F.add(x.seite); }
  return { ts: now, v: 2, status: L.length ? 'ja' : 'nein', n: L.length, roh: da.size, fremd: L.length ? [] : [...F], liste: L.sort((a, b) => (b.start || 0) - (a.start || 0)).slice(0, 12) };
}
/* „Keine Ads“ aus Versionen vor 2.5 ist nicht sicher und zählt als nicht geprüft */
export const alteAds = (a) => a.status === 'nein' && !(a.v >= 2);
export const adsOffen = (a) => !a || a.status === 'fehler' || alteAds(a);
export const biblioLink = (name, land = 'DE', ort = '', web = '') => `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=${encodeURIComponent(land)}&media_type=all&search_type=keyword_unordered&q=${encodeURIComponent(adsSuche(name, ort, web))}`;
