/* Stellen von Interamt: prüfen, Neues von Bekanntem trennen, ins CRM übernehmen. Alles von außen gilt als fremd, bleibt Text und wird begrenzt. */
import { webOk, falte } from './text.js';
import { normTel, telOk, mailOk } from './kontakt.js';

export const WUNSCH_MAX = 500, STELLEN_MAX = 5000, ORTE_MAX = 40;
const txt = (v, n = 160) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '');
/* Interamt sucht im Umkreis um eine Postleitzahl, unter 5 km geht es dort nicht */
export const KM = [5, 10, 25, 50, 100], KM0 = 10, kmOk = (v) => (KM.includes(+v) ? +v : KM0);
export const idOk = (x) => (/^\d{3,12}$/.test(String(x ?? '')) ? String(x) : '');
export const stelleLink = (id) => `https://interamt.de/koop/app/stelle?id=${idOk(id)}`;
export const wunschOk = (v, da = WUNSCH_MAX) => Math.max(1, Math.min(WUNSCH_MAX, da, Math.round(+v) || 1));
/* „20.01.2027“ wird zu „2027-01-20“, damit es sich sortieren lässt. Alles andere, auch der 31.02., wird leer. */
export function tagIso(v) { const t = txt(v, 40), d = /^(\d{1,2})\.(\d{1,2})\.(\d{4})\b/.exec(t), m = d ? [0, d[3], d[2].padStart(2, '0'), d[1].padStart(2, '0')] : /^(\d{4})-(\d\d)-(\d\d)$/.exec(t); if (!m) return ''; const s = `${m[1]}-${m[2]}-${m[3]}`, x = new Date(`${s}T00:00:00Z`); return !Number.isNaN(+x) && x.toISOString().slice(0, 10) === s ? s : ''; }
export const tagText = (iso) => iso.split('-').reverse().join('.'), fristWort = (t) => (t.frist ? tagText(t.frist) : t.fristText || '');
/* Reihenfolge: gilt für die Liste und dafür, welche neuen Stellen zuerst geholt werden */
export const SORT = [['neu', 'Neu hochgeladen'], ['frist', 'Bewerbungsfrist läuft bald ab'], ['ab', 'Abgelaufene Frist']], sortOk = (v) => (SORT.some(([k]) => k === v) ? v : 'neu');
/* Manche Behörden schreiben statt eines Datums „baldmöglichst“. Der Text bleibt dann in fristText. */
const fristAus = (x) => { const frist = tagIso(x.frist), t = txt(x.fristText, 60) || txt(x.frist, 60); return { frist, fristText: !frist && /[\p{L}\d]/u.test(t) ? t : '' }; };
export const eilig = (t) => !t.frist && /bald|schnell|sofort|umgehend|nächst/i.test(t.fristText || '');
/* „baldmöglichst“, aber vor über einem Jahr eingestellt: meist vergessene oder Test-Anzeigen */
export const verstaubt = (t, heute) => eilig(t) && !!t.seit && t.seit < `${heute.slice(0, 4) - 1}${heute.slice(4)}`;
export const abgelaufen = (t, heute) => !!t.frist && t.frist < heute;
/* Tage bis zur Frist, der letzte Tag zählt als 0. heute als „2026-12-27“. null ohne Frist. */
export const fristTage = (t, heute) => (t.frist ? Math.round((Date.parse(t.frist) - Date.parse(heute)) / 864e5) : null);
export function sortiert(L, sort, heute) {
  const neu = (a, b) => (a.seit === b.seit ? 0 : a.seit < b.seit ? 1 : -1) || b.id - a.id; if (!['frist', 'ab'].includes(sort)) return [...L].sort(neu);
  /* „baldmöglichst“ ganz oben, dann offene Fristen, die nächste zuerst. Danach Stellen ohne Frist, dann abgelaufene, zuletzt „baldmöglichst“ von vor über einem Jahr. Bei „ab“ stehen die abgelaufenen vorn, die jüngste zuerst. */
  const rang = (t) => (verstaubt(t, heute) ? 3 : eilig(t) ? -0.5 : !t.frist ? 1 : abgelaufen(t, heute) ? (sort === 'ab' ? -1 : 2) : 0); return [...L].sort((a, b) => rang(a) - rang(b) || (a.frist === b.frist ? 0 : (a.frist < b.frist ? -1 : 1) * (abgelaufen(a, heute) ? -1 : 1)) || neu(a, b));
}
/* Ein Eintrag aus der Trefferliste: Kennung, Name, Behörde, Ort, eingestellt am und Frist */
export function listeSauber(L) {
  const da = new Set(), r = []; for (const x of Array.isArray(L) ? L.slice(0, 2000) : []) { const id = x && typeof x === 'object' ? idOk(x.id) : ''; if (!id || da.has(id)) continue; da.add(id); r.push({ id, titel: txt(x.titel, 200), behoerde: txt(x.behoerde, 160), ort: txt(x.ort, 120), seit: tagIso(x.seit), ...fristAus(x) }); } return r;
}
/* Die ganze Stelle von der Detailseite, ergänzt um das, was schon in der Liste stand. null, wenn unbrauchbar. */
export function stelleSauber(r, aus = {}, now = Date.now()) {
  const id = idOk(aus.id), x = r && typeof r === 'object' ? r : {}, titel = txt(x.titel, 200) || txt(aus.titel, 200); if (!id || !titel) return null; const tel = normTel(txt(x.tel, 40)), mail = txt(x.mail, 120).toLowerCase(), f = fristAus(x), g = fristAus(aus);
  return { id, titel, behoerde: txt(x.behoerde, 160) || txt(aus.behoerde, 160), ort: txt(x.ort, 120) || txt(aus.ort, 120), kennung: txt(x.kennung, 60), seit: tagIso(x.seit) || tagIso(aus.seit), ...(f.frist || (f.fristText && !g.frist) ? f : g), zum: txt(x.zum, 80), person: txt(x.person, 160), web: webOk(txt(x.web, 600)), tel: telOk(tel) ? tel : '', mail: mailOk(mail) ? mail : '', ts: now };
}
/* Was davon kenne ich noch nicht? */
export const frisch = (L, gesehen) => L.filter((x) => !Object.hasOwn(gesehen, x.id));
/* Dieselbe Stelle unter einer zweiten Nummer: gleiche Behörde, gleiche Kennung der Behörde und sonst alles gleich. Ohne Kennung wird nichts gleichgesetzt, denn oft sucht eine Behörde zwei Leute mit demselben Text. */
export const abdruck = (t) => (t.behoerde && t.kennung ? [t.kennung, t.titel, t.behoerde, t.ort, t.zum, t.person, t.web].map(falte).join('|') : '');
export function doppelt(t, T) { const a = abdruck(t); return !!a && Object.values(T).some((x) => x.id !== t.id && abdruck(x) === a); }
/* „Frau Dr. Erika Muster“ in Anrede, Vor- und Nachname teilen. Stehen mehrere Personen da, bleibt der Name im Text der Notiz. */
export function personTeile(s) {
  const t = txt(s, 160), leer = { anrede: '', vor: '', nach: '' }; if (!t || /[,;/&\d@]|\bund\b|\boder\b/i.test(t)) return leer;
  const m = /^(Frau|Herrn?)\b\s*/i.exec(t), w = t.slice(m ? m[0].length : 0).split(' ').filter((x) => x && !/^(Dr|Prof|Dipl|Mag|Ing|med|jur|rer|nat|phil)\b.*\.$|^(Dr|Prof|Dipl)\.?(-\w+\.?)*$/i.test(x)); if (!w.length || w.length > 5) return leer;
  const v = w.findIndex((x, i) => i > 0 && /^(von|van|zu|zur|zum|de|der|den)$/i.test(x)), i = v > 0 ? v : w.length - 1; return { anrede: m ? (/^f/i.test(m[1]) ? 'Frau' : 'Herr') : '', vor: w.slice(0, i).join(' '), nach: w.slice(i).join(' ') };
}
const ortTeile = (s) => { const m = /(?:^|\s)(\d{5})\s+([^,;(]+)/.exec(s || ''); return m ? { plz: m[1], ort: m[2].trim() } : { plz: '', ort: /^[^\d,;]{2,60}$/.test(s || '') ? s : '' }; };
/* Aus der Stelle einen Kunden bauen: Kunde ist die Behörde */
export function kundeAusStelle(t, now = Date.now()) {
  const p = personTeile(t.person); return { id: 's_' + t.id, firma: t.behoerde || t.titel, branche: 'Öffentlicher Dienst', kategorien: [], adresse: { str: '', ...ortTeile(t.ort), land: 'DE' }, lat: null, lng: null, placeId: '', tel: t.tel ? [t.tel] : [], mail: t.mail ? [t.mail] : [], web: t.web, sterne: 0, bewertungen: 0, social: {}, anrede: p.anrede, vorname: p.vor, nachname: p.nach, rolle: '', wort: '', quelle: 'Interamt', zuerst: now, gelesen: now };
}
export const stelleText = (t) => [`Stelle: ${t.titel}`, t.zum && `Besetzung zum: ${t.zum}`, (t.frist || t.fristText) && `Bewerbungsfrist: ${fristWort(t)}`, t.person && `Ansprechpartner: ${t.person}`, t.web && `Homepage: ${t.web}`, stelleLink(t.id)].filter(Boolean).join('\n');
/* Gespeicherten Stand prüfen, damit ein beschädigter Eintrag die Seite nicht lahmlegt */
export function standSauber(x) {
  const s = { sort: sortOk(x && x.sort), orte: [], T: {}, gesehen: {} }; if (!x || typeof x !== 'object') return s;
  for (const o of Array.isArray(x.orte) ? x.orte.slice(0, ORTE_MAX) : []) if (o && typeof o.id === 'string' && /^[\w-]{4,60}$/.test(o.id) && txt(o.ort, 80)) s.orte.push({ id: o.id, ort: txt(o.ort, 80), q: txt(o.q, 80), km: kmOk(o.km), plz: /^\d{5}$/.test(o.plz) ? o.plz : '', ts: +o.ts || 0, n: Math.max(0, +o.n || 0), mehr: !!o.mehr, liste: listeSauber(o.liste), wunsch: +o.wunsch > 0 ? wunschOk(o.wunsch) : 10 });
  for (const [id, t] of Object.entries(x.T || {})) { const y = stelleSauber(t, { id }, +(t || {}).ts || 0); if (y) s.T[id] = { ...y, von: txt(t.von, 60) }; }
  for (const [id, ts] of Object.entries(x.gesehen || {})) if (idOk(id)) s.gesehen[id] = +ts || 1; for (const id of Object.keys(s.T)) if (!s.gesehen[id]) s.gesehen[id] = s.T[id].ts || 1; return s;
}
