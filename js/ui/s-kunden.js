import * as M from '../kern/modell.js';
import { suche, aehnlich } from '../kern/suche.js';
import { webMaengel, WAREN } from '../kern/check.js';
import { instaName, instaLink } from '../kern/text.js';
import { ohneKontakt, ohneSchritt, ohneAntwort } from '../kern/statistik.js';
import { fmt } from '../kern/zeit.js';
import { A, handy, $, esc, I, knopf, chip, wahl, feld, kopf, leadZeile, leerText, seiten, akt, wechsel, tippen, setze, setzeMeta, tu, ablegen, zeichne, geh, dialog, schliessen, mehrz, kundeLink, toast, frage } from './app.js';
import { laufStart, kundenLoeschen, seqDialog, neuerEintrag } from './aktionen.js';
import { pruefen } from '../scraper.js';
import { kampagneDialog } from './s-anschreiben.js';
import { laufKasten } from './s-ads.js';
import { ugcScore } from '../kern/ugc.js';
import { chance } from '../kern/treffer.js';
import { falte } from '../kern/text.js';
import { eigene, zeige } from '../kern/formular.js';
import { teams, fremd, vonPartner, weiter } from '../kern/team.js';
import { zuteilDialog } from './s-team.js';
import { exportDialog } from './s-import.js';
import { doppelte, korbZahl } from './s-papierkorb.js';
import { karteHtml, karteZeigen } from './s-karte.js';

const FILTER = [['alle', 'Alle', (l) => !M.zu(l)], ['dran', 'Heute dran', (l) => l.triage.p === 'jetzt'], ['neu', 'Neu', (l) => l.stufe === 'neu'], ['stern', 'Favoriten', (l) => l.stern], ['hot', 'Heiß', (l) => l.hot], ['ads', 'Mit Facebook-Ads', (l) => !M.zu(l) && l.ads && l.ads.status === 'ja'], ['ohneads', 'Ohne Facebook-Ads', (l) => !M.zu(l) && l.ads && l.ads.status === 'nein'], ['gads', 'Mit Google-Ads', (l) => !M.zu(l) && l.gads && l.gads.status === 'ja'], ['schwach', 'Website mit Schwächen', (l) => !M.zu(l) && l.web && webMaengel(l.pruef).length >= 2], ['insta', 'Mit Instagram', (l) => !M.zu(l) && instaName(l.f.instagram)], ['ohneinsta', 'Ohne Instagram', (l) => !M.zu(l) && !instaName(l.f.instagram)], ['shop', 'Mit Online-Shop', (l) => !M.zu(l) && l.pruef && l.pruef.shop], ['antwort', 'Ohne Antwort', null], ['ohneweb', 'Ohne Website', (l) => !M.zu(l) && !l.web], ['mail', 'Mit E-Mail', (l) => !M.zu(l) && l.mail], ['ohne', 'Ohne nächsten Schritt', null], ['lange', 'Lange kein Kontakt', null], ['schlaf', 'Eingeschlafen', null], ['pause', 'Pausiert', (l) => l.pauseBis], ['beendet', 'Beendet', (l) => M.zu(l)], ['sperre', 'Sperrliste', (l) => l.sperre]];
/* Je Partner zwei Listen */
const teamF = () => teams(A.s).flatMap((t) => [['von_' + t.id, `Von ${t.name}`], ['an_' + t.id, `An ${t.name}`]]);
const SORT = [['prio', 'Wichtigste zuerst'], ['neu', 'Zuletzt hinzugefügt'], ['name', 'Name'], ['wert', 'Höchster Deal-Wert'], ['sterne', 'Beste Bewertung'], ['schwach', 'Schwächste Bewertung'], ['bew', 'Meiste Bewertungen'], ['kontakt', 'Längster ohne Kontakt'], ['termin', 'Nächster Termin'], ['ugc', 'Bester UGC-Score'], ['score', 'Bester Lead-Score'], ['ort', 'Ort']];
const LEER = { q: '', f: 'alle', s: 'prio', tag: '', quelle: '', branche: '', ware: '', stufe: '', ort: '', sterne: '', score: '', kamp: '', ef: '', ew: '' };
const F = () => (A.filter.k = { ...LEER, ...(A.filter.k || {}) });
/* Zahl der zusätzlichen Filter, für den Knopf „Mehr Filter“ */
const mehrAn = (f) => ['tag', 'quelle', 'branche', 'ware', 'stufe', 'ort', 'sterne', 'score', 'kamp', 'ef'].filter((k) => f[k]).length;
export function gefiltert() {
  const f = F(); if (f.q.trim()) return suche(A.L, f.q);
  if (f.f.startsWith('von_') || f.f.startsWith('an_')) { const [w, id] = [f.f.slice(0, 3), f.f.replace(/^(von|an)_/, '')], L = A.L.filter((l) => l.team && l.team.t === id && (w === 'von' ? vonPartner(l) : weiter(l))); return sortiert(L, f); }
  let L = f.f === 'antwort' ? ohneAntwort(A.L, A.s.antwortTage) : f.f === 'ohne' ? ohneSchritt(A.L) : f.f === 'lange' ? ohneKontakt(A.L, A.s.kontaktTage) : f.f === 'schlaf' ? ohneKontakt(A.L, A.s.ruheTage) : A.L.filter((FILTER.find((x) => x[0] === f.f) || FILTER[0])[2]);
  /* Zugeteilte Leads stehen nur in „Von …“, nie zwischen den eigenen */ L = L.filter((l) => !fremd(l));
  if (f.tag) L = L.filter((l) => l.tags.includes(f.tag)); if (f.quelle) L = L.filter((l) => l.quelle === f.quelle); if (f.branche) L = L.filter((l) => l.branche === f.branche); if (f.ware) L = L.filter((l) => l.pruef && (l.pruef.ware || []).includes(f.ware));
  if (f.stufe) L = L.filter((l) => l.stufe === f.stufe); if (+f.sterne) L = L.filter((l) => l.sterne >= +f.sterne); if (+f.score) L = L.filter((l) => chance(l).punkte >= +f.score);
  if (f.ort) { const O = f.ort.split(',').map((x) => falte(x.trim())).filter(Boolean); L = L.filter((l) => O.some((o) => (/^\d+$/.test(o) ? String(l.f.plz).startsWith(o) : falte(l.ort).includes(o)))); } if (f.kamp) { const x = A.S.listen[f.kamp], I = new Set((x && !x.x && x.ids) || []); L = L.filter((l) => I.has(l.id)); }
  /* Eigenes Feld: ohne Text zählt, wer dort etwas stehen hat */ const ef = f.ef && eigene().find((x) => x.k === f.ef); if (ef) { const w = falte(f.ew.trim()); L = L.filter((l) => l.f[ef.k] && (!w || falte(zeige(ef.k, l.f[ef.k])).includes(w))); }
  return sortiert(L, f);
}
function sortiert(L, f) {
  if (f.s === 'ugc') { const P = new Map(L.map((l) => [l, ugcScore(l).punkte])); return [...L].sort((a, b) => P.get(b) - P.get(a) || M.nachPrio(a, b)); }
  if (f.s === 'score') { const P = new Map(L.map((l) => [l, chance(l).punkte])); return [...L].sort((a, b) => P.get(b) - P.get(a) || M.nachPrio(a, b)); }
  const s = { prio: M.nachPrio, ort: (a, b) => (a.ort || 'zzz').localeCompare(b.ort || 'zzz', 'de') || a.name.localeCompare(b.name, 'de'), neu: (a, b) => b.neuSeit - a.neuSeit, name: (a, b) => a.name.localeCompare(b.name, 'de'), wert: (a, b) => b.wert - a.wert, sterne: (a, b) => b.sterne - a.sterne || b.bewertungen - a.bewertungen, schwach: (a, b) => (a.sterne || 9) - (b.sterne || 9), bew: (a, b) => b.bewertungen - a.bewertungen, kontakt: (a, b) => a.letzterKontakt - b.letzterKontakt, termin: (a, b) => (a.termin || 9e15) - (b.termin || 9e15) }[f.s] || M.nachPrio;
  return [...L].sort(s);
}
const instaZeile = (l) => { const n = instaName(l.f.instagram); return n ? `<div class="sm"><a href="${esc(instaLink(n))}" target="_blank" rel="noopener noreferrer">Instagram @${esc(n)}</a></div>` : ''; };
const trefferHtml = () => {
  const f = F(), L = gefiltert(), D = f.q ? 0 : doppelte().length;
  A.reihenfolge = L.map((l) => l.id);
  if (!L.length) { const v = f.q ? aehnlich(A.L, f.q) : []; return v.length ? `<section class="card karten"><div class="kopf"><h2>Meintest du …</h2></div>${v.map((l) => leadZeile(l)).join('')}</section>` : `<section class="card">${leerText(f.q ? `Nichts gefunden für „${esc(f.q)}“.` : A.L.length ? 'In diesem Filter ist niemand.' : 'Noch keine Kunden. Unter „Scrapen“ findest du Firmen, oder leg selbst eine an.')}</section>`; }
  const n = A.mehr || 60, gew = [...A.wahl].filter((i) => A.je[i]).length;
  return `${D ? `<div class="banner i" id="dub"><span>${mehrz(D, 'möglicher doppelter Kunde', 'mögliche doppelte Kunden')}</span>${knopf('Ansehen', 'geh', { art: 'k', d: { s: 'doppelt' } })}</div>` : ''}
  ${gew ? `<div class="banner i"><span>${gew} ausgewählt</span><span class="row wrap g8">${knopf('Anrufen', 'wahlLauf', { icon: 'play', art: 'k' })}${knopf('Als Liste speichern', 'wahlListe', { art: 'k' })}${knopf('Etikett', 'wahlTag', { art: 'k' })}${knopf('Anschreiben', 'wahlSchreiben', { icon: 'send', art: 'k' })}${knopf('Sequenz', 'wahlSeq', { art: 'k' })}${teams(A.s).length ? knopf('Zuteilen', 'wahlTeam', { icon: 'forward', art: 'k' }) : ''}${knopf('Mehr', 'wahlMehr', { icon: 'ellipsis', art: 'k' })}${knopf('Löschen', 'wahlLoeschen', { icon: 'trash-2', art: 'k' })}${knopf('Auswahl aufheben', 'wahlWeg', { art: 'k' })}</span></div>` : ''}
  <div class="row sp wrap"><span class="mu sm">${mehrz(L.length, 'Kunde', 'Kunden')}</span><button class="link sm" data-a="wahlAlle">Alle ${L.length} auswählen</button></div><section class="card karten">${L.slice(0, n).map((l) => leadZeile(l, { haken: true, ampel: true, score: true, zusatz: instaZeile(l) + (f.s === 'score' || f.score ? `<div class="mu sm">Lead-Score ${chance(l).punkte}</div>` : '') + (f.s === 'ugc' ? `<div class="mu sm">UGC-Score ${ugcScore(l).punkte}</div>` : '') + (f.s === 'neu' && l.neuSeit ? `<div class="mu sm">Dazu seit ${fmt.dj(l.neuSeit)}</div>` : '') })).join('')}</section>${L.length > n ? `<div class="row" style="justify-content:center">${knopf(`${L.length - n} weitere zeigen`, 'mehr')}</div>` : ''}`;
};
seiten.kunden = { titel: () => 'Kunden', html(teil) {
  const f = F(), an = Object.values(A.S.ansichten).filter((x) => !x.x);
  return `<div class="seite">${kopf('Kunden', '', `<div class="search">${I('search', 18)}<input id="kq" type="search" placeholder="${handy() ? 'Suchen' : 'Firma, Nummer, Ort oder E-Mail'}" value="${esc(f.q)}" data-i="suche" aria-label="Kunden suchen"${teil === 'suche' ? ' autofocus' : ''}></div><label class="btn nurmac" style="cursor:pointer">${I('upload', 18)}CSV einlesen<input type="file" class="sr" accept=".csv,.txt,.tsv,text/csv" data-c="csvEin"></label>${knopf(A.kkarte ? 'Liste' : 'Karte', 'karteUm', { icon: A.kkarte ? 'list-checks' : 'map' })}${knopf('Exportieren', 'exportieren', { icon: 'download', art: 'nurmac' })}${knopf('Neuer Kunde', 'kundeNeu', { icon: 'plus' })}`)}
  ${laufKasten()}
  <div class="chips roll">${[['alle', teams(A.s).length ? 'Eigene' : 'Alle'], ...teamF(), ...FILTER.slice(1)].filter(([k]) => /^(von|an)_/.test(k) || ['alle', 'dran', 'neu', 'ads', 'ohneads', 'insta', 'ohne', 'stern'].includes(k) || k === f.f).map(([k, t]) => chip(t, 'filter', f.f === k && !f.q, { f: k })).join('')}${knopf(mehrAn(f) || f.s !== 'prio' ? `Mehr Filter (${mehrAn(f) + (f.s !== 'prio')})` : 'Mehr Filter', 'mehrFilter', { icon: 'sliders-horizontal', art: 'k' })}${an.map((x) => chip(x.name, 'ansicht', !f.q && gleich(f, x.f), { id: x.id })).join('')}</div>
  ${A.kkarte ? karteHtml(gefiltert()) : ''}<div id="treffer" class="col g14">${trefferHtml()}</div>${korbZahl() ? `<div><button class="link sm" data-a="geh" data-s="papierkorb">${I('trash-2', 16)}Papierkorb (${korbZahl()})</button></div>` : ''}</div>`;
}, danach(teil) { if (A.kkarte) karteZeigen(); if (teil === 'suche') { const e = $('#kq'); if (e && document.activeElement !== e) e.focus(); } } };
/* Beim Tippen in der Suche nur die Zahlen und Punkte tauschen, die Karte selbst bleibt stehen */
function karteNeu(k) { const L = gefiltert(), t = document.createElement('template'); t.innerHTML = karteHtml(L); k.lastElementChild.replaceWith(t.content.firstElementChild.lastElementChild); karteZeigen(L); }
let st = 0;
tippen.suche = (v) => { F().q = v; clearTimeout(st); st = setTimeout(() => { const e = $('#treffer'); if (e) e.innerHTML = trefferHtml(); const k = $('#kkarten'); if (k) karteNeu(k); }, 90); };
tippen.suchStart = (v) => { F().q = v; geh('kunden', 'suche'); };
akt.filter = (d) => { Object.assign(F(), { f: d.f, q: '' }); A.mehr = 0; if (A.seite !== 'kunden') geh('kunden'); else zeichne(); };
akt.mehr = () => { A.mehr = (A.mehr || 60) + 100; zeichne(); };
const gleich = (f, g) => Object.keys(LEER).every((k) => k === 'q' || String(f[k] || '') === String({ ...LEER, ...(g || {}) }[k] || ''));
const ansichten = () => Object.values(A.S.ansichten).filter((x) => !x.x);
akt.mehrFilter = () => {
  const f = F(), tags = [...new Set(A.L.flatMap((l) => l.tags))].sort(), wa = Object.entries(WAREN).filter(([k]) => A.L.some((l) => l.pruef && (l.pruef.ware || []).includes(k))), qu = [...new Set(A.L.map((l) => l.quelle).filter(Boolean))].sort(), br = [...new Set(A.L.map((l) => l.branche).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de')), li = Object.values(A.S.listen).filter((x) => !x.x), an = ansichten();
  dialog({ titel: 'Filter und Sortierung', breit: true, html: `<div class="felder">${wahl('f-f', 'Filter', [...FILTER.map(([k, t]) => [k, t]), ...teamF()], f.f)}${wahl('f-s', 'Sortierung', SORT, f.s)}${wahl('f-st', 'Stufe', [['', 'Alle'], ...M.STUFEN.map(([k, n]) => [k, n])], f.stufe)}${br.length ? wahl('f-b', 'Branche', [['', 'Alle'], ...br], f.branche) : ''}${feld('f-o', 'Ort oder Postleitzahl', f.ort, { ph: 'Zum Beispiel: Köln, 40', hilfe: 'Mehrere mit Komma. 40 findet alle Postleitzahlen, die so anfangen.' })}${wahl('f-sc', 'Lead-Score', [['', 'Egal'], ...[40, 50, 60, 70, 80].map((n) => [n, `ab ${n}`])], f.score)}${wahl('f-sn', 'Google-Sterne', [['', 'Egal'], ...[3, 4, 4.5].map((n) => [n, `ab ${String(n).replace('.', ',')}`])], f.sterne)}${tags.length ? wahl('f-t', 'Etikett', [['', 'Alle'], ...tags], f.tag) : ''}${wa.length ? wahl('f-w', 'Verkauft', [['', 'Egal'], ...wa], f.ware) : ''}${qu.length ? wahl('f-q', 'Quelle', [['', 'Alle'], ...qu], f.quelle) : ''}${li.length ? wahl('f-k', 'Kampagne oder Liste', [['', 'Alle'], ...li.map((x) => [x.id, x.name])], f.kamp) : ''}${eigene().length ? wahl('f-ef', 'Eigenes Feld', [['', 'Egal'], ...eigene().map((x) => [x.k, x.lang])], f.ef) + feld('f-ew', 'Darin steht', f.ew, { ph: 'Leer: alles, was ausgefüllt ist' }) : ''}</div>
  ${feld('f-n', 'Als neue Ansicht speichern (freiwillig)', '', { ph: 'Name der Ansicht' })}${an.length ? `<div><h3>Deine Ansichten</h3>${an.map((x) => `<div class="row g8" style="padding:6px 0"><input class="f1" id="f-an-${esc(x.id)}" value="${esc(x.name)}" aria-label="Name der Ansicht" maxlength="60" autocomplete="off">${knopf('Filter übernehmen', 'ansichtNeu', { art: 'k', titel: 'Die Filter von oben in dieser Ansicht speichern', d: { id: x.id } })}${knopf('', 'ansichtWeg', { icon: 'trash-2', art: 'k', titel: `${x.name} löschen`, d: { id: x.id } })}</div>`).join('')}</div>` : ''}`, fuss: knopf('Zurücksetzen', 'filterNull') + knopf('Anwenden', 'filterAn', { art: 'f' }) });
};
const v = (id) => ($(id) ? $(id).value : ''), ausDialog = () => ({ f: v('#f-f'), s: v('#f-s'), tag: v('#f-t'), quelle: v('#f-q'), branche: v('#f-b'), ware: v('#f-w'), stufe: v('#f-st'), ort: v('#f-o').trim().slice(0, 200), sterne: v('#f-sn'), score: v('#f-sc'), kamp: v('#f-k'), ef: v('#f-ef'), ew: v('#f-ew').trim().slice(0, 100) });
const namen = () => ansichten().map((x) => [x, (document.getElementById('f-an-' + x.id) || { value: x.name }).value.trim().slice(0, 60)]).filter(([x, n]) => n && n !== x.name);
akt.filterAn = () => { const n = v('#f-n').trim().slice(0, 60), um = namen(); Object.assign(F(), ausDialog(), { q: '' }); A.mehr = 0; schliessen(); if (!n && !um.length) return zeichne(); tu(() => { for (const [x, t] of um) setze('ansichten', { ...x, name: t }); if (n) { const { q, ...f } = F(); setze('ansichten', { id: M.neueId(), name: n, f }); } }, n ? `Ansicht „${n}“ gespeichert` : 'Ansicht umbenannt'); };
akt.ansichtNeu = (d) => { const x = A.S.ansichten[d.id], f = ausDialog(), n = v('#f-an-' + CSS.escape(d.id)).trim().slice(0, 60) || x.name; Object.assign(F(), f, { q: '' }); schliessen(); tu(() => setze('ansichten', { ...x, name: n, f }), `Ansicht „${n}“ geändert`); };
akt.filterNull = () => { A.filter.k = null; schliessen(); zeichne(); };
akt.ansicht = (d) => { A.filter.k = { ...LEER, ...A.S.ansichten[d.id].f, q: '' }; A.mehr = 0; if (A.seite !== 'kunden') geh('kunden'); else zeichne(); };
akt.ansichtWeg = (d) => { schliessen(); tu(() => ablegen('ansichten', d.id), 'Ansicht gelöscht'); };
wechsel.waehle = (an, d) => { an ? A.wahl.add(d.id) : A.wahl.delete(d.id); zeichne(); };
const gewaehlt = () => [...A.wahl].filter((i) => A.je[i]);
akt.wahlWeg = () => { A.wahl.clear(); zeichne(); };
akt.wahlLauf = () => { const i = gewaehlt().filter((x) => A.je[x].tel); if (!i.length) return toast('Von den ausgewählten Kunden hat keiner eine Nummer.'); A.wahl.clear(); laufStart(i, 'Auswahl'); };
akt.wahlListe = () => dialog({ titel: 'Als Liste speichern', html: feld('l-n', 'Name der Liste', '', { ph: 'Zum Beispiel: Freitag anrufen' }), fuss: knopf('Speichern', 'listeSpeichern', { art: 'f' }) });
akt.listeSpeichern = () => { const n = v('#l-n').trim(); if (!n) throw new Error('Gib der Liste einen Namen.'); const ids = gewaehlt(); A.wahl.clear(); schliessen(); tu(() => setze('listen', { id: M.neueId(), name: n, ids }), `Liste „${n}“ gespeichert`); };
akt.wahlTag = () => dialog({ titel: 'Etikett vergeben', html: feld('l-t', 'Etikett', ''), fuss: knopf('Vergeben', 'tagAlle', { art: 'f' }) });
akt.tagAlle = () => { const t = v('#l-t').trim(); if (!t) throw new Error('Schreib ein Etikett.'); const ids = gewaehlt(); A.wahl.clear(); schliessen(); tu(() => ids.forEach((i) => setzeMeta(i, 'tags', [...new Set([...A.je[i].tags, t])])), `Etikett „${t}“ vergeben`); };
akt.wahlAlle = () => { for (const l of gefiltert()) A.wahl.add(l.id); zeichne(); };
akt.wahlSchreiben = () => { A.filter.a = { ...(A.filter.a || {}), kreis: 'auswahl', ids: gewaehlt(), st: 'offen' }; A.wahl.clear(); geh('anschreiben'); };
akt.wahlTeam = () => { const ids = gewaehlt(); zuteilDialog(ids.length, 0, () => { A.wahl.clear(); return ids; }); };
akt.wahlSeq = () => seqDialog(gewaehlt());
akt.wahlLoeschen = async () => { const ids = gewaehlt(); if (!ids.length || !(await frage(`${mehrz(ids.length, 'Kunden', 'Kunden')} löschen?`, 'Sie kommen mit Notizen und Verlauf für 30 Tage in den Papierkorb und lassen sich von dort zurückholen.', 'Löschen', { rot: true }))) return; A.wahl.clear(); tu(() => kundenLoeschen(ids), mehrz(ids.length, 'Kunde gelöscht', 'Kunden gelöscht')); };
/* Mehrere auf einmal: Stufe, Pause, Sperrliste, Prüfen, Datei */
const fuerAlle = (fn, m) => { const ids = gewaehlt(); if (!ids.length) return toast('Es ist niemand ausgewählt.'); A.wahl.clear(); schliessen(); tu(() => ids.forEach(fn), `${mehrz(ids.length, 'Kunde', 'Kunden')}: ${m}`); };
akt.wKampagne = () => kampagneDialog(gewaehlt());
akt.wahlMehr = () => { const n = gewaehlt().length, z = (t, h) => `<div><h3 style="margin-bottom:8px">${t}</h3><div class="chips">${h}</div></div>`; dialog({ titel: `${mehrz(n, 'Kunde', 'Kunden')} ausgewählt`, html: `<div class="col g18">${z('Stufe setzen', M.STUFEN.map(([s, t]) => chip(t, 'wStufe', false, { s })).join(''))}${z('Pausieren', [[7, '1 Woche'], [14, '2 Wochen'], [30, '1 Monat'], [90, '3 Monate']].map(([t, x]) => chip(x, 'wPause', false, { t })).join('') + chip('Pause beenden', 'wPause', false, { t: 0 }))}${handy() ? '' : z('Prüfen', [['web', 'Websites'], ['ads', 'Facebook-Ads'], ['gads', 'Google-Ads']].map(([w, t]) => chip(t, 'wPruefen', false, { w })).join(''))}${z('Weiteres', chip('In eine Kampagne', 'wKampagne', false) + chip('Auf die Sperrliste', 'wSperre', false) + chip('Exportieren', 'wCsv', false))}</div>` }); };
akt.wStufe = (d) => fuerAlle((i) => { if (A.je[i].stufe !== d.s) neuerEintrag(i, { typ: 'status', stufe: d.s }); }, M.stufeName(d.s));
akt.wPause = (d) => fuerAlle((i) => setzeMeta(i, 'pause', +d.t ? Date.now() + d.t * 864e5 : null), +d.t ? 'pausiert' : 'Pause beendet');
akt.wPruefen = (d) => { const ids = gewaehlt(); A.wahl.clear(); schliessen(); zeichne(); return pruefen(ids, d.w); };
akt.wSperre = async () => { const ids = gewaehlt(); if (await frage(`${mehrz(ids.length, 'Kunden', 'Kunden')} sperren?`, 'Anrufe und Nachrichten sind dann gesperrt, und der Scraper übernimmt diese Firmen nicht noch einmal.', 'Sperren')) fuerAlle((i) => setzeMeta(i, 'sperre', Date.now()), 'auf der Sperrliste'); };
akt.wCsv = () => exportDialog(gewaehlt().map((i) => A.je[i])); akt.exportieren = () => exportDialog(gefiltert());
export const nachbar = (id, n) => { const R = A.reihenfolge && A.reihenfolge.includes(id) ? A.reihenfolge : A.L.filter((l) => !M.zu(l)).sort(M.nachPrio).map((l) => l.id); const i = R.indexOf(id); return { i, n: R.length, id: R[i + n] }; };
