/* Aufgaben: beim Kunden und als Übersicht */
import * as M from '../kern/modell.js';
import { TAG, fmt, tagDiff, tagStart, plusTage, tagKey, lokalIso, naechsterWerktag } from '../kern/zeit.js';
import { A, $, esc, I, knopf, chip, feld, kopf, leerText, seiten, akt, wechsel, setze, tu, ablegen, zeichne, dialog, schliessen, kundeLink } from './app.js';

const hatUhr = (a) => a.am && new Date(a.am).getHours() * 60 + new Date(a.am).getMinutes() !== 540;
const wannA = (a) => { const n = tagDiff(a.am), u = hatUhr(a) ? ` ${fmt.t(a.am)}` : ''; return (n === 0 ? 'heute' : n === 1 ? 'morgen' : fmt.d(a.am)) + u; };
export const aufgabenZeile = (a, name) => { const l = A.je[a.k]; return `<div class="row" style="padding:7px 10px 7px 18px;border-top:1px solid var(--ln)"><label class="row f1" style="min-width:0;padding:3px 0"><input type="checkbox" data-c="aufgabeFertig" data-id="${esc(a.id)}"${a.fertig ? ' checked' : ''}><span class="f1" style="min-width:0;overflow-wrap:anywhere"><span translate="no"${a.fertig ? ' class="mu" style="text-decoration:line-through"' : ' style="font-weight:600"'}>${esc(a.t)}</span>${a.n ? `<br><span class="mu sm pre" translate="no">${esc(a.n)}</span>` : ''}${name && l ? `<br><span class="sm">${kundeLink(l)}</span>` : ''}</span></label>${a.am ? `<span class="sm ${!a.fertig && tagDiff(a.am) < 0 ? 'warn' : 'mu'}" style="white-space:nowrap">${wannA(a)}</span>` : ''}${knopf('', 'aufgabe', { icon: 'pencil', art: 'k', titel: `${a.t} bearbeiten`, d: { nr: a.id } })}</div>`; };
/* In der Akte: offene Aufgaben, neue mit Enter, erledigte zum Aufklappen */
export function aufgabenAkte(l) {
  const F = Object.values(A.S.aufgaben).filter((a) => !a.x && a.fertig && a.k === l.id).sort((a, b) => b.fertig - a.fertig);
  return `<section class="card"><div class="kopf row sp"><h2>Aufgaben</h2>${knopf('Mit Termin', 'aufgabe', { icon: 'plus', art: 'k', d: { id: l.id } })}</div>${l.aufgaben.map((a) => aufgabenZeile(a)).join('')}<form class="row g8" data-f="aufgabeNeu" data-id="${esc(l.id)}" style="padding:10px 18px;border-top:1px solid var(--ln)"><label class="f1"><span class="sr">Neue Aufgabe</span><input id="a-neu" data-halt data-i="entwurf" data-id="a:${esc(l.id)}" value="${esc(A.entwurf['a:' + l.id] || '')}" maxlength="300" placeholder="Neue Aufgabe" autocomplete="off"></label><button class="btn k">${I('check', 18)}Hinzufügen</button></form>${F.length ? `<details class="inh0"><summary class="mu" style="padding:10px 18px;border-top:1px solid var(--ln);cursor:pointer">Erledigt (${F.length})</summary>${F.slice(0, 50).map((a) => aufgabenZeile(a)).join('')}</details>` : ''}</section>`;
}
const neuA = (k, t, am = 0, n = '') => setze('aufgaben', { id: M.neueId(), k, t, am, ...(n ? { n } : {}), ts: Date.now() });
akt.aufgabe = (d) => {
  const a = d.nr && A.S.aufgaben[d.nr], k = a ? a.k : d.id || '', T = [['Heute', tagStart()], ['Morgen', plusTage(tagStart(), 1)], ['Nächster Werktag', naechsterWerktag()], ['In einer Woche', plusTage(tagStart(), 7)], ['In einem Monat', plusTage(tagStart(), 30)]].filter((x, i, L) => L.findIndex((y) => +y[1] === +x[1]) === i);
  dialog({ titel: a ? 'Aufgabe bearbeiten' : A.je[k] ? `Aufgabe für ${A.je[k].name}` : 'Neue Aufgabe', html: `${feld('a-t', 'Aufgabe', a ? a.t : '')}<div class="chips">${T.map(([t, x]) => knopf(t, 'aTag', { art: 'k', d: { t: tagKey(x) } })).join('')}</div><div class="felder">${feld('a-am', 'Bis wann (freiwillig)', a && a.am ? tagKey(a.am) : '', { typ: 'date' })}${feld('a-uhr', 'Uhrzeit (freiwillig)', a && hatUhr(a) ? lokalIso(a.am).slice(11) : '', { typ: 'time' })}</div>${feld('a-n', 'Notiz (freiwillig)', a ? a.n || '' : '', { zeilen: 2 })}`, fuss: (a ? knopf('Löschen', 'aufgabeWeg', { icon: 'trash-2', art: 'r', d: { nr: a.id } }) : '') + knopf('Speichern', 'aufgabeSpeichern', { art: 'f', d: { id: k, nr: a ? a.id : '' } }) });
};
akt.aTag = (d) => { $('#a-am').value = d.t; };
akt.aufgabeSpeichern = (d) => {
  const t = $('#a-t').value.trim().slice(0, 300), n = $('#a-n').value.trim().slice(0, 1000), tag = $('#a-am').value, uhr = $('#a-uhr').value, am = tag || uhr ? +new Date(`${tag || tagKey()}T${uhr || '09:00'}`) : 0; if (!t) throw new Error('Schreib auf, was zu tun ist.'); if (Number.isNaN(am)) throw new Error('Dieses Datum stimmt nicht.');
  schliessen(); tu(() => { const a = d.nr && A.S.aufgaben[d.nr]; if (a) setze('aufgaben', { ...a, t, am, n }); else neuA(d.id || '', t, am, n); }, 'Aufgabe gespeichert', am > Date.now() ? { knopf: ['In den Kalender', () => akt.kalDatei({ art: 'aufgabe', id: d.nr || Object.values(A.S.aufgaben).filter((x) => !x.x && x.t === t && x.am === am).sort((x, y) => y.ts - x.ts)[0].id })] } : {});
};
akt.aufgabeWeg = (d) => { schliessen(); tu(() => ablegen('aufgaben', d.nr), 'Aufgabe gelöscht'); };
wechsel.aufgabeFertig = (v, d) => tu(() => setze('aufgaben', { ...A.S.aufgaben[d.id], fertig: v ? Date.now() : 0 }), v ? 'Aufgabe erledigt' : 'Aufgabe wieder offen');
export const aufgabeNeu = (id) => { const t = (A.entwurf['a:' + id] || '').trim().slice(0, 300); if (!t) return; delete A.entwurf['a:' + id]; const e = $('#a-neu'); if (e) e.value = ''; tu(() => neuA(id, t), 'Aufgabe gespeichert'); };
const GR = [['Überfällig', (a) => a.am && tagDiff(a.am) < 0], ['Heute', (a) => a.am && tagDiff(a.am) === 0], ['In den nächsten 7 Tagen', (a) => a.am && tagDiff(a.am) > 0 && tagDiff(a.am) <= 7], ['Später', (a) => a.am && tagDiff(a.am) > 7], ['Ohne Datum', (a) => !a.am]];
seiten.aufgaben = { titel: () => 'Aufgaben', html() {
  const f = A.filter.auf || 'offen', O = M.offeneAufgaben(A.S), F = Object.values(A.S.aufgaben).filter((a) => !a.x && a.fertig && a.fertig > Date.now() - 60 * TAG).sort((a, b) => b.fertig - a.fertig);
  return `<div class="seite">${kopf('Aufgaben', '', knopf('Neue Aufgabe', 'aufgabe', { icon: 'plus', art: 'f' }))}<div class="chips">${chip('Offen', 'aufF', f === 'offen', { f: 'offen' }, O.length)}${chip('Erledigt', 'aufF', f === 'fertig', { f: 'fertig' }, F.length)}</div>
  ${f === 'fertig' ? `<section class="card">${F.slice(0, 200).map((a) => aufgabenZeile(a, true)).join('') || leerText('In den letzten 60 Tagen wurde nichts erledigt.')}</section>` : GR.map(([t, w]) => { const L = O.filter(w); return L.length ? `<section class="card"><div class="kopf"><h2>${t}</h2></div>${L.slice(0, 200).map((a) => aufgabenZeile(a, true)).join('')}</section>` : ''; }).join('') || `<section class="card">${leerText('Keine offenen Aufgaben.')}</section>`}</div>`;
} };
akt.aufF = (d) => { A.filter.auf = d.f; zeichne(); };
