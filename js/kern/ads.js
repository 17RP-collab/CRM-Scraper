/* Facebook-Ads: Welche Anzeigen aus der Werbebibliothek gehören wirklich zu dieser Firma? Die Suche dort findet auch fremde. */
import { falte } from './text.js';
const FORM = /\b(gmbh|mbh|ug|haftungsbeschraenkt|ag|kg|kgaa|ohg|gbr|se|ek|e k|ev|e v|eg|partg|co|cie|inh|inhaber|inhaberin|ltd|llc|inc)\b/g;
export const kern = (n) => falte(n).replace(/[^a-z0-9]+/g, ' ').replace(FORM, ' ').replace(/\s+/g, ' ').trim();
export const suchName = (n) => String(n || '').replace(/[|–—•].*$/, '').replace(/\s+-\s+.*$/, '').replace(/\b(gmbh|mbh|ug|ag|kg|ohg|gbr|e\.\s?k\.?|e\.\s?v\.?|inh\.?.*)(?=\W|$)/gi, ' ').replace(/\(.*?\)|&\s*co\.?/gi, ' ').replace(/[\s,.&]+$/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || String(n || '').slice(0, 80);
export const host = (u) => { try { return new URL(/^https?:\/\//i.test(u) ? u : 'https://' + u).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; } };
const PORTAL = /(^|\.)(facebook|instagram|google|goo|linktr|youtube|tiktok|linkedin|whatsapp|wa|jimdosite|wixsite|business)\.[a-z.]+$/;
export const fbName = (u) => { const h = host(u); if (!/(^|\.)facebook\.com$/.test(h)) return ''; try { const p = new URL(/^https?:/i.test(u) ? u : 'https://' + u); return (p.searchParams.get('id') || p.pathname.split('/').filter(Boolean)[0] || '').toLowerCase(); } catch { return ''; } };
const ALLGEMEIN = new Set(['fotograf', 'fotografie', 'fotostudio', 'restaurant', 'friseur', 'autohaus', 'zahnarzt', 'zahnarztpraxis', 'immobilien', 'kosmetik', 'kosmetikstudio', 'fitnessstudio', 'handwerker', 'steuerberater', 'rechtsanwalt', 'physiotherapie', 'baeckerei', 'apotheke', 'marketing', 'photography', 'hairstyle', 'werkstatt']);
export function gehoertZu(ad, firma) {
  const fb = fbName(firma.facebook), s = fbName(ad.seiteUrl); if (fb && s && fb === s) return true;
  const w = host(firma.web); if (w && !PORTAL.test(w) && host(ad.link) === w) return true;
  const a = kern(ad.seite), b = kern(firma.name); if (!a || !b) return false; if (a === b) return a.length > 2;
  const [k, l] = a.length < b.length ? [a, b] : [b, a]; if (k.length < 6 || ALLGEMEIN.has(k)) return false;
  return ` ${l} `.includes(` ${k} `) && (k.includes(' ') || k.length >= 8);
}
/* Ergebnis je Firma: status ja, nein oder fehler */
export function bewerte(liste, firma, now = Date.now()) {
  const L = [], da = new Set(); for (const x of Array.isArray(liste) ? liste : []) if (x && x.id && !da.has(x.id) && gehoertZu(x, firma)) { da.add(x.id); L.push(x); }
  return { ts: now, status: L.length ? 'ja' : 'nein', n: L.length, liste: L.sort((a, b) => (b.start || 0) - (a.start || 0)).slice(0, 12) };
}
export const biblioLink = (name, land = 'DE') => `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=${encodeURIComponent(land)}&media_type=all&search_type=keyword_unordered&q=${encodeURIComponent(suchName(name))}`;
