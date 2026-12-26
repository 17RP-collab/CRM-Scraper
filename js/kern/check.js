/* Website-Check, Google-Profil-Check und Google-Ads: aus Rohdaten werden Gesprächsaufhänger. Nur, was belegt ist. */
import { host } from './ads.js';
import { sprache } from './zeit.js';
const txt = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : ''), zahl = (v, max) => { const n = Math.round(+v); return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0; };
/* Was die Firma verkauft. Die Wörter dazu sucht web-lesen.js auf der Startseite. */
export const WAREN = { kleidung: 'Kleidung', schuhe: 'Schuhe', flaschen: 'Trinkflaschen', messer: 'Messer', zelte: 'Zelte und Schlafsäcke', rucksack: 'Rucksäcke', camping: 'Campingbedarf', survival: 'Survival und Bushcraft', klettern: 'Kletterausrüstung', angeln: 'Angelbedarf', jagd: 'Jagdbedarf', rad: 'Fahrräder', licht: 'Stirn- und Taschenlampen' };
export const warenText = (p) => ((p && p.ware) || []).map((k) => WAREN[k]).filter(Boolean).join(', ');
export function pruefDaten(p, now = Date.now()) {
  if (!p || typeof p !== 'object') return null; const b = Object.fromEntries(['https', 'mobil', 'impressum', 'daten', 'leer', 'analyse', 'pixel', 'termin', 'formular', 'shop', 'kform', 'kseite'].map((k) => [k, p[k] === true])); if (typeof p.kform !== 'boolean') { delete b.kform; delete b.kseite; } /* ältere Prüfung ohne diese Angabe */
  return { ts: now, ...b, ware: (Array.isArray(p.ware) ? p.ware : []).filter((k, i, L) => typeof k === 'string' && Object.hasOwn(WAREN, k) && L.indexOf(k) === i), titel: txt(p.titel, 160), beschr: txt(p.beschr, 300), system: txt(p.system, 20), jahr: +p.jahr >= 1995 && +p.jahr <= 2100 ? Math.round(+p.jahr) : 0, ms: zahl(p.ms, 6e5), kb: zahl(p.kb, 1e5) };
}
/* Mängel als [Gewicht, Text]. Baut sich die Seite erst im Browser auf (leer), sind fehlende Texte kein Beweis. */
export function webMaengel(p, now = new Date()) {
  if (!p) return []; const L = [], plus = (g, t) => L.push([g, t]), voll = !p.leer;
  if (!p.https) plus(3, 'Kein HTTPS, der Browser zeigt „Nicht sicher“'); if (!p.mobil) plus(3, 'Nicht für Handys angepasst');
  if (voll && !p.impressum) plus(3, 'Kein Impressum gefunden'); if (voll && !p.daten) plus(2, 'Keine Datenschutzerklärung gefunden');
  if (p.jahr && now.getFullYear() - p.jahr >= 3) plus(2, `Copyright steht noch auf ${p.jahr}`); if (!p.titel) plus(2, 'Kein Seitentitel für Google'); if (!p.beschr) plus(1, 'Keine Beschreibung für die Google-Suche'); if (p.ms > 4000) plus(2, `Lädt langsam, ${(p.ms / 1000).toLocaleString(sprache.ort, { maximumFractionDigits: 1 })} Sekunden`);
  if (voll && p.kform === false && p.kseite) plus(1, 'Kein Kontaktformular gefunden');
  return L.sort((a, b) => b[0] - a[0]);
}
/* Die Prüfliste: [Stand, Punkt, Erklärung]. Stand ist ok, nein oder offen, wenn es sich nicht sicher sagen lässt. */
export function webListe(p, now = new Date()) {
  if (!p) return []; const t = (gut, name, ja, nein, sicher = true) => (gut ? ['ok', name, ja] : sicher ? ['nein', name, nein] : ['offen', name, 'Ließ sich nicht sicher prüfen']), voll = !p.leer;
  return [t(p.https, 'Sichere Verbindung (SSL)', 'Verschlüsselt mit HTTPS', 'Der Browser zeigt „Nicht sicher“'), t(p.mobil, 'Handy', 'Für Handys angepasst', 'Nicht für Handys angepasst'), t(p.impressum, 'Impressum', 'Gefunden', 'Nicht gefunden', voll), t(p.daten, 'Datenschutzerklärung', 'Gefunden', 'Nicht gefunden', voll),
    t(p.kform, 'Kontaktformular', 'Gefunden', 'Nicht gefunden', voll && p.kform === false && p.kseite), t(p.titel && p.beschr, 'Google-Suche', 'Titel und Beschreibung da', !p.titel ? 'Kein Seitentitel' : 'Keine Beschreibung'), ...(p.ms ? [t(p.ms <= 4000, 'Ladezeit', `${(p.ms / 1000).toLocaleString(sprache.ort, { maximumFractionDigits: 1 })} Sekunden`, `Langsam, ${(p.ms / 1000).toLocaleString(sprache.ort, { maximumFractionDigits: 1 })} Sekunden`)] : []), ...(p.jahr ? [t(now.getFullYear() - p.jahr < 3, 'Aktualität', `Copyright ${p.jahr}`, `Copyright steht noch auf ${p.jahr}`)] : [])];
}
export const webGut = (p) => (p ? [p.system && `gebaut mit ${p.system}`, p.shop && 'Online-Shop', p.ware && p.ware.length && `verkauft ${warenText(p)}`, p.termin && 'Online-Termine', p.analyse && 'Besucherzählung', p.pixel && 'Facebook-Pixel'].filter(Boolean) : []);
/* Fehlt eine Angabe bei allen Firmen, liefert Google sie gerade nicht mit. Dann ist sie auch kein Mangel. */
export const merkmale = (T) => ({ zeiten: T.some((t) => t.zeiten && t.zeiten.length), beschr: T.some((t) => t.beschr), fotos: T.some((t) => t.fotos != null) });
export function profilMaengel(t, hat) {
  if (!t.voll || t.zu) return []; const L = [], plus = (g, x) => L.push([g, x]);
  if (t.frei) plus(3, 'Google-Profil ist noch nicht beansprucht'); if (!t.web) plus(3, t.social && Object.keys(t.social).length ? 'Im Google-Profil steht nur Social Media statt einer Website' : 'Keine Website im Google-Profil'); if (!t.tel) plus(2, 'Keine Telefonnummer im Google-Profil'); if (hat.zeiten && !t.zeiten.length) plus(2, 'Keine Öffnungszeiten eingetragen');
  if (hat.fotos && t.fotos != null && t.fotos < 10) plus(2, t.fotos ? `Nur ${t.fotos} ${t.fotos === 1 ? 'Foto' : 'Fotos'}` : 'Keine Fotos'); if (hat.beschr && !t.beschr) plus(1, 'Keine Beschreibung im Google-Profil'); if (!t.bewertungen) plus(2, 'Noch keine Bewertungen'); else if (t.bewertungen < 20) plus(1, `Erst ${t.bewertungen} Bewertungen`); if (t.sterne && t.sterne < 4) plus(2, `Nur ${t.sterne.toLocaleString(sprache.ort)} Sterne`);
  return L.sort((a, b) => b[0] - a[0]);
}
/* Google-Ads: Das Transparenzcenter zeigt auch alte Anzeigen. Aktiv heißt: in den letzten 14 Tagen gezeigt. */
const PORTAL = /(^|\.)(facebook|instagram|google|goo|linktr|youtube|tiktok|linkedin|whatsapp|wa|jimdosite|jimdofree|wixsite|business|wordpress|blogspot|github|gelbeseiten|11880|dasoertliche|treatwell|lieferando|booking|tripadvisor)\.[a-z.]+$/;
export const adsDomain = (web) => { const h = host(web); return h && !PORTAL.test(h) && /^[a-z0-9.-]+\.[a-z0-9-]{2,}$/.test(h) ? h : ''; };
export function gadsDaten(r, now = Date.now()) {
  if (!r || !r.ok) return { ts: now, status: 'fehler', n: 0, liste: [] }; const da = new Set(), z = (x) => (+x > 1.3e12 && +x < 4e12 ? +x : 0);
  const L = (Array.isArray(r.liste) ? r.liste : []).slice(0, 60).map((x) => (x && /^AR\d{1,30}$/.test(x.konto) && /^CR\d{1,30}$/.test(x.id) && !da.has(x.id) && da.add(x.id) ? { konto: x.konto, id: x.id, art: txt(x.art, 10), name: txt(x.name, 120), von: z(x.von), bis: z(x.bis) } : null)).filter(Boolean), an = L.filter((x) => !x.bis || x.bis > now - 14 * 864e5);
  return { ts: now, status: an.length ? 'ja' : 'nein', n: an.length, frueher: L.length - an.length, liste: (an.length ? an : L).slice(0, 12) };
}
export const gadsLink = (web, land = 'DE') => `https://adstransparency.google.com/?region=${encodeURIComponent(land)}&domain=${encodeURIComponent(host(web))}`;
export const gadsAnzeige = (x) => `https://adstransparency.google.com/advertiser/${encodeURIComponent(x.konto)}/creative/${encodeURIComponent(x.id)}`;
