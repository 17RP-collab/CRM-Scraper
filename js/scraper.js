/* Ablauf des Scrapers: erst Google Maps, dann die Websites, dann die Facebook-Ads. Gelesen wird im Add-on, geprüft und gespeichert hier. */
import { ausschnitte, punktOk, radiusOk } from './kern/umkreis.js';
import { sauber, webDaten, adsDaten, filtern, FILTER0, crmIndex, kundeAus, mailVon } from './kern/treffer.js';
import { suchName } from './kern/ads.js';
import { adsDomain, gadsDaten, merkmale } from './kern/check.js';
import { suchworte } from './kern/presets.js';
import * as Sp from './speicher.js';
import { A, haken, setze, setzeMeta, setzeEinst, tu, neu, toast, mehrz, handy } from './ui/app.js';

export const EIN0 = { begriffe: '', ort: '', mitte: null, radius: 20, tiefe: 'normal', web: true, ads: true, gads: true, auch: true, land: 'DE' };
export const scEin = () => ({ ...EIN0, ...((A.s && A.s.scrape) || {}) });
export const MAX = 5000;
const WEB_GLEICH = 4, STUMM = 70e3, warte = (ms) => new Promise((r) => setTimeout(r, ms)), zufall = (a, b) => a + Math.random() * (b - a);
let senden = () => {}, lauf = 0, nr = Date.now() % 1e9; const offen = new Map();
const zeig = () => haken.scraper && haken.scraper();
export const scLaeuft = () => !!((A.sc && A.sc.status === 'laeuft') || A.adsLauf);

/* ---------- Speichern: verschlüsselt auf dem Gerät, damit nach dem Neuladen nichts weg ist ---------- */
let mt = 0; const merken = () => { if (A.uebung) return; clearTimeout(mt); mt = setTimeout(() => { const s = A.sc; if (A.uebung) return; Sp.geheim.set('scrape', s ? { ...s, hindernis: '', status: s.status === 'laeuft' ? 'pause' : s.status } : null).catch(() => {}); }, 1500); };
export async function scraperStart(s) { senden = s; if (!A.sc) try { const x = await Sp.geheim.get('scrape'); if (x && x.T && !A.sc && !A.uebung) { A.sc = x; zeig(); } } catch { /* dann eben leer */ } }

/* ---------- Aufträge an das Add-on ---------- */
function auftrag(job, teil) {
  return new Promise((ok) => {
    const n = ++nr, o = { teil, fertig: (r) => { clearTimeout(o.uhr); offen.delete(n); ok(r); }, wach: () => { clearTimeout(o.uhr); o.uhr = setTimeout(() => o.fertig({ ok: false, grund: 'stumm' }), STUMM); } };
    offen.set(n, o); o.wach(); senden({ art: 'job', job: { ...job, nr: n } });
  });
}
export function ausAddon(d) {
  const o = offen.get(d.nr);
  if (d.art === 'hindernis') { if (o) clearTimeout(o.uhr); const h = ['consent', 'captcha', 'login'].includes(d.was) ? d.was : 'captcha'; if (A.sc) A.sc.hindernis = h; if (A.adsLauf) A.adsLauf.hindernis = h; return zeig(); }
  if (!o) return; if ((A.sc || {}).hindernis) A.sc.hindernis = ''; if (A.adsLauf) A.adsLauf.hindernis = '';
  if (d.art === 'fertig') { if (d.liste && o.teil) o.teil(d.liste); return o.fertig({ ok: !!d.ok, grund: String(d.grund || '').slice(0, 20), erg: d.erg }); }
  o.wach(); if (d.art === 'teil' && o.teil) o.teil(d.liste);
}
const GRUND = { zu: 'Der Scraper-Tab wurde geschlossen.', stumm: 'Das Add-on antwortet nicht. Lade die Seite neu und prüf unter chrome://extensions, ob es an ist.', format: 'Die Seite ließ sich nicht lesen. Vielleicht hat sich dort etwas geändert.', netz: 'Die Seite war nicht erreichbar.', alt: 'Das Add-on hat den Auftrag nicht angenommen. Bitte die neueste Version laden.' };

/* ---------- Der Lauf ---------- */
export const plan = (e) => { const z = e.mitte && punktOk(e.mitte) ? ausschnitte(e.mitte, e.radius, e.tiefe) : []; return suchworte(e.begriffe, e.auch).flatMap((q) => z.map((x) => ({ q, ...x }))); };
export const alle = () => (A.sc ? Object.values(A.sc.T) : []);
const nachFilter = (f) => { const L = filtern(alle(), { ...FILTER0, ...(A.scf || {}), ads: '', mail: false, gads: '', maengel: '', insta: '', shop: '', ware: '' }); const s = new Set(L.map((t) => t.id)); return [...L, ...alle().filter((t) => !s.has(t.id))].filter(f); };
const willWeb = (t) => t.web && !t.www && !t.zu, willGads = (t) => !t.zu && adsDomain(t.web) && (!t.gads || (t.gads.status === 'fehler' && !t.gadsZwei)), willAds = (t) => !t.zu && (!t.ads || (t.ads.status === 'fehler' && !t.adsZwei));
export const offenes = () => { const s = A.sc; return s ? { maps: Math.max(0, s.plan.length - s.i), web: alle().filter(willWeb).length, gads: alle().filter(willGads).length, ads: alle().filter(willAds).length } : { maps: 0, web: 0, gads: 0, ads: 0 }; };
export function starten(ein) {
  const e = { ...ein, radius: radiusOk(ein.radius) }, p = plan(e); if (!p.length) return; scStopp(); const lf = { ts: Date.now(), begriffe: e.begriffe, ort: e.ort, mitte: e.mitte, radius: e.radius, land: e.land }, gl = (x) => `${x.begriffe}|${x.ort}|${x.radius}|${x.ort ? '' : JSON.stringify(x.mitte)}`.toLowerCase(); tu(() => { setzeEinst('scrape', e); setzeEinst('laeufe', [lf, ...A.s.laeufe.filter((x) => gl(x) !== gl(lf))].slice(0, 10)); }, '');
  A.sc = { ein: e, plan: p, i: 0, T: {}, status: 'pause', phase: 'maps', modus: 'json', meldung: '', hindernis: '', ts: Date.now(), draussen: 0 }; A.scw = new Set(); if (A.uebung) return uebungsLauf(); treibe();
}
export function weiter(was) { const s = A.sc; if (!s || s.status === 'laeuft') return; if (was) s.ein = { ...s.ein, [was]: true }; if (A.uebung) return uebungsLauf(); treibe(); }
export function scStopp(meldung = '') { lauf++; for (const o of [...offen.values()]) o.fertig({ ok: false, grund: 'stopp' }); if (A.sc && A.sc.status === 'laeuft') { A.sc.status = 'pause'; A.sc.meldung = meldung; A.sc.hindernis = ''; } if (A.adsLauf) A.adsLauf = null; senden({ art: 'stopp' }); merken(); zeig(); }
export const fensterZeigen = () => senden({ art: 'fenster' });
export const erlauben = () => senden({ art: 'erlauben' });

async function treibe() {
  if (!A.addon) { A.sc.meldung = 'Das Add-on ist nicht verbunden.'; return zeig(); }
  if (A.adsLauf) scStopp(); const s = A.sc, meine = ++lauf, lebt = () => lauf === meine; s.status = 'laeuft'; s.meldung = ''; let fehl = 0;
  const aus = (g) => { if (lebt()) scStopp(GRUND[g] || GRUND.netz); };
  zeig(); s.phase = 'maps';
  while (lebt() && s.i < s.plan.length) {
    const z = s.plan[s.i], r = await auftrag({ art: 'maps', q: z.q, lat: z.lat, lng: z.lng, r: z.r, land: s.ein.land, modus: s.modus }, (L) => aufnehmen(s, L, z.q)); if (!lebt()) return;
    if (r.ok) { s.i++; fehl = 0; } else if (r.grund === 'zu' || r.grund === 'alt') return aus(r.grund); else if (r.grund === 'format' && s.modus === 'json') s.modus = 'dom'; else if (++fehl >= 4) return aus(r.grund); else if (fehl % 2 === 0) s.i++;
    merken(); zeig(); if (Object.keys(s.T).length >= MAX) { s.i = s.plan.length; toast(`Bei ${MAX} Firmen ist Schluss. Übernimm sie und starte eine neue Suche.`, [], 8000); } if (s.i < s.plan.length) await warte(zufall(900, 2200));
  }
  if (lebt() && s.ein.web && A.addonWeb) {
    s.phase = 'web'; zeig();
    const eins = async () => { for (let t; lebt() && (t = nachFilter((x) => willWeb(x) && !x.dran)[0]);) { t.dran = 1; const r = await auftrag({ art: 'web', url: t.web }); delete t.dran; if (!lebt()) return; t.www = webDaten({ ...(r.erg || {}), ok: r.ok, grund: r.grund }); merken(); zeig(); } };
    await Promise.all(Array.from({ length: WEB_GLEICH }, eins));
  }
  if (lebt() && s.ein.gads && alle().some(willGads)) {
    s.phase = 'gads'; fehl = 0; zeig(); let t;
    while (lebt() && (t = nachFilter(willGads)[0])) {
      const r = await auftrag({ art: 'gads', domain: adsDomain(t.web), land: t.adresse.land || s.ein.land }); if (!lebt()) return; if (r.grund === 'zu') return aus(r.grund);
      if (t.gads) t.gadsZwei = 1; t.gads = gadsDaten({ ok: r.ok, liste: (r.erg || {}).liste }); fehl = r.ok ? 0 : fehl + 1; merken(); zeig(); if (r.grund === 'alt' || fehl >= 4) { toast('Der Google-Ads-Check klappt gerade nicht und wird übersprungen.', [], 7000); break; } await warte(zufall(800, 1800));
    }
  }
  if (lebt() && s.ein.ads) {
    s.phase = 'ads'; fehl = 0; zeig(); let t;
    while (lebt() && (t = nachFilter(willAds)[0])) {
      const an = Date.now(), r = await auftrag({ art: 'ads', q: suchName(t.name), land: t.adresse.land || s.ein.land }); if (!lebt()) return; if (r.grund === 'zu' || r.grund === 'alt') return aus(r.grund);
      if (t.ads) t.adsZwei = 1; t.ads = adsDaten({ ok: r.ok, liste: (r.erg || {}).liste }, t); fehl = r.ok ? 0 : fehl + 1; merken(); zeig(); if (fehl >= 4) return aus(r.grund);
      await warte(zufall(1500, 3500)); s.adsMs = Math.round((s.adsMs || 7000) * 0.7 + (Date.now() - an) * 0.3);
    }
  }
  if (lebt()) { s.status = 'fertig'; s.meldung = ''; s.ende = Date.now(); senden({ art: 'fertigAlles' }); merken(); zeig(); toast(`Fertig: ${mehrz(alle().length, 'Firma', 'Firmen')} gefunden.`, [], 6000); }
}
/* Nur saubere Treffer im Umkreis. Dieselbe Firma aus zwei Ausschnitten zählt einmal. */
function aufnehmen(s, L, wort) {
  if (!Array.isArray(L)) return; for (const r of L.slice(0, 200)) { const t = sauber({ ...r, wort }, s.ein.mitte); if (!t) continue; if (t.km != null && t.km > s.ein.radius) { s.draussen++; continue; } const alt = s.T[t.id]; if (alt) { for (const k of ['tel', 'web', 'sterne', 'bewertungen']) if (!alt[k] && t[k]) alt[k] = t[k]; continue; } if (Object.keys(s.T).length < MAX) s.T[t.id] = t; }
  merken(); zeig();
}

/* ---------- Ins CRM ---------- */
export function uebernehmen(ids) {
  const im = crmIndex(A.L), hat = merkmale(alle()), n = { neu: 0, alt: 0, da: 0, sperre: 0 };
  tu(() => { for (const id of ids) { const t = A.sc.T[id]; if (!t) continue; const alt = im(t); if (alt && alt.sperre) { n.sperre++; continue; } if (alt && alt.id !== t.id) n.da++; else { setze('kunden', kundeAus(t, alt && alt.k, Date.now(), hat)); alt ? n.alt++ : n.neu++; } const z = alt ? alt.id : t.id; if (t.ads && t.ads.status !== 'fehler') setzeMeta(z, 'ads', t.ads); if (t.gads && t.gads.status !== 'fehler') setzeMeta(z, 'gads', t.gads); } },
    () => [n.neu && `${mehrz(n.neu, 'Firma', 'Firmen')} übernommen`, n.alt && `${n.alt} aktualisiert`, n.da && `${n.da} gab es schon`, n.sperre && `${n.sperre} auf der Sperrliste`].filter(Boolean).join(', ') || 'Nichts ausgewählt');
  return n;
}
/* ---------- Prüfen für Kunden, die schon im CRM stehen: Facebook-Ads, Google-Ads oder die Website ---------- */
const CHECK = {
  ads: { geht: () => true, job: (l) => ({ art: 'ads', q: suchName(l.firma || l.name), land: land(l) }), nimm: (l, r) => { const a = adsDaten({ ok: r.ok, liste: (r.erg || {}).liste }, { name: l.firma || l.name, web: l.web, facebook: l.f.facebook }); if (r.ok || !l.ads) setzeMeta(l.id, 'ads', a); }, pause: [1500, 3500] },
  gads: { geht: (l) => !!adsDomain(l.web), nein: 'Dafür braucht die Firma eine eigene Website.', job: (l) => ({ art: 'gads', domain: adsDomain(l.web), land: land(l) }), nimm: (l, r) => { if (r.ok || !l.gads) setzeMeta(l.id, 'gads', gadsDaten({ ok: r.ok, liste: (r.erg || {}).liste })); }, pause: [800, 1800] },
  web: { geht: (l) => !!l.web, nein: 'Dafür braucht die Firma eine Website.', job: (l) => ({ art: 'web', url: l.web }), nimm: (l, r) => { const w = webDaten({ ...(r.erg || {}), ok: r.ok, grund: r.grund }); if (w.pruef) setzeMeta(l.id, 'pruef', w.pruef); if (!l.mail && w.mail[0]) setzeMeta(l.id, 'd_mail', { w: w.mail[0], ts: Date.now() }); if (!l.f.instagram && w.social.instagram) setzeMeta(l.id, 'd_instagram', { w: w.social.instagram, ts: Date.now() }); }, pause: [200, 600], einzeln: true },
};
const land = (l) => (l.k.adresse && l.k.adresse.land) || 'DE';
export async function pruefen(ids, art = 'ads') {
  const C = CHECK[art]; if (A.uebung) return toast('Im Übungsmodus wird nichts geöffnet.'); if (handy() || !A.addon) return toast('Dafür brauchst du das Add-on in Chrome am Mac.'); if (scLaeuft()) return toast('Der Scraper läuft gerade. Warte, bis er fertig ist.'); if (art === 'web' && !A.addonWeb) { erlauben(); return toast('Erlaub dem Add-on einmal, Websites zu lesen. Danach noch einmal klicken.', [], 7000); }
  ids = ids.filter((i) => A.je[i] && C.geht(A.je[i])); if (!ids.length) return toast(C.nein || 'Hier gibt es nichts zu prüfen.');
  const meine = ++lauf, x = (A.adsLauf = { n: ids.length, i: 0, art, hindernis: '' }); let fehl = 0, gut = 0; neu();
  for (const id of ids) {
    const l = A.je[id]; if (!l) { x.i++; continue; } const r = await auftrag(C.job(l)); if (lauf !== meine) return neu();
    if (r.grund === 'zu' || r.grund === 'alt') { A.adsLauf = null; neu(); return toast(GRUND[r.grund]); }
    C.nimm(l, r); if (r.ok) gut++; x.i++; fehl = r.ok || C.einzeln ? 0 : fehl + 1; neu(); if (fehl >= 3) { A.adsLauf = null; neu(); senden({ art: 'fertigAlles' }); return toast(GRUND[r.grund] || GRUND.netz, [], 7000); } if (x.i < ids.length) await warte(zufall(...C.pause)); if (lauf !== meine) return neu();
  }
  A.adsLauf = null; senden({ art: 'fertigAlles' }); neu(); toast(ids.length === 1 ? (gut ? 'Geprüft' : 'Die Seite war nicht erreichbar.') : `${gut} von ${ids.length} Kunden geprüft`);
}
/* Übungsmodus: erfundene Treffer, das Add-on wird nicht gebraucht */
async function uebungsLauf() {
  const { treffer } = await import('./uebung.js'), s = A.sc, meine = ++lauf; s.status = 'laeuft'; zeig(); const L = treffer(s.ein);
  while (s.i < s.plan.length) { await warte(120); if (lauf !== meine) return; const n = Math.ceil(L.length / s.plan.length); aufnehmen(s, L.slice(s.i * n, (s.i + 1) * n), s.plan[s.i].q); s.i++; }
  for (const ph of ['web', 'gads', 'ads']) { s.phase = ph; if (!s.ein[ph]) continue; for (const t of alle()) { const r = L.find((x) => 'g_' + x.id.replace(':', '_') === t.id); await warte(25); if (lauf !== meine) return; if (ph === 'web' && t.web) t.www = webDaten({ ok: true, ...r.uebWeb }); if (ph === 'gads' && t.web) t.gads = gadsDaten({ ok: true, liste: r.uebGads }); if (ph === 'ads') t.ads = adsDaten({ ok: true, liste: r.uebAds }, t); zeig(); } }
  s.status = 'fertig'; zeig();
}
export const hatMail = mailVon;
