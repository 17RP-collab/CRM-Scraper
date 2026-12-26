/* Antworten einordnen: was hat der Kunde gesagt, und was folgt daraus? Die App schlägt vor, gespeichert wird erst nach dem Klick. */
import * as M from '../kern/modell.js';
import * as T from '../kern/texte.js';
import { ANTWORT, einordnen, ohneZitat } from '../kern/antwort.js';
import { TAG, tagStart, plusTage, abWerktag, lokalIso, wann } from '../kern/zeit.js';
import { ue } from '../sprache.js';
import { A, $, esc, knopf, chip, feld, wahl, schalter, akt, wechsel, tippen, dialog, schliessen, setze, setzeMeta, tu, toast, kundeLink, leerText, handy } from './app.js';
import { neuerEintrag, nachricht, terminDialog } from './aktionen.js';

/* Noch nicht eingeordnet, höchstens zwei Wochen alt */
export const offenAntwort = (l) => l.geantwortet > Date.now() - 14 * TAG && !((l.m.einord || 0) >= l.geantwortet) && !M.zu(l);
export const antwortZeile = (l) => (offenAntwort(l) ? `<div class="banner i mt"><span>Hat geantwortet. Was kam zurück?</span>${knopf('Einordnen', 'antwort', { icon: 'reply', art: 'k', d: { id: l.id } })}</div>` : '');
export const antwortHeute = () => { const L = A.L.filter(offenAntwort).sort((a, b) => b.geantwortet - a.geantwortet); return L.length ? `<section class="card" id="antworten"><div class="kopf row sp"><h2>Neue Antworten</h2><span class="tag">${L.length}</span></div>${L.slice(0, 6).map((l) => `<div class="row sp" style="padding:11px 18px;border-top:1px solid var(--ln)"><div style="min-width:0">${kundeLink(l)}<div class="mu sm">${esc(wann(l.geantwortet))}</div></div>${knopf('Einordnen', 'antwort', { icon: 'reply', art: 'k', d: { id: l.id } })}</div>`).join('')}</section>` : ''; };

/* Bei Interesse die nächste Stufe nach dem Kontakt, nie zurück und nie auf gewonnen */
const stufeJa = (l) => { const K = M.STUFEN.map((x) => x[0]), i = K.indexOf(l.stufe), n = K.slice(i + 1).find((k) => !['neu', 'kontakt', 'termin', 'fertig', 'kein'].includes(k)); return !M.mindestens(l.stufe, 'termin') && n ? n : l.stufe; };
const spaeterAm = (x) => x.am || +abWerktag(plusTage(tagStart(), x.tage || 30)) + 36e6;
akt.antwort = (d) => {
  const l = A.je[d.id]; A.aw = { id: l.id, art: '', text: '' };
  dialog({ titel: `Antwort von ${l.name}`, html: `${feld('aw-t', 'Antwort hier einfügen (freiwillig)', '', { zeilen: 4, d: { i: 'awText' }, hilfe: 'Die App liest auf diesem Gerät mit und schlägt vor, was gemeint ist.' })}<div id="aw"></div>`, fuss: `<span id="aw-f" class="row wrap g8 end"></span>` }); zeigen(); if (!handy()) $('#aw-t').focus();
};
function zeigen() {
  const w = A.aw, l = A.je[w.id], v = w.vor;
  $('#aw').innerHTML = `<div class="col g14"><div><h3>${v && v.art === w.art ? 'Klingt nach' : 'Was ist gemeint?'}</h3><div class="chips" style="margin-top:6px">${Object.entries(ANTWORT).map(([k, t]) => chip(t, 'awArt', w.art === k, { k })).join('')}</div></div>${w.art === 'ja' ? `${wahl('aw-s', 'Vorschlag für die Stufe', M.STUFEN.filter(([k]) => k !== 'neu'), stufeJa(l) === 'neu' ? 'kontakt' : stufeJa(l))}${schalter('Als heißen Lead markieren', '', true, 'awHot', {})}`
    : w.art === 'spaeter' ? feld('aw-am', 'Wieder melden am', lokalIso(spaeterAm(v && v.art === 'spaeter' ? v : {})), { typ: 'datetime-local' }) + `<p class="mu sm">${v && v.am ? 'Der Zeitpunkt steht so in der Antwort.' : 'In der Antwort steht kein Zeitpunkt, das ist ein Vorschlag.'}</p>`
      : w.art === 'nein' ? `${wahl('aw-g', 'Was war der Grund?', [['', 'Ohne Grund'], ...T.GRUENDE], '')}${schalter('Nicht mehr kontaktieren', 'Der Kunde kommt auf die Sperrliste.', !!(v && v.sperre), 'awSperre', {})}<p class="mu sm">Die Stufe wird auf „<span translate="no">${esc(M.stufeName('kein'))}</span>“ gesetzt.</p>`
        : w.art === 'frage' ? `<p class="mu">Du bekommst für heute eine Aufgabe, damit die Frage nicht liegen bleibt.</p>` : ''}</div>`;
  $('#aw-f').innerHTML = !w.art ? '' : w.art === 'ja' ? knopf('Speichern', 'awLos') + knopf('Speichern und Termin planen', 'awLos', { icon: 'calendar', art: 'f', d: { n: 'termin' } }) : w.art === 'frage' ? knopf('Speichern', 'awLos') + (l.mail || l.wa ? knopf('Speichern und antworten', 'awLos', { icon: 'mail', art: 'f', d: { n: 'antwort' } }) : '') : knopf('Speichern', 'awLos', { icon: 'check', art: 'f' });
}
tippen.awText = (v) => { const w = A.aw, x = einordnen(v), alt = w.vor; w.vor = x; if ((x && x.art) !== (alt && alt.art) || (x && x.am) !== (alt && alt.am) || !!(x && x.sperre) !== !!(alt && alt.sperre)) { if (x && !w.selbst) w.art = x.art; zeigen(); } };
akt.awArt = (d) => { A.aw.art = d.k; A.aw.selbst = true; zeigen(); }; wechsel.awHot = () => {}; wechsel.awSperre = () => {};
akt.awLos = (d) => {
  const w = A.aw, l = A.je[w.id], art = w.art, text = ohneZitat($('#aw-t').value).slice(0, 1500), s = $('#aw-s') && $('#aw-s').value, hot = $('[data-c=awHot]') && $('[data-c=awHot]').checked, sperre = $('[data-c=awSperre]') && $('[data-c=awSperre]').checked, g = $('#aw-g') ? $('#aw-g').value : '', now = Date.now(); let am = 0;
  if (art === 'spaeter') { am = +new Date($('#aw-am').value); if (!(am > now)) throw new Error('Dieser Zeitpunkt ist schon vorbei.'); }
  schliessen();
  tu(() => {
    /* Die automatisch erkannte Antwort ergänzen statt eine zweite anzulegen */
    const e = l.eintraege.find((x) => x.typ === 'antwort' && x.ts === l.geantwortet && !x.art), t = [e && e.t && !/^Hat geantwortet\.$/.test(e.t) ? e.t : '', text].filter(Boolean).join('\n'); if (!(l.geantwortet > now - 14 * TAG) || !e) setzeMeta(l.id, 'antwort', now);
    if (e) setze('eintraege', { ...e, art, t, ...(g ? { grund: g } : {}) }); else neuerEintrag(l.id, { typ: 'antwort', art, t, ts: now, ...(g ? { grund: g } : {}) }); setzeMeta(l.id, 'einord', now);
    if (art === 'ja') { if (hot) setzeMeta(l.id, 'hot', true); if (s && s !== l.stufe) neuerEintrag(l.id, { typ: 'status', stufe: s, ts: now + 1 }); }
    if (art === 'spaeter') neuerEintrag(l.id, { typ: 'wv', am, t: 'Wollte, dass du dich dann meldest.', ts: now + 1 });
    if (art === 'nein') { if (l.stufe !== 'kein') neuerEintrag(l.id, { typ: 'status', stufe: 'kein', ts: now + 1 }); if (sperre) setzeMeta(l.id, 'sperre', now); }
    if (art === 'frage') setze('aufgaben', { id: M.neueId(), k: l.id, t: ue(`Frage von ${l.name} beantworten`), am: Math.max(now + 36e5, +tagStart() + 36e5 * 17), ts: now });
  }, art === 'spaeter' ? `Nächster Schritt: ${wann(am)}` : `${l.name}: ${ANTWORT[art]}`);
  const x = A.je[l.id]; if (d.n === 'termin') terminDialog(x); if (d.n === 'antwort') nachricht(x, x.mail ? 'mail' : 'wa');
};
