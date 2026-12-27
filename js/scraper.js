/* Ablauf des Scrapers: erst Google Maps, nebenher die Websites, dann Facebook-Ads und Google-Ads. Gelesen wird im Add-on, geprüft und gespeichert hier. */
import { ausschnitte, punktOk, radiusOk } from './kern/umkreis.js';
import { sauber, webDaten, adsDaten, filtern, FILTER0, crmIndex, kundeAus, mailVon } from './kern/treffer.js';
import { adsSuche, adsOffen, alteAds } from './kern/ads.js';
import { adsDomain, gadsDaten, merkmale } from './kern/check.js';
import { suchworte } from './kern/presets.js';
import * as Sp from './speicher.js';
import { A, haken, setze, setzeMeta, setzeEinst, tu, neu, toast, mehrz, handy } from './ui/app.js';

export const EIN0 = { begriffe: '', ort: '', mitte: null, radius: 20, tiefe: 'normal', web: true, ads: true, gads: true, auch: true, nurAds: false, land: 'DE', orte: null, suche: '' };
export const scEin = () => ({ ...EIN0, ...((A.s && A.s.scrape) || {}) });
export const MAX = 5000;
const WEB_GLEICH = 4, STUMM = 70e3, warte = (ms) => new Promise((r) => setTimeout(r, ms)), zufall = (a, b) => a + Math.random() * (b - a);
let senden = () => {}, lauf = 0, nr = Date.now() % 1e9; const offen = new Map();
const zeig = () => haken.scraper && haken.scraper();
export const scLaeuft = () => !!((A.sc && A.sc.status === 'laeuft') || A.adsLauf || A.stLauf);

/* ---------- Speichern: verschlüsselt auf dem Gerät, damit nach dem Neuladen nichts weg ist ---------- */
/* Gespeichert wird im festen Takt, nicht erst wenn Ruhe ist: Beim Lesen der Websites kommt ständig etwas Neues, Ruhe gibt es dann nie. */
let mt = 0, takt = 1500, sl = null, wieder = false, fehlS = 0, stand = '', bereit = false, bereitOk = () => {}; const bereitP = new Promise((ok) => { bereitOk = ok; });
const merken = (sofort) => { if (A.uebung || !bereit) return; if (sofort) { clearTimeout(mt); mt = 0; return void ablegen(); } if (!mt) mt = setTimeout(ablegen, takt); };
function ablegen() {
  mt = 0; if (A.uebung || !bereit) return sl; if (sl) { wieder = true; return sl; }
  sl = (async () => {
    const an = Date.now(); try { await sperre(schreiben); fehlS = 0; } catch (e) { if (++fehlS === 3 && A.sc) { scStopp(); A.sc.meldung = /quota/i.test(e.name + e.message) ? 'Der Speicher ist voll, neue Treffer werden nicht gespeichert. Lade sie als CSV und lass die App so lange offen.' : 'Die Treffer lassen sich gerade nicht speichern. Lade sie als CSV und lass die App so lange offen.'; zeig(); } if (fehlS < 3) wieder = true; }
    takt = Math.min(1e4, Math.max(1500, (Date.now() - an) * 8)); sl = null; if (wieder) { wieder = false; merken(); }
  })(); return sl;
}
const sperre = (f) => (navigator.locks ? navigator.locks.request('lcc-treffer', f) : f());
async function schreiben() {
  if (sneu) { sneu = false; await Sp.geheim.set('gesehen', gesehen); }
  /* Hat ein anderes Fenster inzwischen gespeichert, erst zusammenführen. Ein älterer Stand ersetzt nie einen neueren. */
  if (!A.sc || A.uebung) return; const da = (await Sp.geheim.get('scrapeStand')) || ''; if (da !== stand) { stand = da; const x = await Sp.geheim.get('scrape'); if (x && x.T && !mischen(x)) return; }
  const s = A.sc; if (!s || A.uebung) return; const lief = s.status === 'laeuft', n = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; await Sp.geheim.setzeAlle({ scrape: { ...s, hindernis: '', lief: lief ? Date.now() : 0, status: lief ? 'pause' : s.status }, scrapeStand: n }); stand = n;
}
/* false: Der gespeicherte Lauf ist neuer als der hier, dann gilt er */
function mischen(x) {
  const s = A.sc; if (s && x.ts !== s.ts) { if (x.ts < s.ts || s.status === 'laeuft') return true; A.sc = x; zeig(); return false; } if (!s) return false;
  for (const [id, t] of Object.entries(x.T)) { const m = s.T[id]; if (!m) s.T[id] = t; else for (const k of ['www', 'ads', 'gads']) if (!m[k] && t[k]) m[k] = t[k]; } if (s.status !== 'laeuft' && x.i > s.i) { s.i = x.i; s.status = x.status; s.phase = x.phase; } zeig(); return true;
}
/* Zurück im Fenster: Hat ein anderes weiter gescrapt, den neuen Stand zeigen */
export async function trefferNeu() { if (A.uebung || !bereit || sl || (A.sc && A.sc.status === 'laeuft')) return; const da = (await Sp.geheim.get('scrapeStand').catch(() => stand)) || ''; if (da === stand) return; const x = await Sp.geheim.get('scrape').catch(() => null); if (A.uebung || (A.sc && A.sc.status === 'laeuft')) return; if (x && x.T) { if (A.sc) mischen(x); else { A.sc = x; zeig(); } } stand = da; }
export const trefferSichern = () => (bereit && A.sc ? ablegen() : null);
export const trefferDa = () => Promise.race([bereitP, warte(15e3)]);
export async function verwerfen() { scStopp(); A.sc = null; clearTimeout(mt); mt = 0; if (sl) await sl; wieder = false; clearTimeout(mt); mt = 0; if (!A.uebung) await sperre(async () => { stand = ''; await Sp.geheim.setzeAlle({ scrape: null, scrapeStand: null }); }); }
addEventListener('pagehide', () => { if (scLaeuft() || mt) ablegen(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mt) merken(true); } else trefferNeu(); });
export async function scraperStart(s) {
  senden = s; try { gesehen = (await Sp.geheim.get('gesehen')) || {}; } catch { /* dann eben leer */ }
  try { stand = (await Sp.geheim.get('scrapeStand')) || ''; const x = await Sp.geheim.get('scrape'); if (x && x.T && !A.sc && !A.uebung) { for (const t of Object.values(x.T)) if (t.ads && alteAds(t.ads)) t.ads = null; A.sc = x; for (const k of Object.keys(x.T)) if (!gesehen[k]) { gesehen[k] = x.ts; sneu = true; } zeig(); } } catch { await Sp.geheim.beiseite('scrape').catch(() => {}); /* nicht lesbar: beiseite legen statt überschreiben */ }
  bereit = true; bereitOk(); if (sneu) merken(); vonSelbst();
}
/* Wurde Chrome oder die Seite mitten im Lauf geschlossen, geht es beim nächsten Öffnen von selbst weiter. Angehaltenes bleibt angehalten. */
export async function vonSelbst() { const s = A.sc; if (!s || !s.lief || !A.addon || A.uebung || s.status === 'laeuft') return; const alt = Date.now() - s.lief; s.lief = 0; if (alt > 864e5 || !(await schlossHolen())) return; toast('Der Scraper macht da weiter, wo er aufgehört hat.', [['Anhalten', () => scStopp()]], 9000); if (A.sc === s && s.status !== 'laeuft') treibe(); }
/* Welche Firmen kamen schon in früheren Suchen vor? Nur Kennung und Tag, für „neu seit der letzten Suche“. */
let gesehen = {}, sneu = false; const SEHMAX = 60000;
/* Nur ein Fenster darf scrapen, sonst kämen sich zwei in die Quere */
let schloss = null; export const schlossHolen = () => { if (schloss || !navigator.locks) return Promise.resolve(true); return new Promise((ok) => { navigator.locks.request('lcc-scraper', { ifAvailable: true }, (l) => { if (!l) { ok(false); return undefined; } return new Promise((frei) => { schloss = frei; ok(true); }); }).catch(() => ok(true)); }); };
export const schlossFrei = () => setTimeout(() => { if (schloss && !scLaeuft()) { schloss(); schloss = null; } }, 1500);

/* ---------- Aufträge an das Add-on ---------- */
export function auftrag(job, teil) {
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
export const GRUND = { zu: 'Der Scraper-Tab wurde geschlossen.', stumm: 'Das Add-on antwortet nicht. Lade die Seite neu und prüf unter chrome://extensions, ob es an ist.', format: 'Die Seite ließ sich nicht lesen. Vielleicht hat sich dort etwas geändert.', netz: 'Die Seite war nicht erreichbar.', probe: 'Die Werbebibliothek von Facebook zeigt gerade nichts an, auch nicht für eine Firma, die sicher wirbt. Darum gilt jetzt niemand als „keine Ads“. Öffne facebook.com/ads/library einmal selbst in Chrome, bestätige die Fragen dort und klick dann hier auf „Weiter“.', bremse: 'Facebook bremst gerade, weil es viele Abfragen waren. Warte etwa eine Stunde und klick dann auf „Weiter“. Alles Bisherige bleibt.', alt: 'Das Add-on hat den Auftrag nicht angenommen. Bitte die neueste Version laden.' };

/* ---------- Der Lauf ---------- */
/* Mittelpunkte: einer oder einer je Stadt aus der Liste */
export const mitten = (e) => { const L = (e.orte || []).filter(punktOk); return L.length ? L : e.mitte && punktOk(e.mitte) ? [e.mitte] : []; };
export const plan = (e) => { const z = mitten(e).flatMap((m) => ausschnitte(m, e.radius, e.tiefe)); return suchworte(e.begriffe, e.auch).flatMap((q) => z.map((x) => ({ q, ...x }))); };
export const alle = () => (A.sc ? Object.values(A.sc.T) : []);
const nachFilter = (f, ganz) => { const L = filtern(alle(), { ...FILTER0, ...(A.scf || {}), ads: '', gads: '', ...(ganz ? {} : { mail: false, maengel: '', insta: '', shop: '', ware: '' }) }); const s = new Set(L.map((t) => t.id)); return [...L, ...alle().filter((t) => !s.has(t.id))].filter(f); };
/* Der laufende Ads-Check: alle Firmen oder nur die ausgewählten */
export const adsFort = () => { const s = A.sc, nur = s.adsNur && new Set(s.adsNur), L = alle().filter((t) => !t.zu && (!nur || nur.has(t.id))); return { n: L.length, offen: L.filter(willAds).length }; };
/* „Nur mit Ads anreichern“: Websites und Google-Ads erst, wenn klar ist, dass die Firma bei Facebook wirbt */
export const wert = (t) => !(A.sc && A.sc.ein.nurAds) || !!(t.ads && t.ads.status === 'ja'); const willWeb = (t) => t.web && !t.www && !t.zu && wert(t), willGads = (t) => !t.zu && wert(t) && adsDomain(t.web) && (!t.gads || (t.gads.status === 'fehler' && !t.gadsZwei)), willAds = (t) => !t.zu && adsOffen(t.ads) && !(t.ads && t.ads.status === 'fehler' && t.adsZwei);
export const offenes = () => { const s = A.sc; return s ? { maps: Math.max(0, s.plan.length - s.i), web: alle().filter(willWeb).length, gads: alle().filter(willGads).length, ads: alle().filter(willAds).length } : { maps: 0, web: 0, gads: 0, ads: 0 }; };
export function starten(ein) {
  const e = { ...ein, radius: radiusOk(ein.radius) }, p = plan(e); if (!p.length) return; scStopp(); schlussSuche(); const lf = { ts: Date.now(), begriffe: e.begriffe, ort: e.ort, mitte: e.mitte, radius: e.radius, land: e.land }, gl = (x) => `${x.begriffe}|${x.ort}|${x.radius}|${x.ort ? '' : JSON.stringify(x.mitte)}`.toLowerCase(); tu(() => { setzeEinst('scrape', { ...e, orte: null, suche: '' }); setzeEinst('laeufe', [lf, ...A.s.laeufe.filter((x) => gl(x) !== gl(lf))].slice(0, 10)); }, '');
  A.sc = { ein: e, plan: p, i: 0, T: {}, status: 'pause', phase: 'maps', modus: 'json', meldung: '', hindernis: '', ts: Date.now(), draussen: 0 }; A.scw = new Set(); if (A.uebung) return uebungsLauf(); treibe();
}
export function weiter(was) { const s = A.sc; if (!s || s.status === 'laeuft') return; if (was) s.ein = { ...s.ein, [was]: true }; if (was === 'web' || was === 'gads') s.ein.nurAds = false; if (s.adsNur) s.danach = true; if (A.uebung) return uebungsLauf(); treibe(); }
export function scStopp(meldung = '') { lauf++; for (const o of [...offen.values()]) o.fertig({ ok: false, grund: 'stopp' }); if (A.sc && A.sc.status === 'laeuft') { A.sc.status = 'pause'; A.sc.meldung = meldung; A.sc.hindernis = ''; } if (A.adsLauf) A.adsLauf = null; if (A.stLauf) { A.stLauf = null; if (haken.stellen) haken.stellen(); } if (A.sc) A.sc.lief = 0; senden({ art: 'stopp' }); schlossFrei(); merken(true); zeig(); }
export const anAddon = (o) => senden(o);
export const fensterZeigen = () => senden({ art: 'fenster' });
export const erlauben = () => senden({ art: 'erlauben' });

async function treibe() {
  if (!A.addon) { A.sc.meldung = 'Das Add-on ist nicht verbunden.'; return zeig(); }
  if (A.adsLauf || A.stLauf) scStopp(); if (!(await schlossHolen())) { A.sc.meldung = 'Der Scraper läuft schon in einem anderen Fenster der App.'; return zeig(); } await trefferNeu(); const s = A.sc; if (!s || s.status === 'laeuft') return; const meine = ++lauf, lebt = () => lauf === meine; s.status = 'laeuft'; s.meldung = ''; let fehl = 0;
  const aus = (g) => { if (lebt()) scStopp(GRUND[g] || GRUND.netz); };
  /* Nur bestimmte Firmen auf Ads prüfen, danach geht es weiter wie vorher */
  if (s.adsNur) { s.webAn = false; if (!(await adsPhase(s, lebt, aus, s.adsNur))) return; delete s.adsNur; if (!s.danach) { s.status = offenes().maps ? 'pause' : 'fertig'; s.meldung = ''; senden({ art: 'fertigAlles' }); merken(); return zeig(); } }
  /* Websites laufen nebenher, sie brauchen den Tab nicht */
  let mapsFertig = false; const dran = new Set(); s.webAn = true;
  const eins = async () => { while (lebt()) { const t = s.ein.web && A.addonWeb && alle().find((x) => willWeb(x) && !dran.has(x.id)); if (!t) { if (mapsFertig) return; await warte(700); continue; } dran.add(t.id); const r = await auftrag({ art: 'web', url: t.web }); if (!lebt()) return; t.www = webDaten({ ...(r.erg || {}), ok: r.ok, grund: r.grund }, t.web); merken(); zeig(); } };
  const websites = Promise.all(Array.from({ length: WEB_GLEICH }, eins)).then(() => { if (lebt()) { s.webAn = false; zeig(); } });
  zeig(); s.phase = 'maps'; /* Reihenfolge: Google Maps, Facebook-Ads, Google-Ads */
  while (lebt() && s.i < s.plan.length) {
    const z = s.plan[s.i], an = Date.now(), r = await auftrag({ art: 'maps', q: z.q, lat: z.lat, lng: z.lng, r: z.r, land: s.ein.land, modus: s.modus }, (L) => aufnehmen(s, L, z.q)); if (!lebt()) return; if (r.ok) s.mapsMs = mittel(s.mapsMs, Date.now() - an + 1500, 14e3);
    if (r.ok) { s.i++; fehl = 0; } else if (r.grund === 'zu' || r.grund === 'alt') return aus(r.grund); else if (r.grund === 'format' && s.modus === 'json') s.modus = 'dom'; else if (++fehl >= 4) return aus(r.grund); else if (fehl % 2 === 0) s.i++;
    merken(); zeig(); if (Object.keys(s.T).length >= MAX) { s.i = s.plan.length; toast(`Bei ${MAX} Firmen ist Schluss. Übernimm sie und starte eine neue Suche.`, [], 8000); } if (s.i < s.plan.length) await warte(zufall(900, 2200));
  }
  mapsFertig = !s.ein.nurAds;
  if (lebt() && (s.ein.ads || s.ein.nurAds) && !(await adsPhase(s, lebt, aus))) return; mapsFertig = true;
  if (lebt() && s.ein.gads && alle().some(willGads)) {
    s.phase = 'gads'; fehl = 0; zeig(); let t;
    while (lebt() && (t = nachFilter(willGads)[0])) {
      const an = Date.now(), d = adsDomain(t.web), r = await auftrag({ art: 'gads', domain: d, land: landVon(t, s) }); if (!lebt()) return; if (r.grund === 'zu') return aus(r.grund);
      if (t.gads) t.gadsZwei = 1; t.gads = gadsDaten({ ok: r.ok, liste: (r.erg || {}).liste }); if (r.ok) for (const x of alle()) if (willGads(x) && adsDomain(x.web) === d && landVon(x, s) === landVon(t, s)) x.gads = t.gads;
      s.gadsMs = mittel(s.gadsMs, Date.now() - an + 1300, 2500); fehl = r.ok ? 0 : fehl + 1; merken(); zeig(); if (r.grund === 'alt' || fehl >= 4) { toast('Der Google-Ads-Check klappt gerade nicht und wird übersprungen.', [], 7000); break; } await warte(zufall(800, 1800));
    }
  }
  if (lebt() && s.webAn) { s.phase = 'web'; zeig(); } await websites;
  if (lebt()) { s.status = 'fertig'; s.meldung = ''; s.ende = Date.now(); senden({ art: 'fertigAlles' }); schlossFrei(); schlussSuche(); merken(true); zeig(); toast(`Fertig: ${mehrz(alle().length, 'Firma', 'Firmen')} gefunden.`, [], 6000); }
}
const mittel = (alt, neu_, start) => Math.round((alt || start) * 0.75 + Math.min(neu_, 12e4) * 0.25);
/* Geschätzte Restzeit für alles, was noch kommt. Wie viele Firmen Google Maps noch findet, wird aus dem bisherigen Schnitt geschätzt. */
export function restZeit() {
  const s = A.sc; if (!s) return 0; const o = offenes(), n = alle().filter((t) => !t.zu).length, maps = o.maps * (s.mapsMs || 14e3), kommen = s.i ? (n / s.i) * o.maps * 0.6 : o.maps * 15, adsAn = s.ein.ads || s.ein.nurAds, quote = s.ein.nurAds ? 0.2 : 1, mitWeb = n ? alle().filter((t) => adsDomain(t.web)).length / n : 0.7;
  const ads = s.adsNur ? adsFort().offen : 0; return maps + (adsAn ? (o.ads + kommen) * (s.adsMs || 7000) : ads * (s.adsMs || 7000)) + (s.ein.gads ? (o.gads + kommen * mitWeb * quote + (s.ein.nurAds && adsAn ? o.ads * mitWeb * quote : 0)) * (s.gadsMs || 2500) : 0) + (s.ein.web && A.addonWeb && !maps ? (o.web * 2500) / WEB_GLEICH : 0);
}
/* Gemerkte Suche: festhalten, wann sie lief und was neu war */
export function schlussSuche() { const s = A.sc; if (!s || !s.ein.suche || s.gemerkt || A.uebung || (s.plan && s.i < s.plan.length)) return; const X = A.s.suchen.find((x) => x.id === s.ein.suche); if (!X) return; s.gemerkt = true; setzeEinst('suchen', A.s.suchen.map((x) => (x === X ? { ...x, letzt: { ts: Date.now(), n: alle().length, neu: alle().filter((t) => !t.frueher).length } } : x))); }
const landVon = (t, s) => t.adresse.land || s.ein.land;
/* ---------- Facebook-Ads ----------
 * „Keine Ads“ darf nie heißen „nicht richtig gelesen“. Deshalb zuerst eine Probe mit einer Firma, die sicher wirbt, und noch einmal, wenn auffällig oft nichts kommt. */
const PROBE = 'IKEA', LEER_FOLGE = 15;
const probe = async (land) => { const r = await auftrag({ art: 'ads', q: PROBE, land, probe: true }); return r.ok && ((r.erg || {}).liste || []).length ? '' : r.ok || r.grund === 'format' || r.grund === 'netz' ? 'probe' : r.grund; };
async function adsPhase(s, lebt, aus, nur) {
  s.phase = 'ads'; let fehl = 0, leer = []; zeig(); const wo = nur && new Map(nur.map((id, i) => [id, i])), will = (t) => willAds(t) && (!wo || wo.has(t.id)); if (!alle().some(will)) return true;
  const g = await probe(s.ein.land); if (!lebt()) return false; if (g) { aus(g); return false; } s.adsOk = Date.now(); await warte(zufall(1200, 2500));
  while (lebt()) {
    const L = nachFilter(will, true); if (wo) L.sort((a, b) => wo.get(a.id) - wo.get(b.id)); if (!L.length) return true; const t = L.find((x) => !(s.webAn && s.ein.web && A.addonWeb && willWeb(x))); if (!t) { await warte(500); continue; }
    const an = Date.now(), r = await auftrag({ art: 'ads', q: adsSuche(t.name, t.adresse.ort, t.web), land: landVon(t, s) }); if (!lebt()) return false; if (['zu', 'alt', 'bremse'].includes(r.grund)) { aus(r.grund); return false; }
    if (t.ads && t.ads.status === 'fehler') t.adsZwei = 1; t.ads = adsDaten({ ok: r.ok, liste: (r.erg || {}).liste }, t); fehl = r.ok ? 0 : fehl + 1; const gleich = [t], d = adsDomain(t.web);
    /* Filialen derselben Kette mit derselben Website nur einmal prüfen */
    if (r.ok && d) for (const x of alle()) if (x !== t && will(x) && adsDomain(x.web) === d && landVon(x, s) === landVon(t, s)) { x.ads = t.ads; gleich.push(x); }
    if (r.ok) { if (t.ads.roh) leer = []; else leer.push(...gleich); } merken(); zeig(); if (fehl >= 4) { aus(r.grund); return false; }
    await warte(zufall(1500, 3500)); s.adsMs = Math.round((s.adsMs || 7000) * 0.7 + (Date.now() - an) * 0.3);
    if (lebt() && leer.length >= LEER_FOLGE) { const g = await probe(s.ein.land); if (!lebt()) return false; if (g) { for (const x of leer) x.ads = null; aus(g); return false; } leer = []; await warte(zufall(1500, 3000)); }
  }
  return false;
}
/* Ads sofort prüfen, auch während Google Maps noch läuft. Mit ids nur diese Firmen, auch wenn sie schon geprüft sind. */
export async function adsJetzt(ids) {
  const s = A.sc; if (!s) return; if (A.uebung) return weiter('ads'); if (handy() || !A.addon) return toast('Dafür brauchst du das Add-on in Chrome am Mac.');
  if (!ids && !offenes().ads) return; const lief = s.status === 'laeuft'; if (lief) scStopp(); if (ids) for (const i of ids) { const t = s.T[i]; if (t) { t.ads = null; delete t.adsZwei; } } else s.ein = { ...s.ein, ads: true };
  s.danach = lief && (!s.adsNur || !!s.danach); s.adsNur = ids ? [...new Set([...ids, ...(lief && s.adsNur ? s.adsNur : [])])] : nachFilter(willAds, true).map((t) => t.id); s.phase = 'ads'; s.meldung = ''; zeig(); await warte(500); if (A.sc === s && s.status !== 'laeuft') treibe();
}
/* Nur saubere Treffer im Umkreis. Dieselbe Firma aus zwei Ausschnitten zählt einmal. */
function aufnehmen(s, L, wort) {
  if (!Array.isArray(L)) return; for (const r of L.slice(0, 200)) { const t = sauber({ ...r, wort }, mitten(s.ein)); if (!t) continue; if (t.km != null && t.km > s.ein.radius) { s.draussen++; continue; } const alt = s.T[t.id]; if (alt) { for (const k of ['tel', 'web', 'sterne', 'bewertungen']) if (!alt[k] && t[k]) alt[k] = t[k]; continue; } if (Object.keys(s.T).length < MAX) { const g = gesehen[t.id] || (A.S.kunden[t.id] || {}).zuerst; if (!A.uebung) { if (g && g !== s.ts) t.frueher = g; else if (!g) { gesehen[t.id] = s.ts; sneu = true; } } s.T[t.id] = t; } }
  if (sneu) { const K = Object.keys(gesehen); if (K.length > SEHMAX) for (const k of K.sort((a, b) => gesehen[a] - gesehen[b]).slice(0, K.length - SEHMAX)) delete gesehen[k]; }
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
  ads: { geht: () => true, job: (l) => ({ art: 'ads', q: adsSuche(l.firma || l.name, l.ort, l.web), land: land(l) }), nimm: (l, r) => { const a = adsDaten({ ok: r.ok, liste: (r.erg || {}).liste }, { name: l.firma || l.name, web: l.web, ort: l.ort, facebook: l.f.facebook }); if (r.ok || !l.ads) setzeMeta(l.id, 'ads', a); }, pause: [1500, 3500] },
  gads: { geht: (l) => !!adsDomain(l.web), nein: 'Dafür braucht die Firma eine eigene Website.', job: (l) => ({ art: 'gads', domain: adsDomain(l.web), land: land(l) }), nimm: (l, r) => { if (r.ok || !l.gads) setzeMeta(l.id, 'gads', gadsDaten({ ok: r.ok, liste: (r.erg || {}).liste })); }, pause: [800, 1800] },
  web: { geht: (l) => !!l.web, nein: 'Dafür braucht die Firma eine Website.', job: (l) => ({ art: 'web', url: l.web }), nimm: (l, r) => { const w = webDaten({ ...(r.erg || {}), ok: r.ok, grund: r.grund }, l.web); if (w.pruef) setzeMeta(l.id, 'pruef', w.pruef); if (!l.mail && w.mail[0]) setzeMeta(l.id, 'd_mail', { w: w.mail[0], ts: Date.now() }); if (!l.f.instagram && w.social.instagram) setzeMeta(l.id, 'd_instagram', { w: w.social.instagram, ts: Date.now() }); const n = Object.fromEntries(['tiktok', 'youtube'].filter((x) => w.social[x]).map((x) => [x, w.social[x]])); if (Object.keys(n).length) setze('kunden', { ...l.k, social: { ...(l.k.social || {}), ...n } }); }, pause: [200, 600], einzeln: true },
};
const land = (l) => (l.k.adresse && l.k.adresse.land) || 'DE';
export async function pruefen(ids, art = 'ads') {
  const C = CHECK[art]; if (A.uebung) return toast('Im Übungsmodus wird nichts geöffnet.'); if (handy() || !A.addon) return toast('Dafür brauchst du das Add-on in Chrome am Mac.'); if (scLaeuft()) return toast('Der Scraper läuft gerade. Warte, bis er fertig ist.'); if (art === 'web' && !A.addonWeb) { erlauben(); return toast('Erlaub dem Add-on einmal, Websites zu lesen. Danach noch einmal klicken.', [], 7000); }
  ids = ids.filter((i) => A.je[i] && C.geht(A.je[i])); if (!ids.length) return toast(C.nein || 'Hier gibt es nichts zu prüfen.');
  const meine = ++lauf, x = (A.adsLauf = { n: ids.length, i: 0, art, hindernis: '' }); let fehl = 0, gut = 0; neu();
  if (art === 'ads') { const g = await probe('DE'); if (lauf !== meine) return neu(); if (g) { A.adsLauf = null; senden({ art: 'fertigAlles' }); neu(); return toast(GRUND[g] || GRUND.netz, [], 12000); } }
  for (const id of ids) {
    const l = A.je[id]; if (!l) { x.i++; continue; } const r = await auftrag(C.job(l)); if (lauf !== meine) return neu();
    if (['zu', 'alt', 'bremse'].includes(r.grund)) { A.adsLauf = null; neu(); return toast(GRUND[r.grund]); }
    C.nimm(l, r); if (r.ok) gut++; x.i++; fehl = r.ok || C.einzeln ? 0 : fehl + 1; neu(); if (fehl >= 3) { A.adsLauf = null; neu(); senden({ art: 'fertigAlles' }); return toast(GRUND[r.grund] || GRUND.netz, [], 7000); } if (x.i < ids.length) await warte(zufall(...C.pause)); if (lauf !== meine) return neu();
  }
  A.adsLauf = null; senden({ art: 'fertigAlles' }); neu(); toast(ids.length === 1 ? (gut ? 'Geprüft' : 'Die Seite war nicht erreichbar.') : `${gut} von ${ids.length} Kunden geprüft`);
}
/* Übungsmodus: erfundene Treffer, das Add-on wird nicht gebraucht */
async function uebungsLauf() {
  const { treffer } = await import('./uebung.js'), s = A.sc, meine = ++lauf; s.status = 'laeuft'; zeig(); const L = treffer(s.ein);
  while (s.i < s.plan.length) { await warte(120); if (lauf !== meine) return; const n = Math.ceil(L.length / s.plan.length); aufnehmen(s, L.slice(s.i * n, (s.i + 1) * n), s.plan[s.i].q); s.i++; }
  for (const ph of s.ein.nurAds ? ['ads', 'web', 'gads'] : ['web', 'ads', 'gads']) { s.phase = ph; if (!s.ein[ph] && !(ph === 'ads' && s.ein.nurAds)) continue; for (const t of alle()) { if (ph !== 'ads' && !wert(t)) continue; const r = L.find((x) => 'g_' + x.id.replace(':', '_') === t.id); await warte(25); if (lauf !== meine) return; if (ph === 'web' && t.web) t.www = webDaten({ ok: true, ...r.uebWeb }, t.web); if (ph === 'gads' && t.web) t.gads = gadsDaten({ ok: true, liste: r.uebGads }); if (ph === 'ads') t.ads = adsDaten({ ok: true, liste: r.uebAds }, t); zeig(); } }
  s.status = 'fertig'; zeig();
}
export const hatMail = mailVon;
