/* Kunden als Datei: CSV einlesen und laden. Nichts davon verlässt das Gerät. */
import * as M from '../kern/modell.js';
import { entschluessle, zeilen, SPALTEN, zuordnen, hatKopf, lies, einordnen } from '../kern/csvein.js';
import { FELD } from '../kern/formular.js';
import { webMaengel } from '../kern/check.js';
import { csv } from '../kern/datei.js';
import { fmt } from '../kern/zeit.js';
import { telSchoen } from '../kern/kontakt.js';
import { A, $, esc, knopf, wahl, schalter, akt, wechsel, setze, setzeMeta, tu, geh, dialog, schliessen, frage, toast, laden, mehrz } from './app.js';

const MAX = 2e4;
wechsel.csvEin = async (_, d, el) => {
  const f = el.files[0]; el.value = ''; if (!f) return; if (f.size > 1e7) throw new Error('Die Datei ist zu groß. Höchstens 10 MB.'); if (/\.(xlsx?|ods|numbers)$/i.test(f.name)) throw new Error('Das ist eine Tabellen-Datei. Speichere sie in Excel oder Numbers zuerst als CSV.');
  const Z = zeilen(entschluessle(new Uint8Array(await f.arrayBuffer())), MAX + 1); if (!Z.length || Math.max(...Z.slice(0, 50).map((z) => z.length)) > 200) throw new Error('In dieser Datei stehen keine Spalten, die sich lesen lassen.');
  const k = hatKopf(Z[0]); A.ci = { name: f.name.replace(/\.[^.]*$/, '').slice(0, 60), Z, kopf: k, karte: k ? zuordnen(Z[0]) : ohneKopf(Z) }; dialog({ titel: 'CSV einlesen', breit: true, html: '<div id="ci"></div>', fuss: knopf('Einlesen', 'csvLos', { art: 'f', icon: 'upload', id: 'ci-los' }) }); ciZeichne();
};
/* Ohne Überschrift: E-Mail und Website am Inhalt erkennen, die erste andere Spalte ist die Firma */
function ohneKopf(Z) { const n = Math.max(...Z.slice(0, 50).map((z) => z.length)), r = Array(n).fill(''), viel = (i, p) => { const X = Z.slice(0, 50).map((z) => z[i]).filter(Boolean); return X.length && X.filter((x) => p.test(x)).length > X.length / 2; }; for (const [f, p] of [['mail', /^\S+@\S+\.\S+$/], ['web', /^(https?:\/\/|www\.)\S+$/i], ['plz', /^\d{5}$/], ['tel', /^[+0][\d\s/()-]{6,}$/]]) { const i = r.findIndex((x, i) => !x && viel(i, p)); if (i >= 0) r[i] = f; } const i = r.findIndex((x) => !x); if (i >= 0) r[i] = 'firma'; return r; }
const plan = () => { const c = A.ci, { L, kaputt } = lies(c.Z.slice(c.kopf ? 1 : 0), c.karte); return { ...einordnen(L, A.L), kaputt }; };
function ciZeichne() {
  const c = A.ci, p = (c.p = plan()), bsp = (i) => (c.Z.slice(c.kopf ? 1 : 0).find((z) => z[i]) || [])[i] || '', n = Math.max(c.karte.length, c.Z[0].length), t = [mehrz(p.neu.length, 'neuer Kunde', 'neue Kunden'), p.da && `${p.da} gibt es schon`, p.sperre && `${p.sperre} auf der Sperrliste`, p.kaputt && mehrz(p.kaputt, 'ungültiger Wert bleibt leer', 'ungültige Werte bleiben leer')].filter(Boolean).join(', ');
  $('#ci').innerHTML = `<div class="col g14"><p>Prüf, ob jede Spalte richtig erkannt ist. Was du auf „Weglassen“ stellst, wird nicht gelesen.</p><div>${schalter('Die erste Zeile ist die Überschrift', '', c.kopf, 'ciKopf', {})}</div><div class="felder">${Array.from({ length: Math.min(n, 60) }, (_, i) => wahl('ci-' + i, `${(c.kopf && c.Z[0][i]) || `Spalte ${i + 1}`}`.slice(0, 60), [['', 'Weglassen'], ...SPALTEN.map((k) => [k, FELD[k].lang])], c.karte[i] || '', { d: { c: 'ciSpalte', i }, hilfe: bsp(i) ? `Beispiel: ${String(bsp(i)).slice(0, 50)}` : 'leer' })).join('')}</div><div class="banner i"><span>${esc(t)}.</span></div>${c.Z.length > MAX ? `<p class="warn">Es werden nur die ersten ${MAX.toLocaleString('de-DE')} Zeilen gelesen.</p>` : ''}</div>`;
  const b = $('#ci-los'); if (b) b.disabled = !p.neu.length;
}
wechsel.ciKopf = (an) => { const c = A.ci; c.kopf = an; c.karte = an ? zuordnen(c.Z[0]) : ohneKopf(c.Z); ciZeichne(); };
wechsel.ciSpalte = (v, d) => { const c = A.ci; if (v) c.karte = c.karte.map((x) => (x === v ? '' : x)); while (c.karte.length <= +d.i) c.karte.push(''); c.karte[+d.i] = v; ciZeichne(); const e = $('#ci-' + d.i); if (e) e.focus(); };
akt.csvLos = () => {
  const { p, name } = A.ci, ts = Date.now(), quelle = `Import: ${name}`; A.ci = null; schliessen(); if (!p.neu.length) return toast('Hier ist nichts Neues dabei.');
  tu(() => p.neu.forEach((o, i) => { const id = 'i_' + M.neueId(); setze('kunden', { id, firma: o.firma || '', branche: o.branche || '', anrede: o.anrede || '', vorname: o.vor || '', nachname: o.nach || '', rolle: o.rolle || '', adresse: { str: o.str || '', plz: o.plz || '', ort: o.ort || '', land: 'DE' }, tel: [o.tel, o.handy].filter(Boolean), mail: o.mail ? [o.mail] : [], web: o.web || '', social: { facebook: o.facebook || '', instagram: o.instagram || '', linkedin: o.linkedin || '' }, kommentar: o.hinter || '', quelle, zuerst: ts - i }); for (const k of ['leistung', 'wert']) if (o[k]) setzeMeta(id, 'd_' + k, { w: o[k], ts }); }), `${mehrz(p.neu.length, 'Kunde', 'Kunden')} eingelesen`);
  A.filter.k = { q: '', f: 'alle', s: 'neu', tag: '', quelle, branche: '' }; geh('kunden');
};
const zahl = (a) => (!a || a.status === 'fehler' ? '' : a.status === 'ja' ? a.n : 0);
export async function csvLaden(L) {
  if (!(await frage(L.length === A.L.length ? 'Kunden als CSV laden?' : `${mehrz(L.length, 'Kunden', 'Kunden')} als CSV laden?`, 'Die Datei ist nicht verschlüsselt. Jeder, der sie hat, kann sie lesen.', 'Laden'))) return false;
  laden('CRM-Scraper-Kunden.csv', csv(['Firma', 'Anrede', 'Vorname', 'Nachname', 'Position', 'Stufe', 'Branche', 'Telefon', 'Handy', 'E-Mail', 'Website', 'Straße', 'PLZ', 'Ort', 'Sterne', 'Google-Bewertungen', 'Facebook-Ads', 'Google-Ads', 'Website-Schwächen', 'Leistung', 'Deal-Wert', 'Termin', 'Rückruf', 'Letzter Kontakt', 'Etiketten', 'Quelle', 'Facebook', 'Instagram', 'LinkedIn', 'Notiz'], L.map((l) => [l.firma || l.name, l.anrede, l.vor, l.nach, l.f.rolle, l.status, l.branche, telSchoen(l.tel), telSchoen(l.tel2), l.mail, l.web, l.f.str, l.f.plz, l.ort, l.sterne ? String(l.sterne).replace('.', ',') : '', l.vonMaps ? l.bewertungen : '', zahl(l.ads), zahl(l.gads), webMaengel(l.pruef).map((x) => x[1]).join(', '), l.leistung, l.wert ? String(l.wert).replace('.', ',') : '', l.termin ? `${fmt.dj(l.termin)} ${fmt.t(l.termin)}` : '', l.rueckruf ? `${fmt.dj(l.rueckruf)} ${fmt.t(l.rueckruf)}` : '', l.letzterKontakt ? fmt.dj(l.letzterKontakt) : '', l.tags.join(', '), l.quelle, l.f.facebook, l.f.instagram, l.f.linkedin, l.f.hinter])), 'text/csv'); return true;
}
akt.csv = () => csvLaden(A.L);
