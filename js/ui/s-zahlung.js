/* Rechnungen weiterführen: Zahlungen, Korrektur, Abschlag, Kopie, Kunde zuordnen */
import * as B from '../kern/beleg.js';
import { neueId } from '../kern/modell.js';
import { tagKey, sprache } from '../kern/zeit.js';
import { A, $, esc, knopf, feld, wahl, schalter, akt, wechsel, tippen, setze, tu, dialog, schliessen } from './app.js';
import { neuerEintrag } from './aktionen.js';
import { geldZahl } from './s-ideen.js';
import { belegStart, fertigDialog, kundeTreffer, schlussTeil } from './s-belege.js';
const eur = (n) => B.eur(n, sprache.en), dat = (t) => B.dat(t, sprache.en), komma = (n) => String(n).replace('.', ',');

/* ---------- Zahlungen ---------- */
akt.zahlung = (d) => {
  const b = A.S.belege[d.id], h = tagKey(), Z = B.zahlungen(b), r = B.rest(b), s = B.skonto(b), sk = s && !Z.length && !B.korrekturen(b).length && h <= s.bis ? s : null; A.zl = b.id;
  dialog({ titel: `Zahlung zu ${b.nr}`, html: `<div class="kv"><span>Noch offen</span><b class="num">${eur(r)}</b></div>${Z.map((x, i) => `<div class="kv"><span>Zahlung vom ${dat(x.am)}: ${eur(x.b)}</span><button class="link" data-a="zahlungWeg" data-id="${esc(b.id)}" data-i="${i}">Löschen</button></div>`).join('')}<div class="felder">${feld('za-b', 'Betrag (€)', komma(sk ? sk.betrag : r), { modus: 'decimal' })}${feld('za-am', 'Eingegangen am', h, { typ: 'date', max: h })}</div>${sk ? `<p class="mu sm">Mit Skonto bis ${dat(sk.bis)} sind es ${eur(sk.betrag)}.</p>` : ''}${schalter('Rest erlassen', 'Die Rechnung gilt dann als bezahlt, auch wenn weniger kam. Zum Beispiel bei Skonto.', !!sk, 'zaRest', {})}`, fuss: knopf('Speichern', 'zahlungLos', { art: 'f', icon: 'check', d: { id: b.id } }) });
};
wechsel.zaRest = () => {};
akt.zahlungLos = (d) => { const b = A.S.belege[d.id], z = geldZahl($('#za-b').value), am = $('#za-am').value; if (!(z > 0)) throw new Error('Der Betrag muss größer als 0 sein.'); if (!/^\d{4}-\d\d-\d\d$/.test(am) || am > tagKey()) throw new Error('Das Datum passt nicht.'); const n = B.mitZahlung(b, am, z, $('[data-c=zaRest]').checked); schliessen(); tu(() => setze('belege', n), n.stand === 'bezahlt' ? `${b.nr} ist bezahlt` : `Zahlung gemerkt, noch offen ${eur(B.rest(n))}`); };
akt.zahlungWeg = (d) => { const b = A.S.belege[d.id]; tu(() => setze('belege', { ...b, nach: 0, zahl: B.zahlungen(b).filter((_, i) => i !== +d.i) }), 'Zahlung gelöscht'); akt.zahlung({ id: b.id }); };

/* ---------- Betrag korrigieren ---------- */
akt.korrektur = (d) => {
  const b = A.S.belege[d.id], sr = B.schlussZu(A.S, b); if (sr) throw new Error(`Diese Abschlagsrechnung steht schon in ${B.nrText(sr)}.`); const G = B.steuern(b), st = B.steuerart(b) === 'normal';
  dialog({ titel: `Rechnung ${b.nr} korrigieren`, html: `<p>Der Kunde soll weniger zahlen? Dafür entsteht eine Rechnungskorrektur mit eigener Nummer. Die Rechnung selbst bleibt, wie sie ist.</p>${feld('ko-t', 'Grund', '', { ph: 'Zum Beispiel: Ein Video weniger' })}<div class="felder">${feld('ko-b', st ? 'Betrag ohne Umsatzsteuer (€)' : 'Betrag (€)', '', { modus: 'decimal' })}${st && G.length > 1 ? wahl('ko-s', 'Umsatzsteuer', G.map((g) => [g.satz, `${g.satz} %`]), G[0].satz) : ''}</div><p class="mu sm">Höchstens ${eur(B.summe(b).brutto - B.korrekturen(b).reduce((s, x) => s + x.betrag, 0))}${st ? ' mit Umsatzsteuer' : ''}. Soll die ganze Rechnung weg, nimm „Stornieren“.</p>`, fuss: knopf('Korrektur erstellen', 'korrekturLos', { art: 'f', icon: 'check', d: { id: b.id } }) });
};
akt.korrekturLos = (d) => {
  const b = A.S.belege[d.id], t = $('#ko-t').value.trim().slice(0, 200), z = geldZahl($('#ko-b').value), h = tagKey(), s = $('#ko-s') ? +$('#ko-s').value : B.steuern(b)[0].satz; if (!t) throw new Error('Trag einen Grund ein.'); if (!(z > 0)) throw new Error('Der Betrag muss größer als 0 sein.');
  const { zahl, nach, korr, skonto, teil, auf, abzug, xr, mahn, aus, abo, ...rein } = structuredClone(b), g = { ...rein, id: neueId(), art: 'gutschrift', nr: B.naechsteNr(A.S, 'gutschrift', h, A.s), zu: b.id, zuNr: b.nr, zuDatum: b.datum, datum: h, bis: '', bezahlt: '', gesendet: 0, stand: 'offen', text: '', schluss: '', pos: [{ t, d: '', n: -1, e: z, ...(B.steuerart(b) === 'normal' ? { s } : {}) }], ts: Date.now() };
  const weg = -B.summe(g).brutto, alt = B.korrekturen(b); if (B.cent(weg) + alt.reduce((x, k) => x + B.cent(k.betrag), 0) >= B.cent(B.summe(b).brutto)) throw new Error('Das ist die ganze Rechnung. Nimm dafür „Stornieren“.');
  const n = { ...b, korr: [...alt, { nr: g.nr, betrag: weg, am: h }] }; if (n.stand === 'offen' && B.rest(n) <= 0) Object.assign(n, { stand: 'bezahlt', bezahlt: h }); schliessen();
  tu(() => { setze('belege', g); setze('belege', n); if (A.je[b.k]) neuerEintrag(b.k, { typ: 'notiz', t: `Rechnung ${b.nr} mit ${g.nr} um ${eur(weg)} korrigiert.` }); }, `${g.nr} ist fertig`); fertigDialog(g);
};

/* ---------- Abschlag und Schlussrechnung ---------- */
akt.abschlag = (d) => { const b = A.S.belege[d.id], T = B.abschlaege(A.S, b.id), da = T.reduce((s, x) => s + B.summe(x).netto, 0); dialog({ titel: `Abschlag zu ${b.nr}`, html: `<p>Der Kunde zahlt einen Teil vorab. Am Ende schreibst du die Schlussrechnung, dort geht der Abschlag wieder ab.</p><div class="kv"><span>Angebot${B.steuerart(b) === 'normal' ? ' ohne Umsatzsteuer' : ''}</span><b class="num">${eur(B.summe(b).netto)}</b></div>${da ? `<div class="kv"><span>Schon berechnet</span><b class="num">${eur(da)}</b></div>` : ''}${feld('ab-p', 'Anteil in Prozent', '30', { modus: 'decimal' })}`, fuss: knopf('Weiter', 'abschlagLos', { art: 'f', d: { id: b.id } }) }); };
akt.abschlagLos = (d) => {
  const b = A.S.belege[d.id], p = geldZahl($('#ab-p').value); if (!(p > 0 && p < 100)) throw new Error('Der Anteil muss zwischen 0 und 100 Prozent liegen.'); const N = B.summe(b).netto, da = B.abschlaege(A.S, b.id).reduce((s, x) => s + B.summe(x).netto, 0); if (B.cent(N * p / 100) + B.cent(da) >= B.cent(N)) throw new Error('Damit wäre schon alles berechnet. Nimm dafür die Schlussrechnung.');
  const G = B.steuern(b), st = B.steuerart(b) === 'normal'; belegStart('rechnung', A.je[b.k], { an: { land: 'DE', ustid: '', ...b.an }, st: b.st || '', ref: b.ref || '', pr: b.pr || '', teil: 'abschlag', auf: { id: b.id, nr: b.nr }, pos: G.map((g) => ({ t: `Abschlag ${komma(p)} % auf Angebot ${b.nr}`, d: '', n: 1, e: B.rund((g.netto * p) / 100) / 100, ...(st ? { s: g.satz } : {}) })), text: 'Vielen Dank für Ihren Auftrag. Wie vereinbart berechne ich Ihnen einen Abschlag:' });
};
akt.schluss = (d) => { const b = A.S.belege[d.id], an = A.S.belege[b.auf.id], T = B.abschlaege(A.S, b.auf.id); if (an && !an.x && an.art === 'angebot') return akt.belegZuRechnung({ id: an.id }); belegStart('rechnung', A.je[b.k], { an: { ...b.an }, st: b.st || '', ref: b.ref || '', pr: b.pr || '', ...schlussTeil(T, b.auf), text: 'Vielen Dank für Ihren Auftrag. Ich berechne Ihnen die gesamte Leistung, bezahlte Abschläge sind abgezogen:' }); };

/* ---------- Kopieren und zuordnen ---------- */
akt.belegKopie = (d) => { const b = A.S.belege[d.id]; belegStart(b.art, A.je[b.k], { an: { land: 'DE', ustid: '', ...b.an }, pos: structuredClone(b.pos), text: b.text || '', schluss: b.schluss || '', st: b.st || '', ref: b.ref || '', pr: b.pr || '', skonto: b.skonto || null }); };
akt.belegZuordnen = (d) => dialog({ titel: 'Kunden zuordnen', html: `<p>Der Beleg erscheint dann beim Kunden. Die Anschrift auf dem Beleg bleibt gleich.</p>${feld('zu-q', 'Kunde suchen', '', { ph: 'Namen tippen und auswählen', d: { i: 'zuKunde', id: d.id } })}<div id="zu-l"></div>`, fuss: A.je[A.S.belege[d.id].k] ? knopf('Zuordnung lösen', 'zuLos', { d: { id: d.id, k: '' } }) : '' });
tippen.zuKunde = (v, d) => { $('#zu-l').innerHTML = kundeTreffer(v, 'zuLos', { id: d.id }); };
akt.zuLos = (d) => { const b = A.S.belege[d.id]; if (!b) return; schliessen(); tu(() => setze('belege', { ...b, k: d.k || '' }), d.k ? `${B.nrText(b)} gehört jetzt zu ${A.je[d.k].name}` : 'Zuordnung gelöst'); };
