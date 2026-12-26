/* Team: Leads zuteilen und gemeinsame Notizen. Reine Logik ohne Netz.
 * Jede Seite schreibt nur eigene Datensätze. Die Kennung beginnt mit Team und Verfasser: <team>|<a oder b>|<Art>|<Schlüssel>.
 *   l = Zuteilung (akt „zu“ oder „ab“, mit Firmendaten), n = Notiz, s = Stand beim Bearbeiter, k = Kennzahlen schon kontaktierter Firmen
 * Vom Partner werden nur Datensätze mit seinem Buchstaben angenommen, deshalb kann niemand fremde Notizen ändern. */
import { neueId, setze, setzeMeta, meta, stufeName, stufeUeblich, stufeHier, STUFEN0 } from './modell.js';
import { webOk, instaName, instaLink } from './text.js';
import { normTel, telOk, mailOk } from './kontakt.js';
import { crmIndex, schluessel } from './treffer.js';
import { pruefDaten } from './check.js';

export const ANDERE = { a: 'b', b: 'a' };
/* Kennungen enthalten immer eine Ziffer. So kann keine heißen wie eine eingebaute Eigenschaft, zum Beispiel „constructor“. */
const ID = /^(?=.*\d)[a-z0-9][\w-]{2,159}$/i, TID = /^(?=.*\d)[a-z0-9][\w-]{7,39}$/i;
export const rid = (tid, w, art, k) => `${tid}|${w}|${art}|${k}`;
export const teile = (id) => { const [t, w, art, k, ...rest] = String(id).split('|'); return !rest.length && TID.test(t || '') && (w === 'a' || w === 'b') && (art === 'k' ? k === 'alle' : ['l', 'n', 's'].includes(art) && ID.test(k || '')) ? { t, w, art, k } : null; };
export const teams = (s) => (Array.isArray(s.team) ? s.team : []).filter((t) => t && TID.test(t.id) && (t.ich === 'a' || t.ich === 'b') && t.name);

/* ---------- Fremdes prüfen ---------- */
const txt = (v, n = 160) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n) : ''), eine = (v, n) => txt(v, n).replace(/\s+/g, ' ');
const zahl = (v, a, b) => { const n = +v; return Number.isFinite(n) && n >= a && n <= b ? n : 0; }, zeit = (v) => Math.round(zahl(v, 1e12, 4e12)), liste = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
const adsSauber = (a, now) => { if (!a || !['ja', 'nein'].includes(a.status)) return null; return { ts: Math.min(zeit(a.ts), now), v: a.v >= 2 ? 2 : 1, status: a.status, n: Math.round(zahl(a.n, 0, 1e4)), roh: Math.round(zahl(a.roh, 0, 1e4)), fremd: liste(a.fremd, 3).map((x) => eine(x, 120)), liste: liste(a.liste, 12).filter((x) => x && /^\d{5,25}$/.test(String(x.id))).map((x) => ({ id: String(x.id), seite: eine(x.seite, 120), seiteUrl: webOk(x.seiteUrl), start: zeit(x.start), text: txt(x.text, 400), titel: eine(x.titel, 160), link: webOk(x.link), wo: liste(x.wo, 6).map((y) => eine(y, 24)).filter(Boolean), art: ['video', 'bild', 'karussell'].includes(x.art) ? x.art : '' })) }; };
const gadsSauber = (a, now) => { if (!a || !['ja', 'nein'].includes(a.status)) return null; return { ts: Math.min(zeit(a.ts), now), status: a.status, n: Math.round(zahl(a.n, 0, 1e4)), frueher: Math.round(zahl(a.frueher, 0, 1e4)), liste: liste(a.liste, 12).filter((x) => x && /^AR\d{1,30}$/.test(x.konto) && /^CR\d{1,30}$/.test(x.id)).map((x) => ({ konto: x.konto, id: x.id, art: eine(x.art, 10), name: eine(x.name, 120), von: zeit(x.von), bis: zeit(x.bis) })) }; };
/* Firmendaten vom Partner in die Form eines eigenen Kunden bringen. Alles Unbekannte fällt weg. */
export function kundeSauber(d, now = Date.now()) {
  const k = (d && d.k) || {}, a = k.adresse || {}, soz = k.social || {}, o = {}; const ort = Number.isFinite(+k.lat) && Number.isFinite(+k.lng) && k.lat != null && Math.abs(+k.lat) <= 85 && Math.abs(+k.lng) <= 180;
  for (const n of ['facebook', 'linkedin', 'tiktok', 'youtube']) { const w = webOk(soz[n]); if (w && new RegExp(`(^|\\.)${n}\\.com$`).test(new URL(w).hostname)) o[n] = w; } if (instaName(soz.instagram)) o.instagram = instaLink(instaName(soz.instagram));
  const kunde = { firma: eine(k.firma), branche: eine(k.branche, 80), kategorien: liste(k.kategorien, 8).map((x) => eine(x, 80)).filter(Boolean), adresse: { str: eine(a.str, 120), plz: eine(a.plz, 12), ort: eine(a.ort, 80), land: /^[A-Z]{2}$/.test(a.land || '') ? a.land : 'DE' }, lat: ort ? +k.lat : null, lng: ort ? +k.lng : null, placeId: /^[\w-]{10,200}$/.test(k.placeId || '') ? k.placeId : '', tel: liste(k.tel, 6).map((x) => normTel(eine(x, 40))).filter(telOk), mail: liste(k.mail, 6).map((x) => eine(x, 120)).filter(mailOk), web: webOk(k.web), sterne: Math.round(zahl(k.sterne, 0, 5) * 10) / 10, bewertungen: Math.round(zahl(k.bewertungen, 0, 1e7)), social: o, anrede: ['Frau', 'Herr', 'Divers'].includes(k.anrede) ? k.anrede : '', vorname: eine(k.vorname, 60), nachname: eine(k.nachname, 60), rolle: eine(k.rolle, 60), zeiten: liste(k.zeiten, 7).map((z) => (Array.isArray(z) ? [eine(z[0], 20), eine(z[1], 80)] : [])).filter((z) => z[0] && z[1]), beschr: eine(k.beschr, 400), profil: Array.isArray(k.profil) ? liste(k.profil, 12).map((x) => eine(x, 120)).filter(Boolean) : null, pruef: null, kommentar: '', quelle: k.quelle === 'Google Maps' ? 'Google Maps' : '' };
  const p = pruefDaten(k.pruef, zeit((k.pruef || {}).ts) || now); if (p) kunde.pruef = p; return { kunde, ads: adsSauber(d && d.ads, now), gads: gadsSauber(d && d.gads, now) };
}
/* Ein Datensatz vom Partner, null wenn er nicht von ihm stammt oder nicht passt. Die Uhr des Partners darf höchstens einen Tag vorgehen. */
export function satzSauber(r, tid, w, now = Date.now()) {
  const p = r && typeof r === 'object' && teile(r.id); if (!p || p.t !== tid || p.w !== w || !Number.isFinite(r.u) || r.u > now + 864e5) return null; const b = { id: r.id, u: Math.round(r.u) }; /* Rückgängig gemachte Zuteilung zählt als zurückgeholt */ if (r.x) return p.art === 'l' ? { ...b, akt: 'ab', von: w, ts: Math.min(b.u, now) } : { ...b, x: 1 };
  if (p.art === 'l') return !['zu', 'ab'].includes(r.akt) ? null : { ...b, ts: zeit(r.ts), akt: r.akt, ...(r.akt === 'ab' ? { von: r.von === 'b' ? 'b' : 'a' } : { d: { k: kundeSauber(r.d, now).kunde, ads: adsSauber((r.d || {}).ads, now), gads: gadsSauber((r.d || {}).gads, now) } }) };
  if (p.art === 'n') { const t = txt(r.t, 4000); return ID.test(r.g || '') && t ? { ...b, g: r.g, ts: Math.min(zeit(r.ts), now + 6e5), t } : null; }
  if (p.art === 's') return { ...b, stufe: STUFEN0.some(([k]) => k === r.stufe) ? r.stufe : 'neu', termin: zeit(r.termin), rueckruf: zeit(r.rueckruf), anrufe: Math.round(zahl(r.anrufe, 0, 1e4)), nachr: Math.round(zahl(r.nachr, 0, 1e4)), letzter: zeit(r.letzter), antwort: zeit(r.antwort), wert: zahl(r.wert, 0, 1e8), hatte: r.hatte ? 1 : 0, sperre: r.sperre ? 1 : 0 };
  return { ...b, h: liste(r.h, 4e4).filter((x) => /^[a-z0-9]{6,12}$/.test(x)) };
}

/* ---------- Zustand ---------- */
/* Datensätze je Team und Lead bündeln, damit jeder Lead sie schnell findet */
export function teamIndex(S, s) {
  const T = Object.fromEntries(teams(s).map((t) => [t.id, t])), je = {}, kontakt = {};
  for (const r of Object.values(S.team || {})) { if (!r || r.x) continue; const p = teile(r.id); if (!p || !T[p.t]) continue; const du = p.w !== T[p.t].ich; if (p.art === 'k') { if (du) kontakt[p.t] = new Set(r.h || []); continue; } const g = `${p.t}|${p.art === 'n' ? r.g : p.k}`, x = (je[g] = je[g] || { n: [] }); if (p.art === 'n') x.n.push({ ...r, du }); else x[p.art + (du ? 'Du' : 'Ich')] = r; }
  return { T, je, kontakt };
}
const spaeter = (a, b) => !b || (a && (a.ts > b.ts || (a.ts === b.ts && a.id > b.id)));
/* Wie steht es um einen Lead? von: wer hat zugeteilt, dran: wer bearbeitet ihn, ende: seit wann nicht mehr geteilt */
export function lage(ix, m) {
  const v = m && m.team; if (!v || !ix || !ix.T[v.t]) return null; const t = ix.T[v.t], x = ix.je[`${v.t}|${v.g}`]; if (!x || (!x.lIch && !x.lDu)) return null;
  const ich = spaeter(x.lIch, x.lDu), r = ich ? x.lIch : x.lDu, zu = r.akt === 'zu';
  return { t: t.id, g: v.g, name: t.name, hatte: !!v.hatte, von: (zu ? ich : r.von === t.ich) ? 'ich' : 'du', dran: zu ? (ich ? 'du' : 'ich') : '', ende: zu ? 0 : r.ts, endeVon: zu ? '' : ich ? 'ich' : 'du', ts: r.ts, notizen: x.n.sort((a, b) => b.ts - a.ts), stand: x.sDu || null };
}
/* An den Partner weitergegeben: bleibt in der eigenen Liste, ist aber dort dran */
export const weiter = (l) => !!(l.team && l.team.dran === 'du');
/* Vom Partner bekommen: steht nur in der Liste „Von …“. Kannte man die Firma schon selbst, bleibt sie auch in der eigenen Liste. */
export const vonPartner = (l) => !!(l.team && l.team.von === 'du');
export const fremd = (l) => vonPartner(l) && !l.team.hatte;
export const zurueckgeholt = (l) => fremd(l) && !!l.team.ende;

/* ---------- Kennzahlen: Hat der Partner diese Firma schon kontaktiert? Er sieht keine Namen, nur Prüfzahlen ---------- */
export function pruefzahl(s, salz) { let a = 0xdeadbeef, b = 0x41c6ce57; const t = `${salz}|${s}`; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).padStart(8, '0'); }
const merkmale = (o) => [...(/^g_/.test(o.id) ? ['g' + o.id] : []), ...schluessel(o)];
export const lMerkmale = (l) => merkmale({ id: l.id, name: l.firma || l.name, tel: [l.tel, l.tel2], web: l.web, plz: l.f.plz, ort: l.ort });
export const tMerkmale = (t) => merkmale({ id: t.id, name: t.name, tel: [t.tel], web: t.web, plz: t.adresse.plz, ort: t.adresse.ort });
/* Name des Partners, der die Firma schon angeschrieben oder angerufen hat */
export function schonDran(ix, M) { for (const [tid, h] of Object.entries(ix.kontakt)) if (h.size && M.some((x) => h.has(pruefzahl(x, tid)))) return ix.T[tid].name; return ''; }

/* ---------- Eigene Schritte. Alle schreiben nur über „schreib“, damit Rückgängig und Speichern wie überall laufen ---------- */
const nach = (l, now) => Math.max(now, l.team ? l.team.ts + 1 : 0);
const paket = (l) => { const f = l.f, { kommentar, ...k } = l.k; return { k: { ...k, firma: f.firma, branche: f.branche, web: f.web, anrede: f.anrede, vorname: f.vor, nachname: f.nach, rolle: f.rolle, adresse: { ...(l.k.adresse || {}), str: f.str, plz: f.plz, ort: f.ort }, tel: [...new Set([f.tel, f.handy, l.tel, l.tel2].filter(Boolean))], mail: [...new Set([f.mail, l.mail].filter(Boolean))], social: { ...(l.k.social || {}), facebook: f.facebook, instagram: f.instagram, linkedin: f.linkedin }, pruef: l.pruef }, ads: l.ads, gads: l.gads }; };
export const teilbar = (l) => (l.sperre ? 'sperre' : l.team && !l.team.ende ? 'schon' : '');
export function zuteilen(schreib, t, l, o = {}, now = Date.now()) {
  const g = l.team && l.team.t === t.id ? l.team.g : l.id; schreib.meta(l.id, 'team', { t: t.id, g }); schreib('team', { id: rid(t.id, t.ich, 'l', g), ts: nach(l, now), akt: 'zu', d: paket(l) });
  if (o.notizen && !(l.team && l.team.t === t.id)) for (const e of l.eintraege.filter((e) => ['notiz', 'anruf'].includes(e.typ) && String(e.t || '').trim()).slice(0, 20)) schreib('team', { id: rid(t.id, t.ich, 'n', neueId()), g, ts: e.ts, t: String(e.t).slice(0, 4000) });
  if (o.text) notiz(schreib, t, g, o.text, now);
}
export const notiz = (schreib, t, g, text, now = Date.now()) => schreib('team', { id: rid(t.id, t.ich, 'n', neueId()), g, ts: now, t: String(text).trim().slice(0, 4000) });
/* Zurückholen (der Zuteiler) oder zurückgeben (der Bearbeiter) */
export function beenden(schreib, t, l, now = Date.now()) { schreib('team', { id: rid(t.id, t.ich, 'l', l.team.g), ts: nach(l, now), akt: 'ab', von: l.team.von === 'ich' ? t.ich : ANDERE[t.ich] }); if (l.team.stand && l.team.dran === 'du') standUebernehmen(schreib, l); }
/* Kommt ein Lead zurück, gilt die Stufe, die der Partner erreicht hat */
function standUebernehmen(schreib, l) { const s = l.team.stand; if (s.stufe !== 'neu' && s.stufe !== stufeUeblich(l.eigeneStufe) && stufeHier(s.stufe) !== l.eigeneStufe) schreib('eintraege', { id: neueId(), k: l.id, ts: Date.now(), typ: 'status', stufe: stufeHier(s.stufe) }); if (s.sperre) schreib.meta(l.id, 'sperre', Date.now()); }

/* ---------- Abgleich ---------- */
const standVon = (l) => ({ stufe: stufeUeblich(l.eigeneStufe || l.stufe), termin: l.termin || 0, rueckruf: l.rueckruf || 0, anrufe: l.versuche, nachr: l.nachrichten.length, letzter: l.letzterKontakt || 0, antwort: l.geantwortet || 0, wert: l.wert || 0, hatte: l.m.team && l.m.team.hatte ? 1 : 0, sperre: l.sperre ? 1 : 0 });
/* Eigenen Stand und die Kennzahlen fortschreiben, nur wenn sich etwas geändert hat. Gibt die Zahl der Änderungen zurück. */
export function fortschreiben(S, s, L, now = Date.now()) {
  let n = 0; const gleich = (a, b) => a && !a.x && Object.keys(b).every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));
  for (const t of teams(s)) {
    for (const l of L) { if (!l.team || l.team.t !== t.id || l.team.ende) continue; const id = rid(t.id, t.ich, 's', l.team.g), w = standVon(l); if (!gleich(S.team[id], w)) { setze(S, 'team', { id, ...w }, now); n++; } }
    const id = rid(t.id, t.ich, 'k', 'alle'), h = t.ohneCheck ? [] : [...new Set(L.filter((l) => l.versuche || l.nachrichten.length || l.sperre).flatMap(lMerkmale).map((x) => pruefzahl(x, t.id)))].sort().slice(0, 4e4); if (!gleich(S.team[id], { h }) && (h.length || S.team[id])) { setze(S, 'team', { id, h }, now); n++; }
  }
  return n;
}
export const paketFuer = (S, t, name, now = Date.now()) => { const v = `${t.id}|${t.ich}|`; return { v: 1, art: 'team', team: t.id, w: t.ich, name: String(name || '').slice(0, 40), ts: now, data: Object.values(S.team).filter((r) => r.id.startsWith(v)) }; };
/* Datei des Partners übernehmen. Gibt zurück, was neu ist: { n, leads, notizen, zurueck } */
export function einlesen(S, s, t, j, L, now = Date.now()) {
  if (!j || j.art !== 'team' || j.v !== 1) throw new Error('Diese Team-Datei stammt aus einer anderen Version. Bringt beide die neueste Version auf den Stand.');
  if (j.team !== t.id) throw new Error('Diese Datei gehört zu einem anderen Team.'); const du = ANDERE[t.ich]; if (j.w !== du) throw new Error(j.w === t.ich ? 'Das ist deine eigene Datei. Du brauchst die Datei vom anderen.' : 'Diese Datei lässt sich nicht lesen.');
  const erg = { n: 0, leads: [], notizen: [], zurueck: [] }, im = crmIndex(L), je = Object.fromEntries(L.map((l) => [l.id, l]));
  for (const roh of (Array.isArray(j.data) ? j.data : []).slice(0, 2e5)) { const r = satzSauber(roh, t.id, du, now); if (!r) continue; const alt = S.team[r.id]; if (alt && alt.u >= r.u) continue; S.team[r.id] = r; erg.n++; const p = teile(r.id); if (p.art === 'n' && !alt && !r.x) erg.notizen.push(r); if (p.art === 'l' && r.akt === 'ab' && alt && alt.akt === 'zu') erg.zurueck.push(p.k); }
  /* Neue Zuteilungen: Firma suchen, die es schon gibt, sonst anlegen. Auf der Sperrliste bleibt gesperrt. */
  const verbunden = {}; for (const r of Object.values(S.meta)) if (r.f === 'team' && !r.x && r.v && r.v.t === t.id && S.kunden[r.k] && !S.kunden[r.k].x) verbunden[r.v.g] = r.k;
  for (const r of Object.values(S.team)) {
    const p = teile(r.id); if (!p || r.x || p.t !== t.id || p.w !== du || p.art !== 'l' || r.akt !== 'zu') continue; const ich = S.team[rid(t.id, t.ich, 'l', p.k)]; if (ich && !ich.x && spaeter(ich, r)) continue;
    if (verbunden[p.k]) { if (r.gesehen !== r.ts) { S.team[r.id] = { ...r, gesehen: r.ts }; erg.leads.push(verbunden[p.k]); } continue; }
    const { kunde, ads, gads } = kundeSauber(r.d, now), da = je[p.k] || im({ id: p.k, name: kunde.firma, tel: kunde.tel[0] || '', web: kunde.web, adresse: kunde.adresse }); const k = da ? da.id : p.k;
    if (!da) { setze(S, 'kunden', { id: k, ...kunde, zuerst: now, gelesen: now }, now); if (ads) setzeMeta(S, k, 'ads', ads, now); if (gads) setzeMeta(S, k, 'gads', gads, now); }
    if (!meta(S, k, 'quelle')) { if (!da) setzeMeta(S, k, 'quelle', `Von ${t.name}`, now); } setzeMeta(S, k, 'team', { t: t.id, g: p.k, ...(da ? { hatte: 1 } : {}) }, now); S.team[r.id] = { ...r, gesehen: r.ts }; verbunden[p.k] = k; erg.leads.push(k); erg.n++;
  }
  return erg;
}
/* Kurzer Text zum Stand beim Partner */
export const standText = (l) => { const s = l.team && l.team.stand; if (!s) return ''; return stufeName(s.stufe); };

/* ---------- Einladung ---------- */
export function einladungLesen(j) {
  if (!j || j.v !== 1 || !TID.test(j.t || '') || !/^[\w-]{43}$/.test(j.s || '')) return null; const f = (x) => (/^[\w-]{10,120}$/.test(x || '') ? x : '');
  return { id: j.t, key: j.s, name: eine(j.n, 40) || 'Partner', seine: f(j.a), meine: f(j.b), client: /^[\w-]+\.apps\.googleusercontent\.com$/.test(j.c || '') ? j.c : '' };
}
