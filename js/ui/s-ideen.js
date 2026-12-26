/* Für Video- und UGC-Angebote: Score, Auswertung der laufenden Anzeigen, Video-Ideen, Wettbewerber, Pakete und Portfolio */
import * as U from '../kern/ugc.js';
import { neueId } from '../kern/modell.js';
import { vergleichVon } from './s-vergleich.js';
import { A, $, esc, an, knopf, feld, akt, setzeEinst, tu, zeichne, kopieren, dialog, schliessen, kundeLink, adsTag } from './app.js';
import { sprache } from '../kern/zeit.js';
const runde = {};
const ideenVon = (l) => U.ideen(l, runde[l.id] || 0, A.s.sprache === 'en');
/* Was fällt an den Anzeigen auf? Steht über der Liste der Anzeigen. */
export const befundHtml = (l) => { const B = U.befund(l.ads); return B.length ? `<ul class="befund">${B.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''; };
export const ideenHtml = (l) => {
  const u = U.ugcScore(l), W = an('vergleich') && vergleichVon(l) ? [] : U.wettbewerber(l, A.L), I = ideenVon(l);
  return `<section class="card pad o2"><div class="row sp"><h2>Video-Ideen</h2><span class="tag ${u.punkte >= 60 ? 'g' : u.punkte >= 35 ? '' : 'n'} num" title="Wie gut passt diese Firma zu einem Video-Angebot?">UGC-Score ${u.punkte}</span></div>
  ${u.gruende.length ? `<ul class="befund mu sm">${u.gruende.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
  <ol class="ideen">${I.map((x, i) => `<li><b translate="no">${esc(x.titel)}</b><div translate="no">${esc(x.text)}</div><div class="row g14">${l.mail && !l.sperre ? `<button class="link sm" data-a="ideeMail" data-id="${esc(l.id)}" data-i="${i}">In eine Mail</button>` : ''}<button class="link sm" data-a="ideeNotiz" data-id="${esc(l.id)}" data-i="${i}">Als Notiz</button></div></li>`).join('')}</ol>
  <div class="row wrap">${knopf('Neue Ideen', 'ideenNeu', { icon: 'refresh-cw', art: 'k', d: { id: l.id } })}${knopf('Alle drei kopieren', 'ideenKopie', { icon: 'copy', art: 'k', d: { id: l.id } })}</div></section>
  ${W.length ? `<section class="card pad o2"><h2>Wettbewerber mit Ads</h2><p class="mu sm">Gleiche Branche in deinem CRM, schalten gerade Anzeigen. Ein gutes Argument im Gespräch.</p>${W.map((y) => `<div class="kv"><span>${kundeLink(y)}${y.ort ? ` <span class="mu sm">${esc(y.ort)}</span>` : ''}</span>${adsTag(y.ads)}</div>`).join('')}</section>` : ''}`;
};
akt.ideenNeu = (d) => { runde[d.id] = (runde[d.id] || 0) + 1; zeichne(); };
const alsText = (x) => `${x.titel}\n${x.text}`;
akt.ideenKopie = (d) => kopieren(ideenVon(A.je[d.id]).map((x, i) => `${i + 1}. ${alsText(x)}`).join('\n\n'), 'Ideen kopiert');
akt.ideeNotiz = (d) => { const x = ideenVon(A.je[d.id])[+d.i]; A.entwurf[d.id] = [(A.entwurf[d.id] || '').trim(), `Video-Idee: ${x.titel}. ${x.text}`].filter(Boolean).join('\n'); const e = $('#notiz'); if (e) { e.value = A.entwurf[d.id]; e.focus(); } };
akt.ideeMail = (d) => { const l = A.je[d.id], x = ideenVon(l)[+d.i]; akt.mail({ id: d.id, v: l.ads && l.ads.status === 'ja' ? 'erst_pitch' : 'erst_idee', idee: `${x.titel}: ${x.text}` }); };

/* ---------- Pakete und Portfolio ---------- */
export const paketeHtml = () => { const P = A.s.pakete; return `${feld('x-portfolio', 'Link zu deinem Portfolio', A.s.portfolio, { typ: 'url', ph: 'https://', hilfe: 'Steht danach unter jeder Mail, direkt unter deiner Unterschrift.' })}<div class="row end">${knopf('Speichern', 'portfolioSpeichern', { art: 'f' })}</div>
  <h3>Pakete</h3><p class="mu">Beim Schreiben einer Mail fügst du sie mit einem Klick ein. Auch für Angebote und Rechnungen.</p>${P.map((p) => `<div class="kv" style="align-items:center"><span><b>${esc(p.name)}</b>${p.text ? `<br><span class="mu sm">${esc(p.text)}</span>` : ''}</span><span class="row g8"><b class="num">${geldText(p.preis)}</b>${knopf('', 'paket', { icon: 'pencil', art: 'k', titel: `${p.name} bearbeiten`, d: { id: p.id } })}</span></div>`).join('')}<div class="row">${knopf('Paket dazu', 'paket', { icon: 'plus', art: 'k' })}</div>`; };
export const geldText = (n) => `${(+n || 0).toLocaleString(sprache.ort, { minimumFractionDigits: +n % 1 ? 2 : 0, maximumFractionDigits: 2 })} €`;
export const geldZahl = (t) => { const s = String(t ?? '').replace(/[€\s]/g, ''); if (!s) return 0; const n = +(/,\d*\./.test(s) || (sprache.en && /^\d{1,3}(,\d{3})+$/.test(s)) ? s.replace(/,/g, '') : /,/.test(s) ? s.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s); if (!Number.isFinite(n) || Math.abs(n) > 1e7) throw new Error('Dieser Betrag ist keine Zahl.'); return Math.round(n * 100) / 100; };
akt.portfolioSpeichern = () => { const v = $('#x-portfolio').value.trim(); if (v && !/^https:\/\/[^\s"'<>]+\.[^\s"'<>]+$/.test(v)) throw new Error('Der Link muss mit https:// anfangen.'); tu(() => setzeEinst('portfolio', v.slice(0, 300)), v ? 'Portfolio steht jetzt in deinen Mails' : 'Portfolio entfernt'); };
akt.paket = (d) => { const p = A.s.pakete.find((x) => x.id === d.id) || {}; dialog({ titel: p.id ? 'Paket ändern' : 'Neues Paket', html: `${feld('pk-n', 'Name', p.name || '', { ph: 'Zum Beispiel: 3 Videos' })}${feld('pk-p', 'Preis ohne Umsatzsteuer (€)', p.preis ? String(p.preis).replace('.', ',') : '', { modus: 'decimal' })}${feld('pk-t', 'Was ist drin?', p.text || '', { zeilen: 3, ph: 'Zum Beispiel: je 30 Sekunden, Hochformat, zwei Korrekturen' })}`, fuss: (p.id ? knopf('Löschen', 'paketWeg', { art: 'r', d: { id: p.id } }) : '') + knopf('Speichern', 'paketSpeichern', { art: 'f', d: { id: p.id || '' } }) }); };
akt.paketSpeichern = (d) => { const name = $('#pk-n').value.trim().slice(0, 80), preis = geldZahl($('#pk-p').value), text = $('#pk-t').value.trim().slice(0, 400); if (!name) throw new Error('Gib dem Paket einen Namen.'); if (preis < 0) throw new Error('Der Preis darf nicht negativ sein.'); const x = { id: d.id || neueId(), name, preis, text }; schliessen(); tu(() => setzeEinst('pakete', d.id ? A.s.pakete.map((p) => (p.id === d.id ? x : p)) : [...A.s.pakete, x].slice(0, 30)), 'Paket gespeichert'); };
akt.paketWeg = (d) => { schliessen(); tu(() => setzeEinst('pakete', A.s.pakete.filter((p) => p.id !== d.id)), 'Paket gelöscht'); };
