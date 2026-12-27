/* Papierkorb: Gelöschtes 30 Tage lang zurückholen. Dazu doppelte Kunden vergleichen und zusammenlegen. */
import * as M from '../kern/modell.js';
import * as P from '../kern/papier.js';
import * as D from '../kern/doppelt.js';
import { werte, zeige } from '../kern/formular.js';
import { dubletten } from '../kern/suche.js';
import { weiter } from '../kern/team.js';
import { fmt } from '../kern/zeit.js';
import * as Sp from '../speicher.js';
import { A, $, esc, I, knopf, kopf, leerText, seiten, akt, wechsel, setze, setzeMeta, setzeEinst, tu, zeichne, geh, dialog, schliessen, frage, toast, mehrz, schmutzig, sterneHtml } from './app.js';
import { kundenLoeschen } from './aktionen.js';

/* ---------- Papierkorb ---------- */
const kurz = (t) => { const x = String(t || '').replace(/\s+/g, ' ').trim(); return x.length > 90 ? x.slice(0, 89) + '…' : x; };
const kundeName = (id) => { if (A.je[id]) return A.je[id].name; const r = A.S.kunden[id]; return r && P.imKorb(r) ? r.alt.firma || '' : ''; };
/* Art, Zeichen und Name. Alles kommt aus gespeicherten Daten und wird beim Zeichnen maskiert. */
function was(x) {
  const a = x.r.alt; if (x.s === 'kunden') { const f = werte(a, Object.fromEntries(x.teile.filter((t) => t.s === 'meta').map((t) => [t.r.alt.f, t.r.alt.v]))), n = x.teile.filter((t) => t.s === 'eintraege').length; return ['Kunde', 'users', f.firma || [f.vor, f.nach].filter(Boolean).join(' ') || f.mail || f.tel || 'Ohne Namen', [f.ort, n && mehrz(n, 'Eintrag', 'Einträge')].filter(Boolean).join(', ')]; }
  if (x.s === 'vorlagen') return a.seq ? ['Sequenz', 'repeat', a.seq.name, mehrz(a.seq.schritte.length, 'Schritt', 'Schritte')] : ['Vorlage', 'file-text', a.name, kurz(a.betreff || a.text)];
  if (x.s === 'meta') return ['Datei', 'folder', (a.v || {}).n, kundeName(a.k)]; if (x.s === 'eintraege') return ['Eintrag', 'text', kurz(M.eintragText(a)), kundeName(a.k)]; if (x.s === 'aufgaben') return ['Aufgabe', 'list-checks', a.t, kundeName(a.k)];
  if (x.s === 'listen') return [a.kamp ? 'Kampagne' : 'Liste', a.kamp ? 'send' : 'list-checks', a.name, mehrz((a.ids || []).length, 'Kunde', 'Kunden')]; if (x.s === 'einwaende') return ['Einwand', 'message-circle', a.titel, kurz(a.text)]; if (x.s === 'belege') return [a.nr ? 'Angebot' : 'Entwurf', 'receipt', a.nr || (a.an || {}).firma, a.nr ? (a.an || {}).firma || '' : '']; if (x.s === 'abos') return ['Wiederkehrende Rechnung', 'repeat', ((a.vor || {}).an || {}).firma, kundeName(a.k)]; if (x.s === 'rechte') return ['Nutzungsrecht', 'key-round', a.was, kundeName(a.k)];
  if (x.s === 'projekte') return ['Projekt', 'folder', a.name, kundeName(a.k)]; if (x.s === 'pteile') return [{ aufgabe: 'Aufgabe', idee: 'Idee', datei: 'Datei', version: 'Datei', komm: 'Kommentar', kosten: 'Kosten' }[a.art] || 'Eintrag', a.art === 'aufgabe' ? 'list-checks' : a.art === 'idee' ? 'lightbulb' : a.art === 'komm' ? 'message-circle' : 'folder', a.n && a.art !== 'aufgabe' && a.art !== 'idee' ? a.n : kurz(a.t), (A.S.projekte[a.p] || {}).name || '']; return ['Ansicht', 'filter', a.name, ''];
}
export const korbZahl = () => P.korb(A.S).length;
seiten.papierkorb = { titel: () => 'Papierkorb', html() {
  const L = P.korb(A.S), n = A.korbMehr || 60;
  return `<div class="seite">${kopf('Papierkorb', `Gelöschtes bleibt ${P.TAGE} Tage hier, danach verschwindet es von selbst.`, L.length ? knopf('Papierkorb leeren', 'korbLeeren', { icon: 'trash-2', art: 'r' }) : '')}
  <section class="card karten">${L.slice(0, n).map((x) => { const [art, ic, name, unter] = was(x), d = { s: x.s, id: x.id }; return `<div class="li"><div class="row" style="align-items:flex-start;min-width:0"><span class="mu" title="${art}">${I(ic, 20)}</span><div style="min-width:0"><b class="nm" translate="no" style="overflow-wrap:anywhere">${esc(name || art)}</b><div class="mu sm"><span>${art}</span>${unter ? ` · <span translate="no">${esc(unter)}</span>` : ''}</div><div class="mu sm">Gelöscht am ${fmt.dj(x.am)}, noch ${mehrz(P.restTage(x.am), 'Tag', 'Tage')}</div></div></div><div class="row knoepfe">${knopf('Endgültig löschen', 'korbWeg', { art: 'k', d })}${knopf('Zurückholen', 'korbHolen', { icon: 'refresh-cw', d })}</div></div>`; }).join('') || leerText('Der Papierkorb ist leer.')}</section>${L.length > n ? `<div class="row" style="justify-content:center">${knopf(`${L.length - n} weitere zeigen`, 'korbMehr')}</div>` : ''}</div>`;
} };
akt.korbMehr = () => { A.korbMehr = (A.korbMehr || 60) + 100; zeichne(); };
const finde = (d) => P.korb(A.S).find((x) => x.s === d.s && x.id === d.id);
akt.korbHolen = (d) => {
  const x = finde(d); if (!x) return zeichne(); const [art, , name] = was(x), a = x.r.alt;
  if (x.s === 'eintraege' || x.s === 'aufgaben' || x.s === 'meta') { if (a.k && !A.je[a.k]) return toast('Hol zuerst den Kunden zurück, zu dem das gehört.'); }
  tu(() => { for (const t of x.teile) setze(t.s, t.r.alt); if (a.seq) { if (!A.s.sequenzen.some((q) => q.id === a.seq.id)) setzeEinst('sequenzen', [...A.s.sequenzen, a.seq]); setze(x.s, { id: x.id, x: 1 }); } else setze(x.s, a); }, `${art} „${kurz(name)}“ ist wieder da`, x.s === 'kunden' ? { knopf: ['Öffnen', () => geh('kunde', x.id)] } : {});
};
/* Endgültig heißt endgültig: Hier gibt es kein Rückgängig mehr */
const raus = async (X) => { const doks = X.flatMap((x) => P.endgueltig(A.S, x)); schmutzig(...new Set(X.flatMap((x) => [x, ...x.teile].map((t) => t.s)))); if (!A.uebung) for (const i of doks) await Sp.dokWeg(i).catch(() => {}); A.S && zeichne(); };
akt.korbWeg = async (d) => { const x = finde(d); if (!x) return zeichne(); const [art, , name] = was(x); if (!(await frage('Endgültig löschen?', `${art} „${kurz(name)}“ lässt sich danach nicht mehr zurückholen.`, 'Endgültig löschen', { rot: true }))) return; await raus([x]); toast('Endgültig gelöscht'); };
akt.korbLeeren = async () => { const L = P.korb(A.S); if (!L.length || !(await frage('Papierkorb leeren?', `${mehrz(L.length, 'Eintrag lässt', 'Einträge lassen')} sich danach nicht mehr zurückholen.`, 'Leeren', { rot: true }))) return; await raus(L); toast('Der Papierkorb ist leer'); };
/* Beim Start und einmal am Tag: Abgelaufenes wegräumen */
export async function korbAufraeumen() { if (A.uebung || !A.S) return; const r = P.verfallen(A.S); if (r.samm.length) schmutzig(...r.samm); for (const i of r.doks) await Sp.dokWeg(i).catch(() => {}); }

/* ---------- Doppelte Kunden ---------- */
export const doppelte = () => dubletten(A.L).filter((d) => !d.every((l) => M.meta(A.S, l.id, 'keinDoppel')));
seiten.doppelt = { titel: () => 'Doppelte Kunden', html() {
  const L = doppelte();
  return `<div class="seite">${kopf('Doppelte Kunden', 'Gleiche Nummer, E-Mail, Website oder gleicher Name am selben Ort.', knopf('Kunden', 'geh', { icon: 'chevron-left', d: { s: 'kunden' } }))}
  <section class="card karten">${L.slice(0, 100).map((g) => `<div class="li"><div style="min-width:0">${g.map((l) => `<div class="row wrap g8"><a class="nm" href="#/kunde/${encodeURIComponent(l.id)}">${esc(l.name)}</a><span class="mu sm">${esc([l.ort, l.eintraege.length && mehrz(l.eintraege.length, 'Eintrag', 'Einträge')].filter(Boolean).join(', '))}</span></div>`).join('')}</div><div class="row knoepfe">${knopf('Ist nicht doppelt', 'keinDoppel', { art: 'k', d: { ids: g.map((l) => l.id).join(',') } })}${knopf('Vergleichen', 'dopVergleich', { art: 'f', d: { ids: g.map((l) => l.id).join(',') } })}</div></div>`).join('') || leerText('Keine doppelten Kunden gefunden.')}</section>${L.length > 100 ? `<p class="mu">Es werden die ersten 100 von ${L.length} gezeigt.</p>` : ''}</div>`;
} };
akt.keinDoppel = (d) => tu(() => d.ids.split(',').forEach((i) => setzeMeta(i, 'keinDoppel', 1)), 'Gemerkt');
const ZEIG = ['person', 'tel', 'mail', 'web', 'adresse', 'branche', 'leistung'];
akt.dopVergleich = (d) => { const L = d.ids.split(',').map((i) => A.je[i]).filter(Boolean).slice(0, 6); if (L.length < 2) return toast('Hier gibt es nichts mehr zusammenzulegen.'); const fern = L.find((l) => weiter(l)); A.dop = { ids: L.map((l) => l.id), h: (fern || D.haupt(L)).id }; dialog({ titel: 'Kunden zusammenlegen', breit: true, html: '<div id="dop"></div>', fuss: knopf('Ist nicht doppelt', 'dopNein', { d: { ids: A.dop.ids.join(',') } }) + knopf('Zusammenlegen', 'dopLos', { art: 'f' }) }); dopZeichne(); };
function dopZeichne() {
  const L = A.dop.ids.map((i) => A.je[i]), z = (t, f) => { const W = L.map(f); return W.some(Boolean) ? `<tr><th>${t}</th>${W.map((w, i) => `<td${L[i].id === A.dop.h ? ' class="an"' : ''}>${w || '<span class="mu">fehlt</span>'}</td>`).join('')}</tr>` : ''; }, tx = (v) => (v ? `<span translate="no">${esc(v)}</span>` : '');
  $('#dop').innerHTML = `<p>Welche Karte soll bleiben? Fehlende Angaben kommen aus der anderen dazu, ebenso Verlauf, Aufgaben, Dateien und Rechnungen. Es geht nichts verloren.</p><div class="tw mt"><table class="tab dop"><tr><th></th>${L.map((l) => `<td${l.id === A.dop.h ? ' class="an"' : ''}><label class="row g8"><input type="radio" name="dop" data-c="dopWahl" data-id="${esc(l.id)}"${l.id === A.dop.h ? ' checked' : ''}><b translate="no">${esc(l.name)}</b></label></td>`).join('')}</tr>
  ${ZEIG.map((k) => z({ person: 'Ansprechpartner', tel: 'Telefon', mail: 'E-Mail', web: 'Website', adresse: 'Adresse', branche: 'Branche', leistung: 'Leistung' }[k], (l) => tx(k === 'adresse' ? [l.f.str, [l.f.plz, l.f.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') : k === 'person' ? l.person : k === 'tel' ? [l.f.tel, l.f.handy].filter(Boolean).map((t) => zeige('tel', t)).join(', ') : zeige(k, l.f[k])))).join('')}${z('Google', (l) => (l.sterne ? sterneHtml(l.sterne, l.bewertungen) : ''))}${z('Stufe', (l) => esc(l.status))}${z('Verlauf', (l) => mehrz(l.eintraege.length, 'Eintrag', 'Einträge'))}${z('Im CRM seit', (l) => l.neuSeit && fmt.dj(l.neuSeit))}</table></div>`;
}
wechsel.dopWahl = (_, d) => { A.dop.h = d.id; dopZeichne(); };
akt.dopNein = (d) => { schliessen(); akt.keinDoppel(d); };
akt.dopLos = () => {
  const { ids, h } = A.dop, H = A.je[h], N = ids.filter((i) => i !== h).map((i) => A.je[i]).filter(Boolean); if (!H || !N.length) return schliessen();
  const t = N.find((l) => weiter(l)); if (t) return toast(`${t.name} liegt gerade bei ${t.team.name}. Behalte diese Karte oder hol den Lead zuerst zurück.`, [], 7000);
  schliessen(); tu(() => {
    for (const n of N) {
      const l = M.baueLeads({ ...A.S, kunden: { [h]: A.S.kunden[h] } }, A.s)[0], p = D.plan(l, n); setze('kunden', { ...p.kunde, id: h }); for (const [k, v] of Object.entries(p.meta)) setzeMeta(h, k, v);
      for (const s of ['eintraege', 'aufgaben', 'belege', 'abos', 'projekte', 'rechte']) for (const r of Object.values(A.S[s])) if (!r.x && r.k === n.id) setze(s, { ...r, k: h });
      for (const r of Object.values(A.S.listen)) if (!r.x && Array.isArray(r.ids) && r.ids.includes(n.id)) setze('listen', { ...r, ids: [...new Set(r.ids.map((i) => (i === n.id ? h : i)))] });
      setze('eintraege', { id: M.neueId(), k: h, typ: 'notiz', t: p.notiz, ts: Date.now() }); kundenLoeschen([n.id]);
      const j = M.baueLeads({ ...A.S, kunden: { [h]: A.S.kunden[h] } }, A.s)[0]; if (j.eigeneStufe !== p.stufe) setze('eintraege', { id: M.neueId(), k: h, typ: 'status', stufe: p.stufe, ts: Date.now() + 1, auto: 1 });
    }
  }, `${mehrz(N.length + 1, 'Karte', 'Karten')} zusammengelegt`, { knopf: ['Öffnen', () => geh('kunde', h)] });
};
