/* Treffer aus dem Scraper: prüfen, filtern, Dubletten erkennen, ins CRM übernehmen. Alles von außen gilt als fremd und wird begrenzt. */
import { normTel, telOk, mailOk, mailArt, mailSort, waNr } from './kontakt.js';
import { falte, webOk, webKurz, instaName, instaLink } from './text.js';
import { naechste, punktOk } from './umkreis.js';
import { ugcScore, laengste } from './ugc.js';
import { kern, bewerte, adsOffen } from './ads.js';
import { adsDomain, pruefDaten, webMaengel, profilMaengel, warenText } from './check.js';
import { sprache } from './zeit.js';

const txt = (v, n = 160) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '');
const zahl = (v, a, b) => { const n = +v; return Number.isFinite(n) && n >= a && n <= b ? n : 0; };
export const idAus = (r) => { const s = txt(r.id || r.placeId, 120); return /^(0x[0-9a-f]+:0x[0-9a-f]+|[\w-]{6,120})$/i.test(s) ? 'g_' + s.replace(':', '_') : ''; };
/* Rohdaten vom Add-on in einen sauberen Treffer verwandeln, null wenn unbrauchbar */
export function sauber(r, mitte) {
  if (!r || typeof r !== 'object') return null; const id = idAus(r), name = txt(r.name); if (!id || !name) return null;
  const p = { lat: +r.lat, lng: +r.lng }, da = r.lat != null && r.lng != null && punktOk(p) && !(p.lat === 0 && p.lng === 0), a = r.adresse || {}, tel = normTel(txt(r.tel, 40)), seite = webOk(r.web), wo = seite ? new URL(seite).hostname : '', netz = /(^|\.)(instagram|facebook|fb)\.(com|me)$/.test(wo), insta = instaLink(instaName(seite));
  return { id, name, placeId: /^[\w-]{10,200}$/.test(r.placeId || '') ? r.placeId : '', kategorien: (Array.isArray(r.kategorien) ? r.kategorien : []).slice(0, 8).map((x) => txt(x, 80)).filter(Boolean), adresse: { str: txt(a.str, 120), plz: txt(a.plz, 12), ort: txt(a.ort, 80), land: /^[A-Z]{2}$/.test(a.land || '') ? a.land : '' }, lat: da ? p.lat : null, lng: da ? p.lng : null, km: da && mitte ? naechste(mitte, p) : null, tel: telOk(tel) ? tel : '', web: netz ? '' : seite, /* steht bei Google nur ein Profil, ist das keine Website */ social: insta ? { instagram: insta } : netz && /facebook|fb/.test(wo) ? { facebook: seite } : {}, sterne: Math.round(zahl(r.sterne, 0, 5) * 10) / 10, bewertungen: Math.round(zahl(r.bewertungen, 0, 1e7)), zu: !!r.zu, wort: txt(r.wort, 80),
    voll: !!r.voll, zeiten: (Array.isArray(r.zeiten) ? r.zeiten : []).slice(0, 7).map((z) => (Array.isArray(z) ? [txt(z[0], 20), txt(z[1], 80)] : [])).filter((z) => z[0] && z[1]), fotos: r.fotos == null || !Number.isFinite(+r.fotos) ? null : Math.max(0, Math.round(+r.fotos)), beschr: txt(r.beschr, 400), frei: !!r.frei };
}
/* Was auf der Website stand */
export function webDaten(r, web = '') {
  const o = { ts: Date.now(), ok: !!(r && r.ok), grund: txt(r && r.grund, 20) }, m = [...new Set(((r && r.mail) || []).map((x) => txt(x, 120).toLowerCase()).filter(mailOk))].slice(0, 5); const t = [...new Set(((r && r.tel) || []).map((x) => normTel(txt(x, 40))).filter(telOk))].slice(0, 3);
  const s = (r && r.social) || {}, soz = {}; for (const k of ['facebook', 'instagram', 'linkedin', 'tiktok', 'youtube']) if (webOk(s[k]) && new RegExp(`(^|\\.)${k}\\.com$`).test(new URL(webOk(s[k])).hostname)) soz[k] = webOk(s[k]); if (soz.instagram) { const n = instaName(soz.instagram); if (n) soz.instagram = instaLink(n); else delete soz.instagram; }
  const p = (r && r.person) || {}; return { ...o, mail: mailSort(m, web, { vor: txt(p.vor, 60), nach: txt(p.nach, 60) }), tel: t, social: soz, vor: txt(p.vor, 60), nach: txt(p.nach, 60), rolle: txt(p.rolle, 60), worte: txt(r && r.worte, 600), pruef: pruefDaten(r && r.pruef) };
}
export const adsDaten = (r, t) => {
  const L = ((r && r.liste) || []).slice(0, 60).map((x) => x && { id: /^\d{5,25}$/.test(String(x.id)) ? String(x.id) : '', seite: txt(x.seite, 120), seiteUrl: webOk(x.seiteUrl), start: zahl(x.start, 1e12, 4e12), text: txt(x.text, 400), titel: txt(x.titel, 160), link: webOk(x.link), wo: (Array.isArray(x.wo) ? x.wo : []).slice(0, 6).map((y) => txt(y, 24)).filter(Boolean), art: ['video', 'bild', 'karussell'].includes(x.art) ? x.art : '' }).filter((x) => x && x.id);
  return r && r.ok ? bewerte(L, { name: t.name, web: t.web, ort: t.ort || (t.adresse || {}).ort || '', facebook: socialVon(t).facebook || t.facebook || '' }) : { ts: Date.now(), status: 'fehler', n: 0, liste: [] };
};
export const mailVon = (t) => (t.www && t.www.mail[0]) || '';
export const mailArtVon = (t) => mailArt(mailVon(t), t.web, t.www || {});
export const socialVon = (t) => ({ ...((t.www && t.www.social) || {}), ...(t.social || {}) });
export const instaVon = (t) => instaName(socialVon(t).instagram);
export const telVon = (t) => t.tel || (t.www && t.www.tel[0]) || '';
export const adsFehler = (t) => !t.zu && !!t.ads && t.ads.status === 'fehler';
/* Zusätzliche Merkmale zum Filtern. Bei „lange“ zählt die Anzeige, die am längsten läuft. */
const EXTRA = { handy: (t) => !!(waNr(telVon(t)) || ((t.www || {}).tel || []).some(waNr)), lange: (t) => laengste(t.ads) >= 30, tiktok: (t) => !!socialVon(t).tiktok, bilder: (t) => !!t.ads && t.ads.status === 'ja' && t.ads.liste.some((x) => x.art) && !t.ads.liste.some((x) => x.art === 'video') };
export const FILTER0 = { mail: false, web: '', sterne: 0, minBew: 0, maxBew: 0, ads: '', gads: '', maengel: '', insta: '', shop: '', ware: '', kat: '', offen: '', neu: false, art: '', extra: '', frisch: '', kette: true, sort: 'chance', q: '' };
const TAGE = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'];
/* Öffnungszeiten von Google: [Tag, Zeiten]. wann ist sa, so oder jetzt. Ohne Angabe gilt die Firma als nicht offen. */
export function offen(zeiten, wann, now = new Date()) {
  const an = (n) => String(((zeiten || []).find((z) => String(z[0]).toLowerCase().startsWith(TAGE[(n + 7) % 7])) || [])[1] || ''), rund = (s) => /24 stunden|rund um die uhr/i.test(s);
  if (wann !== 'jetzt') { const s = an(wann === 'so' ? 0 : 6); return /\d/.test(s); }
  const m = now.getHours() * 60 + now.getMinutes(), Z = (s) => [...s.matchAll(/(\d{1,2})(?:[:.](\d\d))?\s*(?:Uhr\s*)?[–-]\s*(\d{1,2})(?:[:.](\d\d))?/g)].map((x) => [+x[1] * 60 + +(x[2] || 0), +x[3] * 60 + +(x[4] || 0)]), t = an(now.getDay());
  return rund(t) || Z(t).some(([a, b]) => (b > a ? m >= a && m < b : m >= a)) || Z(an(now.getDay() - 1)).some(([a, b]) => b <= a && m < b);
}
const stelle = (w, da, bekannt) => !w || (w === 'mit' ? !!da : !da && bekannt);
export function filtern(L, f, imCrm = () => false) {
  const q = falte(f.q || ''), P = (t) => (t.www && t.www.pruef) || {}, X = L.filter((t) => (!f.mail || mailVon(t)) && (f.web === 'mit' ? t.web : f.web === 'ohne' ? !t.web : true) && t.sterne >= (+f.sterne || 0) && t.bewertungen >= (+f.minBew || 0) && (!+f.maxBew || t.bewertungen <= +f.maxBew) && (!f.ads || (f.ads === 'offen' ? !t.zu && adsOffen(t.ads) && !adsFehler(t) : f.ads === 'fehler' ? adsFehler(t) : !adsOffen(t.ads) && t.ads.status === (f.ads === 'mit' ? 'ja' : 'nein'))) && (!f.gads || (t.gads && t.gads.status === (f.gads === 'mit' ? 'ja' : 'nein'))) && (!f.maengel || (f.maengel === 'web' ? webMaengel((t.www || {}).pruef).length >= 2 : f.maengel === 'frei' ? t.frei : true)) && stelle(f.insta, instaVon(t), t.www || !t.web) && stelle(f.shop, P(t).shop, t.www || !t.web) && (!f.ware || (P(t).ware || []).includes(f.ware)) && (!f.kat || t.kategorien.includes(f.kat)) && (!f.offen || offen(t.zeiten, f.offen)) && (!f.neu || !imCrm(t)) && (!f.art || (mailVon(t) && mailArtVon(t) === f.art)) && (!f.extra || (EXTRA[f.extra] || (() => true))(t)) && (!f.frisch || (f.frisch === 'neu') === !t.frueher) && (!q || falte(`${t.name} ${t.kategorien.join(' ')} ${t.adresse.ort} ${t.adresse.plz} ${instaVon(t)} ${warenText(P(t))} ${P(t).titel || ''} ${P(t).beschr || ''} ${(t.www || {}).worte || ''}`).includes(q)));
  const s = { chance: (a, b) => chance(b).punkte - chance(a).punkte, km: (a, b) => (a.km ?? 9e9) - (b.km ?? 9e9), bew: (a, b) => b.bewertungen - a.bewertungen, wenig: (a, b) => a.bewertungen - b.bewertungen, sterne: (a, b) => b.sterne - a.sterne || b.bewertungen - a.bewertungen, schwach: (a, b) => (a.sterne || 9) - (b.sterne || 9), ugc: (a, b) => ugcScore(b).punkte - ugcScore(a).punkte, ads: (a, b) => ((b.ads || {}).n || 0) - ((a.ads || {}).n || 0), name: (a, b) => a.name.localeCompare(b.name, 'de') }[f.sort] || (() => 0);
  return X.sort((a, b) => s(a, b) || a.name.localeCompare(b.name, 'de'));
}
/* Filialen einer Kette: gleiche Website. Die erste in der Liste steht für alle. Gibt [{ t, weitere }] zurück. */
export function ketten(L) { const m = new Map(), r = []; for (const t of L) { const d = adsDomain(t.web), g = d && m.get(d); if (g) g.weitere.push(t); else { const x = { t, weitere: [] }; if (d) m.set(d, x); r.push(x); } } return r; }
/* Kennt das CRM die Firma schon? Gleicher Google-Eintrag, gleiche Nummer, gleiche Website oder gleicher Name am gleichen Ort */
export function crmIndex(L) {
  const id = new Map(), x = new Map(); for (const l of L) { id.set(l.id, l); for (const k of schluessel({ name: l.name, tel: [l.tel, l.tel2], web: l.web, plz: l.f.plz, ort: l.f.ort })) if (!x.has(k)) x.set(k, l); }
  return (t) => id.get(t.id) || schluessel({ name: t.name, tel: [t.tel], web: t.web, plz: t.adresse.plz, ort: t.adresse.ort }).map((k) => x.get(k)).find(Boolean) || null;
}
export const schluessel = ({ name, tel, web, plz, ort }) => { const n = kern(name), o = plz || falte(ort), w = webKurz(web); return [...tel.filter((t) => t && t.length >= 8).map((t) => 't' + t), n && o && `n${n}|${o}`, n && w && `w${n}|${w}`].filter(Boolean); };
/* Aus einem Treffer den Kunden-Datensatz bauen. Eigene Eingaben bleiben unberührt, sie liegen getrennt in meta. */
export function kundeAus(t, alt, now = Date.now(), hat = {}) {
  const w = t.www || {}, a = alt && !alt.x ? alt : {};
  return { id: t.id, firma: t.name, branche: t.kategorien[0] || a.branche || t.wort, kategorien: t.kategorien, adresse: t.adresse, lat: t.lat, lng: t.lng, placeId: t.placeId, tel: [...new Set([t.tel, ...(w.tel || []), ...(a.tel || [])].filter(Boolean))].slice(0, 6), mail: [...new Set([...(w.mail || []), ...(a.mail || [])])].slice(0, 6), web: t.web || a.web || '', sterne: t.sterne, bewertungen: t.bewertungen, social: { ...(a.social || {}), ...socialVon(t) }, vorname: w.vor || a.vorname || '', nachname: w.nach || a.nachname || '', rolle: w.rolle || a.rolle || '', wort: t.wort, zeiten: t.zeiten && t.zeiten.length ? t.zeiten : a.zeiten || [], beschr: t.beschr || a.beschr || '', profil: t.voll ? profilMaengel(t, hat).map((x) => x[1]) : a.profil || null, pruef: w.pruef || a.pruef || null, quelle: 'Google Maps', zuerst: a.zuerst || now, gelesen: now };
}
/* Punkte je Merkmal: Schlüssel, Name, üblicher Wert. Ändern lassen sie sich in den Einstellungen, „scoreG“ hält nur die Abweichungen. */
export const SCORE = [['ohneweb', 'Keine Website', 20], ['wenig', 'Keine oder unter 20 Bewertungen', 12], ['schwach', 'Unter 4 Sterne', 12], ['gut', 'Ab 4,5 Sterne und 50 Bewertungen', 6], ['ads', 'Schaltet Facebook-Ads', 14], ['ohneads', 'Keine Facebook-Ads gefunden', 8], ['gads', 'Schaltet Google-Ads', 8], ['webm', 'Website mit Schwächen, höchstens', 14], ['frei', 'Google-Profil nicht beansprucht', 6], ['mail', 'E-Mail vorhanden', 10], ['tel', 'Telefonnummer vorhanden', 6]];
const ueblich = Object.fromEntries(SCORE.map(([k, , n]) => [k, n])); let G = ueblich;
export function scoreSetzen(v) { G = { ...ueblich }; for (const k of Object.keys(ueblich)) if (v && Number.isFinite(v[k])) G[k] = Math.max(-40, Math.min(40, Math.round(v[k]))); }
/* Lead-Score von 0 bis 100: Wie viel Bedarf hat die Firma, und wie gut ist sie erreichbar? Gilt für Treffer und für Kunden. */
export function chance(x) {
  const g = []; let p = 30; const plus = (n, t) => { if (!n) return; p += n; g.push(t); }, mail = x.www ? mailVon(x) : x.mail || '';
  if (!x.web) plus(G.ohneweb, 'Keine Website'); if (!x.sterne) plus(G.wenig, 'Noch keine Google-Bewertungen'); else if (x.bewertungen < 20) plus(G.wenig, `Erst ${x.bewertungen} Bewertungen`);
  if (x.sterne && x.sterne < 4) plus(G.schwach, `Nur ${x.sterne.toLocaleString(sprache.ort)} Sterne`); else if (x.sterne >= 4.5 && x.bewertungen >= 50) plus(G.gut, 'Gut bewertet, also gut im Geschäft');
  if (x.ads && x.ads.status === 'ja') plus(G.ads, 'Schaltet Ads, hat also Werbebudget'); else if (x.ads && !adsOffen(x.ads)) plus(G.ohneads, 'Keine Facebook-Ads gefunden');
  if (x.gads && x.gads.status === 'ja') plus(G.gads, 'Schaltet Google-Ads'); const wm = webMaengel(x.pruef || (x.www || {}).pruef); if (x.web && wm.length >= 2) plus(Math.round((G.webm * Math.min(14, 4 + wm.length * 2)) / 14), `Website mit ${wm.length} Schwächen`); if (x.frei) plus(G.frei, 'Google-Profil nicht beansprucht');
  if (mail) plus(G.mail, 'E-Mail vorhanden'); if (x.tel) plus(G.tel, 'Telefonnummer vorhanden');
  return { punkte: x.zu ? 0 : Math.max(0, Math.min(100, p)), gruende: x.zu ? ['Dauerhaft geschlossen'] : g };
}
export const mapsLink = (k) => (k.placeId ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(k.firma || k.name || '')}&query_place_id=${encodeURIComponent(k.placeId)}` : /^g_0x[0-9a-f]+_0x[0-9a-f]+$/i.test(k.id || '') ? `https://www.google.com/maps?cid=${BigInt(k.id.split('_')[2])}` : '');
