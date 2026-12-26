/* Eigene Felder für Kunden anlegen, umbenennen, sortieren und entfernen */
import { EIGEN_ARTEN, EIGEN_MAX, eigeneLesen, platzName } from '../kern/formular.js';
import { neueId } from '../kern/modell.js';
import { ziehbar } from './ziehen.js';
import { A, $, esc, I, knopf, feld, wahl, akt, wechsel, tu, setzeEinst, dialog, schliessen, frage, toast, mehrz } from './app.js';

let X = null, W = [];
const zahl = (id) => A.L.filter((l) => l.m['d_x_' + id] && l.m['d_x_' + id].w).length;
const lesen = () => X.forEach((x, i) => { const n = $('#fn' + i), a = $('#fa' + i), l = $('#fl' + i); if (n) x.n = n.value; if (a) x.art = a.value; if (l) x.liste = l.value.split(',').map((y) => y.trim()).filter(Boolean); });
const zeile = (x, i) => { const n = zahl(x.id); return `<div class="stufe" data-i="${i}" style="grid-template-columns:32px minmax(120px,1fr) 150px auto"><span class="griff" title="Ziehen" aria-hidden="true">${I('grip-vertical', 18)}</span><div class="s-n">${feld('fn' + i, 'Name', x.n, { ph: 'Zum Beispiel: Vertragsende' })}</div><div class="s-c">${n && !x.neu ? `<div class="feld"><span>Art</span><span class="mu" style="font-weight:400;padding:9px 0">${esc((EIGEN_ARTEN.find((a) => a[0] === x.art) || [])[1])}</span></div>` : wahl('fa' + i, 'Art', EIGEN_ARTEN, x.art, { d: { c: 'feldArt' } })}</div><div class="row s-k" style="gap:2px">${knopf('', 'feldHoch', { icon: 'chevron-up', art: 'k', titel: `${x.n || 'Feld'} nach oben`, d: { i }, aus: !i })}${knopf('', 'feldRunter', { icon: 'chevron-down', art: 'k', titel: `${x.n || 'Feld'} nach unten`, d: { i }, aus: i === X.length - 1 })}${knopf('', 'feldWeg', { icon: 'trash-2', art: 'k', titel: `${x.n || 'Feld'} entfernen`, d: { i } })}</div>${x.art === 'wahl' ? `<div style="grid-column:2/-1">${feld('fl' + i, 'Auswahl, mit Komma getrennt', (x.liste || []).join(', '), { ph: 'Zum Beispiel: klein, mittel, groß' })}</div>` : ''}${x.p ? `<div class="mu sm" style="grid-column:2/-1">In Vorlagen: <span translate="no">{${esc(x.p)}}</span>${n ? `, ausgefüllt bei ${mehrz(n, 'Kunde', 'Kunden')}` : ''}</div>` : ''}</div>`; };
const html = () => `<p class="mu">Die Felder stehen bei jedem Kunden, im Filter, in Excel und CSV. In Vorlagen setzt du sie als Platzhalter ein.</p><div class="col g8" id="felderl">${X.map(zeile).join('') || '<p class="mu">Noch keine eigenen Felder.</p>'}</div><div>${knopf('Neues Feld', 'feldNeu', { icon: 'plus', aus: X.length >= EIGEN_MAX })}</div>${W.length ? `<div><h3>Entfernt</h3><p class="mu sm">Was dort bei Kunden stand, ist noch da und kommt mit dem Feld zurück.</p>${W.map((x) => `<div class="row sp" style="padding:6px 0"><span translate="no">${esc(x.n)}</span>${knopf('Zurückholen', 'feldZurueck', { art: 'k', d: { id: x.id } })}</div>`).join('')}</div>` : ''}`;
function malen(fokus) {
  const d = $('#dlg .di'); if (!d || !$('#felderl')) return; d.innerHTML = html(); binden(); const f = fokus != null && $('#fn' + fokus); if (f) { f.focus(); f.scrollIntoView({ block: 'nearest' }); }
}
const binden = () => ziehbar($('#felderl'), { griff: '.griff', stueck: '.stufe', ziel: '.stufe', sofort: true, zeige: (z, v, an) => { z.classList.remove('drueber', 'drunter'); if (an) z.classList.add(v ? 'drueber' : 'drunter'); }, fertig: (s, z, vor) => { lesen(); const a = +s.dataset.i, x = X[a], y = X[+z.dataset.i]; if (x === y) return; X.splice(a, 1); X.splice(X.indexOf(y) + (vor ? 0 : 1), 0, x); malen(); } });
akt.felder = () => { const L = eigeneLesen(A.s.eigeneFelder); X = L.filter((x) => !x.weg); W = L.filter((x) => x.weg); dialog({ titel: 'Eigene Felder', breit: true, html: html(), fuss: knopf('Abbrechen', 'zu') + knopf('Speichern', 'felderSpeichern', { art: 'f' }) }); binden(); if (!X.length) akt.feldNeu(); };
akt.feldNeu = () => { if (X.length >= EIGEN_MAX) return toast(`Mehr als ${EIGEN_MAX} Felder gehen nicht.`); lesen(); X.push({ id: neueId(), n: '', art: 'text', neu: true }); malen(X.length - 1); };
wechsel.feldArt = () => { lesen(); malen(); };
const schiebe = (i, um) => { lesen(); const [x] = X.splice(i, 1); X.splice(i + um, 0, x); malen(); }; akt.feldHoch = (d) => schiebe(+d.i, -1); akt.feldRunter = (d) => schiebe(+d.i, 1);
akt.feldWeg = (d) => { lesen(); const [x] = X.splice(+d.i, 1); if (!x.neu) W.unshift({ ...x, weg: 1 }); malen(); };
akt.feldZurueck = (d) => { if (X.length >= EIGEN_MAX) return toast(`Mehr als ${EIGEN_MAX} Felder gehen nicht.`); lesen(); const i = W.findIndex((x) => x.id === d.id); if (i < 0) return; const [{ weg, ...x }] = W.splice(i, 1); X.push(x); malen(X.length - 1); };
akt.felderSpeichern = () => {
  lesen(); const N = new Set(), L = []; for (const [i, x] of X.entries()) {
    const n = x.n.replace(/\s+/g, ' ').trim().slice(0, 40), h = (t) => { const e = $('#fn' + i); if (e) e.focus(); throw new Error(t); }; if (!n) h('Gib jedem Feld einen Namen.'); if (N.has(n.toLowerCase())) h(`„${n}“ gibt es zweimal.`); N.add(n.toLowerCase());
    if (x.art === 'wahl' && !(x.liste || []).length) h(`Trag bei „${n}“ ein, was zur Auswahl steht.`); L.push({ id: x.id, n, art: x.art, p: x.p || platzName(n, [...X, ...W, ...L].filter((y) => y.p)), ...(x.art === 'wahl' ? { liste: x.liste } : {}) });
  }
  const neu = [...L, ...W.map(({ neu: _, ...x }) => x)].slice(0, 100); schliessen(); tu(() => setzeEinst('eigeneFelder', eigeneLesen(neu)), 'Felder gespeichert');
};
