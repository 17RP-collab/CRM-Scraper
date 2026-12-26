import * as M from '../kern/modell.js';
import { erwartet } from '../kern/statistik.js';
import { A, $$, esc, wahl, kopf, leerText, seiten, akt, wechsel, euro, handy, mehrz, zeichne, grundZeile, kundeLink, knopf } from './app.js';
import { statusDialog, stufeSetzen } from './aktionen.js';
seiten.pipeline = { titel: () => 'Pipeline', html() {
  const g = A.filter.pbr || '', G = [...new Set(A.L.map((l) => l.branche).filter(Boolean))].sort(), L = A.L.filter((l) => !g || l.branche === g), E = erwartet(L, +A.s.dealWert || 0), wert = E.filter((x) => x.k !== 'fertig').reduce((s, x) => s + x.wert, 0);
  if (!A.L.length) return `<div class="seite">${kopf('Pipeline')}${leerText('Noch keine Kunden.')}</div>`;
  return `<div class="seite" style="max-width:none">${kopf('Pipeline', handy() ? 'Zur Seite wischen' : 'Karten in eine andere Spalte ziehen', G.length > 1 ? `<div style="min-width:200px">${wahl('pg', 'Branche', [['', 'Alle Branchen'], ...G], g, { still: true, d: { c: 'pbr' } })}</div>` : '')}
  <p><b>${euro(wert)}</b> erwarteter Umsatz <span class="mu">aus offenen Kunden, gewichtet nach Stufe${+A.s.dealWert ? `. Ohne eigenen Deal-Wert zählen ${euro(+A.s.dealWert)}` : '. Trag beim Kunden einen Deal-Wert ein'}.</span></p>
  <div class="pipe" data-rolle="pipe">${M.STUFEN.map(([k, n]) => { const X = L.filter((l) => l.stufe === k).sort(M.nachPrio), e = E.find((x) => x.k === k); return `<section class="spalte" data-stufe="${k}" aria-label="${n}"><div class="row sp"><h2>${n}</h2><span class="mu num">${X.length}</span></div>${e.wert && k !== 'fertig' ? `<div class="mu sm">${euro(e.wert)}</div>` : ''}${X.slice(0, 40).map((l) => `<div class="pk" draggable="true" data-id="${esc(l.id)}"><div class="row sp">${kundeLink(l)}<span class="punkt ${l.ampel[0]}" title="${l.ampel[1]}"></span></div><div class="mu sm">${esc([l.branche, l.ort].filter(Boolean).join(', '))}</div>${M.zu(l) ? '' : grundZeile(l)}<div class="row sp"><span class="mu sm">${l.wert ? euro(l.wert) : ''}</span>${knopf('Verschieben', 'pVerschieben', { art: 'nurhandy k', d: { id: l.id } })}</div></div>`).join('')}${X.length > 40 ? `<p class="mu sm mt">${mehrz(X.length - 40, 'weiterer', 'weitere')}</p>` : ''}</section>`; }).join('')}</div></div>`;
}, danach() {
  let id = ''; for (const p of $$('.pk')) p.ondragstart = (e) => { id = p.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); };
  for (const s of $$('.spalte')) { s.ondragover = (e) => { if (id) { e.preventDefault(); s.classList.add('ziel'); } }; s.ondragleave = (e) => { if (!s.contains(e.relatedTarget)) s.classList.remove('ziel'); }; s.ondrop = (e) => { e.preventDefault(); s.classList.remove('ziel'); const l = A.je[id]; id = ''; if (l && l.stufe !== s.dataset.stufe) stufeSetzen(l, s.dataset.stufe); }; }
} };
wechsel.pbr = (v) => { A.filter.pbr = v; zeichne(); }; akt.pVerschieben = (d) => statusDialog(A.je[d.id]);
