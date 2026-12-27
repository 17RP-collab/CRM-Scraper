/* Seite „Stellen“: neue Stellen bei Interamt, je Ort erst prüfen, dann holen */
import { stelleLink, wunschOk, WUNSCH_MAX, KM, KM0, SORT, sortiert, fristTage, abgelaufen, tagText, fristWort, kundeAusStelle } from '../kern/stellen.js';
import { webKurz, falte } from '../kern/text.js';
import { crmIndex } from '../kern/treffer.js';
import { telSchoen } from '../kern/kontakt.js';
import { csv } from '../kern/datei.js';
import { tagKey } from '../kern/zeit.js';
import { scStopp } from '../scraper.js';
import { stellen, neue, stellenLaden, stellenNeu, ortDazu, ortWeg, ortPruefen, ortHolen, wunschSetzen, sortSetzen, stellenWeg, stellenUebernehmen } from '../stellen.js';
import { A, $, esc, I, knopf, chip, feld, wahl, kopf, balken, leerText, seiten, akt, wechsel, tippen, formular, haken, zeichne, frage, toast, laden, handy, mehrz, zeitText } from './app.js';

const W = () => (A.stw = A.stw || new Set()), name = (o) => [o.ort, o.q, `${o.km} km`].filter(Boolean).join(', ');
let geladen = false;
seiten.stellen = { titel: () => 'Stellen', html() {
  const s = stellen(), n = Object.keys(s.T).length;
  return `<div class="seite">${kopf('Stellen', 'Neue Stellen bei Interamt. Erst prüfen, wie viele es gibt, dann so viele scrapen, wie du möchtest.')}
  ${handy() ? `<div class="banner i"><span>Das Scrapen läuft in Chrome am Mac, weil dort das Add-on liest.</span></div>` : !A.addon && !A.uebung ? `<div class="banner"><span>Das Add-on ist in diesem Browser nicht verbunden. Wie du es lädst, steht in der Anleitung.</span></div>` : ''}
  <section class="card pad"><form data-f="stOrt" class="row wrap" style="align-items:flex-end;gap:14px"><div class="f1" style="min-width:200px">${feld('st-o', 'Ort oder Postleitzahl', '', { ph: 'Zum Beispiel: Köln', d: { halt: '' } })}</div><div class="f1" style="min-width:200px">${feld('st-q', 'Stichwort (freiwillig)', '', { ph: 'Zum Beispiel: Verwaltung', d: { halt: '' } })}</div><div style="width:130px">${wahl('st-km', 'Umkreis', KM.map((k) => [k, `${k} km`]), KM0)}</div><button class="btn f">${I('plus', 18)}Ort hinzufügen</button></form></section>
  <div class="row wrap g8"><span style="font-weight:600;font-size:.93rem">Reihenfolge</span><div class="chips">${SORT.map(([k, t]) => chip(t, 'stSort', s.sort === k, { k })).join('')}</div><span class="mu sm">Gilt fürs Scrapen und für die Liste.</span></div>
  <div id="st-orte">${orteHtml()}</div>${n ? `<div id="st-liste" class="col g14">${listeHtml()}</div>` : ''}</div>`;
}, danach() { if (!geladen) { geladen = true; stellenLaden().then(zeichne, () => toast('Die gespeicherten Stellen ließen sich nicht lesen.')); } } };
function orteHtml() { const L = stellen().orte; return L.length ? `<section class="card">${L.map(ortHtml).join('')}</section>` : `<section class="card">${leerText('Noch kein Ort. Trag oben einen ein und klick dann auf „Neue Stellen prüfen“.')}</section>`; }
function ortHtml(o) {
  const x = A.stLauf && A.stLauf.id === o.id ? A.stLauf : null, zu = !!A.stLauf, F = neue(o), n = F.length, holen = x && x.art === 'holen';
  const stand = x ? (holen ? `${x.i} von ${mehrz(x.soll, 'Stelle', 'Stellen')} geholt` : `Prüft gerade, ${mehrz(x.n, 'Stelle', 'Stellen')} gesehen`) : !o.ts ? 'Noch nicht geprüft' : `Geprüft ${esc(zeitText(o.ts))}: ${mehrz(o.n, 'Stelle', 'Stellen')} bei Interamt${o.plz ? ` rund um ${esc(o.plz)}` : ''}${o.mehr ? ', davon die ersten 1.000 angesehen' : ''}`;
  return `<div class="li" data-ort="${esc(o.id)}"><div class="col g8" style="min-width:0"><div class="row wrap g8"><b class="nm">${esc(name(o))}</b>${o.ts && !(x && !holen) ? `<span class="tag ${n ? 'g' : 'n'}" data-rolle-neu>${n ? `${mehrz(n, 'neue Stelle', 'neue Stellen')}` : 'Nichts Neues'}</span>` : ''}</div><span class="mu sm">${stand}</span>${holen ? balken((x.i / x.soll) * 100) : ''}</div>
  <div class="row wrap end">${x ? knopf('Anhalten', 'stHalt', { icon: 'pause' }) : `${knopf('Neue Stellen prüfen', 'stPruefen', { icon: 'refresh-cw', art: n ? '' : 'f', aus: zu, d: { id: o.id } })}${n ? `<label class="row g6"><span class="sm">Wie viele?</span><input id="st-w-${esc(o.id)}" type="number" min="1" max="${Math.min(n, WUNSCH_MAX)}" value="${wunschOk(o.wunsch, n)}" data-c="stWunsch" data-id="${esc(o.id)}" aria-label="Wie viele neue Stellen holen" style="width:84px"></label>${knopf('Scrapen', 'stHolen', { icon: 'radar', art: 'f', aus: zu, d: { id: o.id } })}` : ''}${knopf('', 'stOrtWeg', { icon: 'trash-2', titel: 'Ort löschen', aus: zu, d: { id: o.id } })}`}</div></div>`;
}
const sichtbar = () => { const q = falte(A.stq || ''), o = A.sto || '', h = tagKey(), L = Object.values(stellen().T).filter((t) => (!o || (o === 'ab' ? abgelaufen(t, h) : t.von === o)) && (!q || falte([t.titel, t.behoerde, t.ort, t.person, t.zum].join(' ')).includes(q))); return sortiert(L, stellen().sort, h); };
/* Eingestellt am, Frist und wie lange sie noch läuft */
function fristHtml(t) { const n = fristTage(t, tagKey()), rest = n == null || n > 7 ? '' : n < 0 ? ['r', 'Frist abgelaufen'] : ['w', n === 0 ? 'Frist endet heute' : `noch ${mehrz(n, 'Tag', 'Tage')}`]; return `${t.seit ? `<div class="mu sm">Eingestellt ${tagText(t.seit)}</div>` : ''}${fristWort(t) ? `<div class="mu sm" style="white-space:normal">Frist ${esc(fristWort(t))}</div>` : ''}${rest ? `<span class="tag ${rest[0]}" style="margin-top:4px">${rest[1]}</span>` : ''}`; }
function listeHtml() {
  const G = Object.values(stellen().T), L = sichtbar(), w = W(), gew = L.filter((t) => w.has(t.id)).length, n = A.stm || 100, im = crmIndex(A.L), O = stellen().orte.filter((o) => G.some((t) => t.von === o.id)), ab = G.filter((t) => abgelaufen(t, tagKey())).length, drin = (t) => (A.S.eintraege['st_' + t.id] && !A.S.eintraege['st_' + t.id].x) || im(alsTreffer(t));
  return `<div class="row wrap"><div class="chips">${chip('Alle', 'stFilter', !A.sto, { o: '' }, G.length)}${O.map((o) => chip(name(o), 'stFilter', A.sto === o.id, { o: o.id }, G.filter((t) => t.von === o.id).length)).join('')}${ab || A.sto === 'ab' ? chip('Frist abgelaufen', 'stFilter', A.sto === 'ab', { o: 'ab' }, ab) : ''}</div><div class="search f1" style="min-width:180px">${I('search', 18)}<input id="st-s" type="search" placeholder="Stelle, Behörde oder Name" value="${esc(A.stq || '')}" data-i="stSuche" aria-label="In den Stellen suchen"></div></div>
  <div class="row sp wrap"><span class="mu">${mehrz(L.length, 'Stelle', 'Stellen')}${gew ? `, ${gew} ausgewählt` : ''}</span><div class="row wrap">${knopf(gew && gew === L.length ? 'Auswahl aufheben' : 'Alle wählen', 'stAlle', { icon: 'list-checks', art: 'k' })}${knopf('CSV', 'stCsv', { icon: 'download', art: 'k', titel: 'Stellen als CSV laden' })}${knopf('Löschen', 'stWeg', { icon: 'trash-2', art: 'k', aus: !gew })}${knopf(gew ? `${gew} ins CRM übernehmen` : 'Ins CRM übernehmen', 'stCrm', { icon: 'plus', art: 'f k', aus: !gew })}</div></div>
  <section class="card tw" data-rolle="stellen"><table class="tab"><thead><tr><th><span class="sr">Auswahl</span></th><th>Stelle</th><th>Frist</th><th>Besetzung zum</th><th>Behörde</th><th>Ansprechpartner</th><th>Homepage</th></tr></thead><tbody>${L.slice(0, n).map((t) => `<tr><td><input type="checkbox" data-c="stWahl" data-id="${esc(t.id)}" aria-label="${esc(t.titel)} auswählen"${w.has(t.id) ? ' checked' : ''}></td><td translate="no"><a class="nm" href="${esc(stelleLink(t.id))}" target="_blank" rel="noopener noreferrer">${esc(t.titel)}</a><div class="mu sm">${esc(t.ort)}</div></td><td style="white-space:nowrap">${fristHtml(t)}</td><td style="overflow-wrap:break-word" translate="no">${esc(t.zum) || '<span class="mu">keine Angabe</span>'}</td><td><span translate="no">${esc(t.behoerde)}</span>${drin(t) ? ' <span class="tag g">Im CRM</span>' : ''}</td><td class="sm" translate="no">${esc(t.person) || '<span class="mu">keine Angabe</span>'}${t.tel ? `<div class="num" style="white-space:nowrap">${esc(telSchoen(t.tel))}</div>` : ''}${t.mail ? `<div>${esc(t.mail)}</div>` : ''}</td><td class="sm">${t.web ? `<a href="${esc(t.web)}" target="_blank" rel="noopener noreferrer">${esc(webKurz(t.web))}</a>` : '<span class="mu">keine Angabe</span>'}</td></tr>`).join('') || `<tr><td colspan="7">${leerText('Keine Stelle passt zu diesem Filter.')}</td></tr>`}</tbody></table></section>${L.length > n ? `<div class="row" style="justify-content:center">${knopf(`${L.length - n} weitere zeigen`, 'stMehr')}</div>` : ''}`;
}
const alsTreffer = (t) => { const k = kundeAusStelle(t, 0); return { id: k.id, name: k.firma, tel: '', web: k.web, adresse: k.adresse }; };
/* Während des Laufs nur neu zeichnen, wenn die Seite offen ist und niemand gerade etwas eintippt */
let zt = 0; haken.stellen = () => { if (zt) return; zt = setTimeout(() => { zt = 0; if (A.seite === 'stellen' && !$('#dlg').open) zeichne(); }, 250); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && geladen) stellenNeu(); });

formular.stOrt = async () => { const o = $('#st-o'), q = $('#st-q'); if (!o.value.trim()) { o.focus(); throw new Error('Gib einen Ort ein.'); } await ortDazu(o.value, q.value, $('#st-km').value); o.value = ''; q.value = ''; zeichne(); };
akt.stPruefen = (d) => ortPruefen(d.id); akt.stHolen = (d) => { const e = document.getElementById('st-w-' + d.id); return ortHolen(d.id, e ? e.value : 1); };
wechsel.stWunsch = (v, d) => wunschSetzen(d.id, v);
akt.stHalt = () => scStopp();
akt.stOrtWeg = async (d) => { const o = stellen().orte.find((x) => x.id === d.id); if (o && (await frage('Ort löschen?', `„${name(o)}“ verschwindet aus der Liste. Geholte Stellen bleiben.`, 'Löschen', { rot: true }))) { if (A.sto === d.id) A.sto = ''; await ortWeg(d.id); } };
akt.stSort = (d) => sortSetzen(d.k);
akt.stFilter = (d) => { A.sto = d.o; A.stm = 0; zeichne(); }; akt.stMehr = () => { A.stm = (A.stm || 100) + 200; zeichne(); };
let sq = 0; tippen.stSuche = (v) => { A.stq = v; clearTimeout(sq); sq = setTimeout(zeichne, 200); };
wechsel.stWahl = (an, d) => { an ? W().add(d.id) : W().delete(d.id); zeichne(); };
const gewaehlt = () => sichtbar().filter((t) => W().has(t.id)).map((t) => t.id);
akt.stAlle = () => { const L = sichtbar(), w = W(); if (L.every((t) => w.has(t.id))) w.clear(); else for (const t of L) w.add(t.id); zeichne(); };
akt.stWeg = async () => { const ids = gewaehlt(); if (ids.length && (await frage('Stellen löschen?', `${mehrz(ids.length, 'Stelle', 'Stellen')} verschwinden aus der Liste. Sie gelten weiter als bekannt und kommen nicht noch einmal.`, 'Löschen', { rot: true }))) { W().clear(); await stellenWeg(ids); } };
akt.stCrm = () => { const ids = gewaehlt(); if (!ids.length) return toast('Wähl zuerst Stellen aus.'); stellenUebernehmen(ids); W().clear(); zeichne(); };
akt.stCsv = () => laden(`Stellen-${tagKey()}.csv`, csv(['Stelle', 'Besetzung zum', 'Behörde', 'Ansprechpartner', 'Homepage', 'Eingestellt', 'Bewerbungsfrist', 'Ort', 'Telefon', 'E-Mail', 'Interamt'], sichtbar().map((t) => [t.titel, t.zum, t.behoerde, t.person, t.web, tagText(t.seit), fristWort(t), t.ort, telSchoen(t.tel), t.mail, stelleLink(t.id)])), 'text/csv');
