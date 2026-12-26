/* Nach dem Auftrag: um eine Bewertung oder Empfehlung bitten. Dazu Geburtstage und andere Anlässe. */
import * as An from '../kern/anlass.js';
import { TAG, fmt, tagStart, plusTage } from '../kern/zeit.js';
import { neueId, fern } from '../kern/modell.js';
import { A, $, esc, knopf, feld, wahl, an, akt, wechsel, setzeMeta, tu, dialog, schliessen, kundeLink, leerText, mehrz } from './app.js';
import { setzeFeld } from './s-formular.js';

const gefragt = (l, art) => (l.nachrichten.find((e) => String(e.vorlage || '').replace(/^wa_/, '') === art) || {}).ts || 0;
const schreib = (l, art, t = 'Fragen', o = {}) => (l.sperre ? '' : (l.wa ? knopf(o.beide ? 'WhatsApp' : t, 'nachrichtMit', { icon: 'message-circle', art: 'k', d: { id: l.id, art: 'wa', v: 'wa_' + art } }) : '') + (l.mail && (o.beide || !l.wa) ? knopf(o.beide ? 'Mail' : t, 'nachrichtMit', { icon: 'mail', art: 'k', d: { id: l.id, art: 'mail', v: art } }) : ''));
/* Gewonnen vor drei bis neunzig Tagen und noch nicht gefragt */
export const zuFragen = (L, now = Date.now()) => L.filter((l) => l.stufe === 'fertig' && !fern(l) && !l.sperre && (l.wa || l.mail) && l.stufeSeit && now - l.stufeSeit >= 3 * TAG && now - l.stufeSeit < 90 * TAG && !gefragt(l, 'bewertung') && !(l.m.bewSpaeter > now)).sort((a, b) => a.stufeSeit - b.stufeSeit);
const kasten = (titel, inh, rechts = '') => `<section class="card"><div class="kopf row sp"><h2>${titel}</h2>${rechts}</div>${inh}</section>`;
const zeile = (links, rechts) => `<div class="row sp wrap" style="padding:11px 18px;border-top:1px solid var(--ln)"><div style="min-width:0">${links}</div><div class="row g6">${rechts}</div></div>`;
const wannText = (x) => (x.in === 0 ? 'heute' : x.in === 1 ? 'morgen' : fmt.wk(x.am)), mitJahr = (x) => (x.jahre > 0 ? (x.art === 'geburtstag' ? `wird ${x.jahre}` : mehrz(x.jahre, 'Jahr', 'Jahre')) : '');
/* Auf „Heute“ */
export function nachHeute() {
  const B = an('nachkauf') ? zuFragen(A.L) : [], G = an('anlaesse') ? An.bald(A.L, 7) : [];
  return `${G.length ? kasten('Geburtstage und Anlässe', G.slice(0, 6).map((x) => zeile(`${kundeLink(x.l)}<div class="mu sm"><span translate="no">${esc(x.n)}</span> ${wannText(x)}${mitJahr(x) ? `, ${mitJahr(x)}` : ''}</div>`, (x.in <= 1 ? schreib(x.l, x.art, 'Gratulieren') : '') + knopf('', 'anlassOk', { icon: 'check', art: 'k', titel: 'Erledigt', d: { id: x.l.id, x: x.id } }))).join('')) : ''}${B.length ? kasten('Um eine Bewertung bitten', B.slice(0, 4).map((l) => zeile(`${kundeLink(l)}<div class="mu sm">Gewonnen am ${fmt.d(l.stufeSeit)}</div>`, schreib(l, 'bewertung') + knopf('Später', 'bewSpaeter', { art: 'k', d: { id: l.id } }))).join('') + (B.length > 4 ? `<p class="mu sm" style="padding:8px 18px">${mehrz(B.length - 4, 'weiterer Kunde', 'weitere Kunden')}</p>` : '')) : ''}`;
}
/* In der Akte */
export function nachAkte(l) {
  const d = { id: l.id }, X = An.anlaesse(l), z = (art, t) => { const g = gefragt(l, art); return zeile(`<b>${t}</b><div class="mu sm">${g ? `Gefragt am ${fmt.dj(g)}` : 'Noch nicht gefragt'}</div>`, schreib(l, art, 'Fragen', { beide: true })); };
  return `${l.stufe === 'fertig' && an('nachkauf') ? kasten('Nach dem Auftrag', `${z('bewertung', 'Bewertung bei Google')}${z('empfehlung', 'Empfehlung')}${zeile('<b>Jemand wurde empfohlen?</b><div class="mu sm">Leg die Firma an, die Herkunft steht dann schon drin.</div>', knopf('Eintragen', 'kundeNeu', { icon: 'plus', art: 'k', d: { von: l.id } }))}${A.s.bewertungslink ? '' : `<p class="mu sm" style="padding:8px 18px">Dein Bewertungslink fehlt noch. <button class="link" data-a="geh" data-s="einstellungen" data-t="e-du">Eintragen</button></p>`}`) : ''}
  ${an('anlaesse') ? kasten('Geburtstage und Anlässe', X.map((x) => zeile(`<b translate="no">${esc(x.n)}</b><div class="mu sm">${esc(An.tagZeigen(x.d))}${mitJahr(x) ? `, ${mitJahr(x)}` : ''}${x.in <= 30 ? `, ${x.in === 0 ? 'heute' : x.in === 1 ? 'morgen' : `in ${x.in} Tagen`}` : ''}</div>`, (x.in <= 7 ? schreib(l, x.art, 'Gratulieren') : '') + knopf('', 'anlass', { icon: 'pencil', art: 'k', titel: `${x.n} ändern`, d: { ...d, x: x.id } }))).join('') || leerText('Noch nichts eingetragen.'), knopf('', 'anlass', { icon: 'plus', art: 'k', titel: 'Neuer Anlass', d })) : ''}`;
}
akt.bewSpaeter = (d) => tu(() => setzeMeta(d.id, 'bewSpaeter', +plusTage(tagStart(), 14)), 'Kommt in zwei Wochen wieder');
akt.anlassOk = (d) => tu(() => setzeMeta(d.id, 'anlassOk', { ...(A.je[d.id].m.anlassOk || {}), [d.x]: Date.now() }), 'Für dieses Jahr erledigt');
const ART = [['gebu', 'Geburtstag'], ['jubi', 'Firmenjubiläum'], ['frei', 'Eigener Anlass']];
akt.anlass = (d) => {
  const l = A.je[d.id], x = d.x && An.anlaesse(l).find((y) => y.id === d.x), art = x ? (x.art === 'anlass' ? 'frei' : x.id) : l.f.gebu ? (l.f.jubi ? 'frei' : 'jubi') : 'gebu';
  dialog({ titel: x ? 'Anlass ändern' : 'Neuer Anlass', html: `<p class="mu" translate="no">${esc(l.name)}</p>${x ? '' : wahl('an-art', 'Was ist es?', ART, art, { d: { c: 'anlassArt' } })}<div id="an-nz"${art === 'frei' ? '' : ' hidden'}>${feld('an-n', 'Bezeichnung', x ? x.n : '', { ph: 'Zum Beispiel: Vertrag verlängern' })}</div>${feld('an-d', 'Datum, jedes Jahr', x ? An.tagZeigen(x.d) : '', { ph: '24.12. oder 24.12.1980' })}`, fuss: (x ? knopf('Löschen', 'anlassWeg', { icon: 'trash-2', art: 'r', d }) : '') + knopf('Speichern', 'anlassSpeichern', { art: 'f', d: { ...d, art } }) });
};
wechsel.anlassArt = (v) => { $('#an-nz').hidden = v !== 'frei'; };
const liste = (l) => (Array.isArray(l.m.anlaesse) ? l.m.anlaesse : []);
akt.anlassSpeichern = (d) => {
  const l = A.je[d.id], art = $('#an-art') ? $('#an-art').value : d.art, t = An.tagEingabe($('#an-d').value), n = $('#an-n').value.trim().slice(0, 60); if (!t) throw new Error('Schreib das Datum so: 24.12. oder 24.12.1980'); if (art === 'frei' && !n) throw new Error('Gib dem Anlass einen Namen.');
  schliessen(); tu(() => { if (art !== 'frei') setzeFeld(l, art, t); else setzeMeta(l.id, 'anlaesse', d.x ? liste(l).map((x) => (x.id === d.x ? { ...x, n, d: t } : x)) : [...liste(l), { id: neueId(), n, d: t }]); if (d.x && (l.m.anlassOk || {})[d.x]) setzeMeta(l.id, 'anlassOk', { ...l.m.anlassOk, [d.x]: 0 }); }, 'Anlass gespeichert');
};
akt.anlassWeg = (d) => { const l = A.je[d.id]; schliessen(); tu(() => { if (d.x === 'gebu' || d.x === 'jubi') setzeFeld(l, d.x, ''); else setzeMeta(l.id, 'anlaesse', liste(l).filter((x) => x.id !== d.x)); }, 'Anlass gelöscht'); };
