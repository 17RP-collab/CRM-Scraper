/* Anrufen, Ergebnis, Nachrichten, Termine, Stufen */
import * as M from '../kern/modell.js';
import * as T from '../kern/texte.js';
import { TAG, tagStart, plusTage, tagDiff, abWerktag, fmt, wann, lokalIso, ruhezeit, rueckrufZeiten, freieZeiten, gleicherTag, terminText, ohneAm, istFrei } from '../kern/zeit.js';
import { anrufModell, zeitFuer, naechster } from '../kern/anrufzeit.js';
import { telSchoen, e164 } from '../kern/kontakt.js';
import { gesendetHeute } from '../kern/statistik.js';
import { ideen } from '../kern/ugc.js';
import { pdf, dateiname } from '../kern/beleg.js';
import * as G from '../google.js';
import { lokal } from '../speicher.js';
import { ue } from '../sprache.js';
import { geraet } from '../abgleich.js';
import { vorLoeschen } from './s-team.js';
import { mitUnterschrift } from '../kern/signatur.js';
import { bildZeile, mitBild, sigBlock, sigS, sigWahl } from './s-signatur.js';
import { brancheVon } from '../kern/bibliothek.js';
import { vergleichFuerMail } from './s-vergleich.js';
import { A, $, esc, knopf, chip, feld, wahl, euro, ger, an, setze, setzeMeta, tu, weg, ablegen, zeichne, geh, akt, wechsel, tippen, dialog, schliessen, frage, toast, kopieren, laden, oeffnen, handy, neu } from './app.js';

/* Passt der Eintrag zum fälligen Schritt einer Sequenz, rückt sie weiter */
export const neuerEintrag = (k, x) => { const l = A.je[k], q = l && l.seq; if (q && q.dran && x.typ === q.art) setzeMeta(k, 'seq', { ...l.m.seq, n: q.schritt }); return setze('eintraege', { id: M.neueId(), k, ts: Date.now(), ger: geraet().art, ...x }); };
/* Kunden mit allem, was dazugehört, in den Papierkorb. Läuft in tu(), damit Rückgängig geht. */
export function kundenLoeschen(ids) { const S = new Set(ids); vorLoeschen(ids); for (const s of ['eintraege', 'aufgaben', 'meta', 'rechte']) for (const r of Object.values(A.S[s])) if (!r.x && S.has(r.k)) (s === 'meta' && (r.v == null || r.v === false) ? weg : ablegen)(s, r.id, r.k); ids.forEach((i) => ablegen('kunden', i)); }
/* Mitgelieferte Vorlagen, geändert oder gelöscht (weg), und eigene */
export const vorlagen = () => { const eigen = Object.fromEntries(Object.values(A.S.vorlagen).filter((v) => !v.x).map((v) => [v.id, v])); return [...T.VORLAGEN.filter((v) => !(eigen[v.id] && eigen[v.id].weg)).map((v) => (eigen[v.id] ? { ...v, ...eigen[v.id], geaendert: true } : v)), ...Object.values(eigen).filter((v) => v.eigen && !v.weg)]; };
/* Eigene Texte aus Sequenzen gehören nur zu ihrem Schritt und stehen in keiner Auswahl */
export const freieVorlagen = () => vorlagen().filter((v) => !v.id.startsWith('sq_'));
export const skripte = () => T.SKRIPTE.map((s) => ({ ...s, ...(A.S.skripte[s.id] && !A.S.skripte[s.id].x ? { text: A.S.skripte[s.id].text, geaendert: true } : {}) }));
export const einwaende = () => { const e = A.S.einwaende; return [...T.EINWAENDE.filter((x) => !(e[x.id] && e[x.id].weg)).map((x) => (e[x.id] && !e[x.id].x ? { ...x, ...e[x.id] } : x)), ...Object.values(e).filter((x) => !x.x && !x.weg && !T.EINWAENDE.some((y) => y.id === x.id))]; };

/* Ist gerade der Partner an dem Lead dran, vorher nachfragen */
const fernFrage = async (l) => !M.fern(l) || (await frage('Trotzdem selbst kontaktieren?', l.team.dran === 'du' ? `${l.team.name} arbeitet gerade mit ${l.name}.` : `${l.team.name} hat ${l.name} zurückgeholt.`, 'Trotzdem'));
/* ---------- Anrufen ---------- */
export async function waehle(l) {
  if (l.sperre) return toast(`${l.name} steht auf der Sperrliste.`); if (!l.tel) return toast('Dieser Kunde hat keine Telefonnummer.'); if (!(await fernFrage(l))) return;
  if (an('ruhezeiten')) { const g = ruhezeit(A.s); if (g && !(await frage('Jetzt wirklich anrufen?', g, 'Trotzdem anrufen'))) return; }
  if (l.heuteAngerufen && !(l.rueckruf && tagDiff(l.rueckruf) <= 0) && !(await frage('Heute schon angerufen', `Du hast ${l.name} heute um ${fmt.t(l.letzterAnruf)} Uhr angerufen.`, 'Noch einmal anrufen'))) return;
  if (A.lauf) { A.lauf.start = Date.now(); A.lauf.fuer = l.id; }
  const w = ger().anruf, n = e164(l.tel) || l.tel; if (w === 'kopieren') kopieren(l.tel, 'Nummer kopiert. Jetzt in deiner Telefon-App einfügen.'); else if (w === 'wa') { if (l.wa) oeffnen(waLink(l.wa, ''), !handy()); else toast('Diese Nummer hat kein WhatsApp.'); } else oeffnen(w === 'webex' ? `webextel://login?telephone=${encodeURIComponent(n)}` : `tel:${n}`);
  zeichne();
}
akt.ruf = (d) => { const l = A.je[d.id]; if (A.seite !== 'anrufen' || !A.lauf) laufStart([l.id]); return waehle(l); };
export function laufStart(ids, name = '') { if (!ids.length) return toast('In dieser Liste ist gerade niemand.'); A.lauf = { ids, i: 0, erg: {}, name, start: 0 }; laufMerken(); geh('anrufen'); if (A.seite === 'anrufen') zeichne(); }
export const laufMerken = () => { try { A.lauf && !A.uebung ? localStorage.setItem('lcc.lauf', JSON.stringify({ ...A.lauf, start: 0, tag: new Date().toDateString() })) : localStorage.removeItem('lcc.lauf'); } catch { /* egal */ } };
akt.laufStart = (d) => laufStart(d.ids ? d.ids.split(',') : M.anrufListe(A.L).map((l) => l.id), d.name);
akt.laufEnde = () => { A.lauf = null; laufMerken(); geh('heute'); };
akt.laufZu = (d) => { A.lauf.i = +d.i; A.lauf.start = 0; laufMerken(); zeichne(); };
export const laufWeiter = () => { const L = A.lauf; if (!L) return; let i = L.i + 1; while (i < L.ids.length && (L.erg[L.ids[i]] || !A.je[L.ids[i]])) i++; L.i = i; L.start = 0; laufMerken(); zeichne(); if (i < L.ids.length && ger().autowahl) waehle(A.je[L.ids[i]]); };
akt.laufWeiter = laufWeiter;
export const dauerText = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* Nach einem Rückruf: als Datei für den eigenen Kalender, damit das Handy erinnert */
const inKal = (id) => (A.s.kalRueckruf && G.an('kal') ? null : ['In den Kalender', () => akt.kalDatei({ art: 'rueckruf', id })]);
export function ergebnis(l, r, x = {}) {
  const lauf = A.lauf && A.seite === 'anrufen' && A.lauf.ids[A.lauf.i] === l.id, vorher = lauf ? { ...A.lauf, erg: { ...A.lauf.erg } } : null, notiz = (x.t ?? A.entwurf[l.id] ?? '').trim();
  const dauer = lauf && A.lauf.start && A.lauf.fuer === l.id && an('timer') ? Math.round((Date.now() - A.lauf.start) / 1000) : 0;
  delete A.entwurf[l.id]; schliessen(); if (lauf) A.lauf.erg[l.id] = r;
  tu(() => { neuerEintrag(l.id, { typ: 'anruf', r, t: notiz, ...(x.am ? { am: x.am } : {}), ...(x.grund ? { grund: x.grund } : {}), ...(dauer ? { dauer } : {}) }); if (r === 'fn') setzeMeta(l.id, 'falsch', 1); if (M.meta(A.S, l.id, 'prio')) setzeMeta(l.id, 'prio', null); },
    `${l.name}: ${T.ergName(r)}`, { knopf: r === 'ne' && l.wa && l.fehl + 1 >= A.s.waAb && an('nachfassen') ? ['WhatsApp schicken', () => nachricht(A.je[l.id], 'wa', 'wa_link')] : r === 'fn' && l.mail ? ['Mail schreiben', () => nachricht(A.je[l.id], 'mail', 'falsch')] : r === 'rr' ? inKal(l.id) : null, zurueck: () => { if (vorher) { A.lauf = vorher; A.entwurf[l.id] = notiz; geh('anrufen'); zeichne(); } } });
  if (lauf) laufWeiter(); if (r === 'te') nachTermin(A.je[l.id], x.am);
}
akt.erg = (d) => { const l = A.je[d.id]; if (d.r === 'te') return terminDialog(l, { alsErgebnis: true }); if (d.r === 'rr') return rueckrufDialog(l); if (d.r === 'ki') return absageDialog(l); ergebnis(l, d.r); };
/* Vorschläge für den Rückruf, die beste Zeit aus den eigenen Anrufen steht vorn */
export const guteZeit = (l) => (an('anrufzeit') ? zeitFuer(l, anrufModell(A.L)) : null);
export function zeitenFuer(l) { const R = rueckrufZeiten(A.s), g = guteZeit(l), b = g && naechster(g.h, A.s); return b ? [b, ...R.filter((x) => x[1] !== b[1])] : R; }
const WOHER = { kunde: 'da hast du schon einmal jemanden erreicht', notiz: 'aus deiner Notiz', branche: 'so erreichst du diese Branche am besten', alle: 'da erreichst du am meisten Kunden' };
export const guteZeitText = (l) => { const g = guteZeit(l); return g ? `gegen ${g.h} Uhr, ${WOHER[g.basis]}` : ''; };
akt.rrSchnell = (d) => ergebnis(A.je[d.id], 'rr', { am: +d.am });
const notizFeld = (l) => feld('d-t', 'Notiz', A.entwurf[l.id] || '', { zeilen: 2, d: { i: 'entwurf', id: l.id } });
function rueckrufDialog(l) {
  dialog({ titel: `Rückruf für ${l.name}`, html: `<div class="chips">${zeitenFuer(l).map(([t, am]) => knopf(t, 'rrSchnell', { d: { id: l.id, am } })).join('')}</div>${feld('d-am', 'Oder genauer Zeitpunkt', lokalIso(+abWerktag(plusTage(tagStart(), 1)) + 36e5 * 10), { typ: 'datetime-local' })}${notizFeld(l)}`, fuss: knopf('Rückruf speichern', 'rrSpeichern', { art: 'f', d: { id: l.id } }) });
}
const zeitAus = (id) => { const v = +new Date($(id).value); if (!v) throw new Error('Bitte Datum und Uhrzeit angeben.'); if (v < Date.now()) throw new Error('Dieser Zeitpunkt ist schon vorbei.'); return v; };
akt.rrSpeichern = (d) => ergebnis(A.je[d.id], 'rr', { am: zeitAus('#d-am') });
function absageDialog(l) { dialog({ titel: `Kein Interesse: ${l.name}`, html: `<p>Was war der Grund?</p><div class="chips">${T.GRUENDE.map((g) => knopf(g, 'absage', { d: { id: l.id, g } })).join('')}</div>${notizFeld(l)}`, fuss: knopf('Ohne Grund speichern', 'absage', { d: { id: l.id, g: '' } }) }); }
akt.absage = (d) => ergebnis(A.je[d.id], 'ki', { grund: d.g });

/* ---------- Termine ---------- */
export const belegt = () => { const p = (A.s.terminDauer || 30) * 6e4; return [...A.L.filter((l) => l.termin).map((l) => ({ s: l.termin, e: l.termin + p, titel: l.name })), ...A.gkal.filter((e) => !e.ganz && !e.frei)]; };
const slots = (tag) => freieZeiten(tag, belegt(), { von: A.s.arbeitVon, bis: A.s.arbeitBis, schritt: 30, dauer: +A.s.terminDauer || 30, puffer: +A.s.puffer || 0 });
export function terminDialog(l, o = {}) {
  let tag = abWerktag(new Date()); if (!slots(tag).length) tag = abWerktag(plusTage(tag, 1)); A.td = { id: l.id, ...o, tag: +tag };
  dialog({ titel: `Termin mit ${l.name}`, html: `<div id="td"></div>${notizFeld(l)}`, fuss: knopf('Termin speichern', 'terminSpeichern', { art: 'f', icon: 'calendar-check' }) }); tdZeichne();
}
function tdZeichne() {
  const { tag } = A.td, tage = []; for (let d = tagStart(); tage.length < 6; d = plusTage(d, 1)) if (!istFrei(d)) tage.push(+d); const f = slots(tag);
  $('#td').innerHTML = `<div class="col g14"><div><h3>Tag</h3><div class="chips" style="margin-top:6px">${tage.map((t) => chip(fmt.wk(t), 'tdTag', gleicherTag(t, tag), { t })).join('')}</div></div><div><h3>Freie Zeiten${G.an('kal') && G.bereit('kal') ? ', mit Google Kalender abgeglichen' : ''}</h3><div class="chips" style="margin-top:6px">${f.length ? f.map((t) => chip(fmt.t(t), 'tdZeit', A.td.am === t, { t })).join('') : '<span class="mu">An diesem Tag ist nichts mehr frei.</span>'}</div></div>${feld('d-am', 'Zeitpunkt', A.td.am ? lokalIso(A.td.am) : '', { typ: 'datetime-local' })}</div>`;
}
akt.tdTag = (d) => { A.td.tag = +d.t; A.td.am = 0; tdZeichne(); }; akt.tdZeit = (d) => { A.td.am = +d.t; tdZeichne(); };
akt.terminSpeichern = async () => {
  const am = zeitAus('#d-am'), l = A.je[A.td.id], als = A.td.alsErgebnis, dauer = (+A.s.terminDauer || 30) * 6e4, st = belegt().find((b) => b.titel !== l.name && b.s < am + dauer && b.e > am);
  if (st && !(await frage('Zu dieser Zeit ist schon etwas', `${st.titel} um ${fmt.t(st.s)} Uhr.`, 'Trotzdem speichern'))) return;
  if (als) return ergebnis(l, 'te', { am }); const t = (A.entwurf[l.id] || '').trim(); delete A.entwurf[l.id]; schliessen(); tu(() => neuerEintrag(l.id, { typ: 'termin', am, t }), `Termin gespeichert: ${wann(am)}`); nachTermin(A.je[l.id], am);
};
export const terminEintrag = (l) => l.eintraege.find((e) => (e.typ === 'termin' || e.r === 'te') && e.am === l.termin);
function nachTermin(l, am) {
  dialog({ titel: 'Termin steht', html: `<p><b>${esc(l.name)}</b>, ${esc(fmt.w(am))}, ${fmt.dj(am)} um ${fmt.t(am)} Uhr</p><div class="col g8">${l.wa ? knopf('Bestätigung per WhatsApp', 'nachrichtMit', { icon: 'message-circle', art: 'f', d: { id: l.id, art: 'wa', v: 'wa_bestaetigung' } }) : ''}${l.mail ? knopf('Bestätigung als Mail-Entwurf', 'nachrichtMit', { icon: 'mail', d: { id: l.id, art: 'mail', v: 'bestaetigung' } }) : ''}${G.an('kal') ? knopf('In Google Kalender eintragen', 'inKalender', { icon: 'calendar-plus', d: { id: l.id } }) : ''}${knopf('Kalender-Datei laden', 'icsDatei', { icon: 'download', d: { id: l.id } })}</div>`, fuss: knopf('Fertig', 'zu') });
}
const kalText = (l) => ue([l.tel && `Telefon: ${telSchoen(l.tel)}`, geldText(l)].filter(Boolean).join('\n')), geldText = (l) => [l.person, l.leistung, l.wert && euro(l.wert)].filter(Boolean).join(', ');
akt.inKalender = async (d, el) => {
  if (A.uebung) return toast('Im Übungsmodus wird nichts an Google geschickt.'); if (!G.bereit('kal')) return toast('Google ist nicht verbunden.', [['Verbinden', () => G.anmelden()]], 8000);
  const l = A.je[d.id], e = terminEintrag(l); if (el) el.disabled = true;
  try { await G.terminAnlegen({ ref: e ? e.id : `${l.id}-${l.termin}`, k: l.id, titel: ue(`Termin ${l.name}`), text: kalText(l), von: l.termin, bis: l.termin + (+A.s.terminDauer || 30) * 6e4 }); } catch (x) { if (el) el.disabled = false; throw x; }
  toast('Im Google Kalender eingetragen'); kalenderHolen();
};
export async function kalenderHolen() { if (!G.an('kal') || !G.bereit('kal') || A.uebung) return; try { A.gkal = await G.termine(+tagStart(), +plusTage(tagStart(), 21)); zeichne(); } catch (e) { if (e.code !== 'netz' && e.code !== 'login') toast(e.message); } }

/* Rückrufe im Google Kalender: nur wenn eingeschaltet. Verschobene ziehen mit, erledigte verschwinden wieder. */
let rrLauf = false;
export async function rueckrufeKalender() {
  if (A.uebung || !A.S || rrLauf || !G.an('kal') || !G.bereit('kal') || !navigator.onLine) return; rrLauf = true;
  try {
    const M_ = lokal.get('kalRR', {}), now = Date.now(), soll = {}; if (A.s.kalRueckruf) for (const l of A.L) if (l.rueckruf > now) soll[l.rueckrufId] = l;
    for (const id of Object.keys(M_)) if (!soll[id]) { if (+M_[id].split('|')[0] > now) await G.terminLoeschen('r-' + id); delete M_[id]; lokal.set('kalRR', M_); }
    for (const [id, l] of Object.entries(soll).slice(0, 60)) { const t = (A.S.eintraege[id] || {}).t || '', m = [l.rueckruf, l.name, l.tel, t].join('|'); if (M_[id] === m) continue; await G.terminAnlegen({ ref: 'r-' + id, k: l.id, titel: ue(`Rückruf ${l.name}`), text: [t, kalText(l)].filter(Boolean).join('\n'), von: l.rueckruf, bis: l.rueckruf + 15 * 6e4, rueckruf: true }); M_[id] = m; lokal.set('kalRR', M_); }
  } catch (e) { if (e.code !== 'netz' && e.code !== 'login') toast(e.message); } finally { rrLauf = false; }
}

/* ---------- Nachrichten ---------- */
export const waLink = (nr, text) => (/Android/i.test(navigator.userAgent) && ger().wa === 'business' ? `intent://send?phone=${nr}${text ? `&text=${encodeURIComponent(text)}` : ''}#Intent;scheme=whatsapp;package=com.whatsapp.w4b;end` : `https://wa.me/${nr}${text ? `?text=${encodeURIComponent(text)}` : ''}`);
export function vorschlag(l, art) {
  if (l.seq && l.seq.dran && l.seq.art === art && l.seq.vorlage) return l.seq.vorlage;
  const w = art === 'wa', p = w ? 'wa_' : ''; if (l.termin && l.termin < Date.now()) return p + 'verpasst'; if (l.termin) return p + (tagDiff(l.termin) === 1 ? 'erinnerung' : 'bestaetigung');
  if (l.stufe === 'kein') return p + 'rueckhol'; if (l.stufe === 'angebot' || l.stufe === 'verhandlung') return w ? 'wa_angebot' : l.nachrichten.some((e) => e.vorlage === 'angebot') ? 'angebot_nach' : 'angebot'; if (l.stufe === 'fertig') return w ? 'wa_empfehlung' : 'gewonnen'; if (l.falsch && !w) return 'falsch'; if (l.fehl >= 3) return w ? 'wa_link' : 'nachfass'; if (l.erreicht && l.letzterKontakt < Date.now() - A.s.ruheTage * TAG && w) return 'wa_wecken'; if (l.fehl > 1 && w) return 'wa_grund'; if (!w && l.nachrichten.some((e) => e.typ === 'mail')) return 'nachfass'; return !w && l.ads && l.ads.status === 'ja' && ['ugc', 'video'].includes(A.s.beruf) ? 'erst_pitch' : p + 'erst';
}
export function nachricht(l, art, vid, o = {}) {
  if (l.sperre) return toast(`${l.name} steht auf der Sperrliste.`);
  if (art === 'wa' && !l.wa) return toast('Diese Nummer hat kein WhatsApp.'); if (art === 'mail' && !l.mail) return toast('Dieser Kunde hat keine E-Mail-Adresse.');
  const vs = vid || vorschlag(l, art), V = vorlagen().filter((v) => v.art === art && (v.id === vs || !v.id.startsWith('sq_'))); if (!V.length) return toast('Es gibt keine Vorlage dafür. Leg unter Vorlagen eine an.'); A.nd = { id: l.id, art, ...o };
  const v = V.find((x) => x.id === vs) || V.find((x) => x.id === vorschlag(l, art)) || V[0], fav = V.filter((x) => x.fav), br = brancheVon(l.branche), pb = br ? V.filter((x) => !x.fav && x.id.startsWith(`b_${br}_`)) : [];
  dialog({ titel: `${art === 'wa' ? 'WhatsApp' : 'Mail-Entwurf'} an ${l.name}`, breit: art === 'mail', html: `${wahl('n-v', 'Vorlage', [...(pb.length ? [['Passend zur Branche', pb.map((x) => [x.id, x.name])]] : []), ...(fav.length ? [['Favoriten', fav.map((x) => [x.id, x.name])]] : []), ...T.ANLAESSE.map((a) => [a, V.filter((x) => x.anlass === a && !x.fav && !pb.includes(x)).map((x) => [x.id, x.name])]).filter((x) => x[1].length)], v.id, { d: { c: 'nVorlage' } })}<div id="nd"></div>`,
    fuss: `${knopf('Kopieren', 'nKopieren', { icon: 'copy' })}${knopf(art === 'wa' ? 'In WhatsApp öffnen' : 'Entwurf öffnen', 'nOeffnen', { icon: art === 'wa' ? 'message-circle' : 'mail', art: gmail(art) ? '' : 'f' })}${gmail(art) ? knopf('Jetzt senden', 'nSenden', { icon: 'send', art: 'f' }) : ''}` }); nFuelle(v.id);
}
const beleg = () => (A.nd && A.nd.beleg && A.S.belege[A.nd.beleg]) || null, belegRaus = (id) => { const b = id && A.S.belege[id]; if (b && !b.x) setze('belege', { ...b, gesendet: Date.now() }); };
/* Was an der Mail hängt: die Rechnung, dazu die Mahnung oder die E-Rechnung */
const dateien = () => { const b = beleg(); return [...(b ? [{ name: dateiname(b), typ: 'application/pdf', bytes: pdf(b) }, ...((A.nd.dazu && A.nd.dazu(b)) || [])] : []), ...((A.nd && A.nd.dateien) || [])]; };
const gmail = (art) => art === 'mail' && G.an('mail');
wechsel.nVorlage = (v) => nFuelle(v);
/* Andere Unterschrift: nur sie wird getauscht, was du schon geschrieben hast, bleibt */
wechsel.nSig = (id) => { const e = $('#n-t'), alt = sigBlock(A.nd.sig), neuS = sigBlock(id), i = alt ? e.value.lastIndexOf(alt) : -1; A.nd.sig = id; e.value = i >= 0 ? e.value.slice(0, i) + neuS + e.value.slice(i + alt.length) : `${e.value.trimEnd()}\n\n${neuS}`; const z = $('#n-bz'); if (z) z.innerHTML = bildZeile(gmail('mail'), id); };
function nFuelle(vid) {
  const l = A.je[A.nd.id], v = vorlagen().find((x) => x.id === vid); A.nd.v = v; const l2 = { ...l, idee: A.nd.idee, beleg: beleg(), projekt: A.nd.projekt, link: A.nd.link, recht: A.nd.recht }, s = A.nd.art === 'mail' ? sigS(A.nd.sig) : A.s, text = A.nd.art === 'mail' ? mitUnterschrift(T.fuellen(v.text, l2, s), v.text, sigBlock(A.nd.sig), s.name) : T.fuellen(v.text, l2, s), betreff = T.fuellen(v.betreff, l2, A.s), W = [];
  const lu = T.luecken(`${v.betreff}\n${v.text}`, l2, A.s); if (lu.length) W.push(`Hier fehlt etwas, der Text hat dort eine Lücke: ${lu.join(', ')}.`);
  const letzte = l.nachrichten.find((e) => e.ts > Date.now() - 14 * TAG); if (letzte && an('doppelt')) W.push(`Du hast ${gleicherTag(letzte.ts, Date.now()) ? 'heute' : `am ${fmt.d(letzte.ts)}`} schon ${letzte.typ === 'wa' ? 'eine WhatsApp' : 'eine Mail'} geschickt.`);
  const n = gesendetHeute(A.S); if (n >= A.s.nachrichtenLimit) W.push(`Heute sind schon ${n} Nachrichten raus. Dein Limit ist ${A.s.nachrichtenLimit}.`);
  if (gmail(A.nd.art) && !A.uebung && !G.bereit('mail')) W.push('Gmail ist gerade nicht verbunden. Verbinde es in den Einstellungen unter „Mails verschicken“ oder nimm den Entwurf.');
  if (M.fern(l)) W.push(l.team.dran === 'du' ? `${l.team.name} arbeitet gerade mit diesem Lead.` : `${l.team.name} hat diesen Lead zurückgeholt.`);
  if (l.stufe === 'kein' && l.eintraege.some((e) => /keine anrufe|nicht mehr|kein kontakt/i.test(e.t || ''))) W.push('Dieser Kunde wollte keinen Kontakt mehr.');
  $('#nd').innerHTML = `<div class="col g14">${W.map((w) => `<div class="banner"><span>${esc(w)}</span></div>`).join('')}${A.nd.art === 'mail' ? feld('n-b', 'Betreff', betreff) : ''}${l2.beleg || A.nd.dateien ? `<div class="banner i"><span>Anhang: ${esc(dateien().map((x) => x.name).join(', '))}</span>${l2.beleg ? knopf('Ansehen', 'belegPdf', { icon: 'download', art: 'k', d: { id: l2.beleg.id } }) : ''}</div>` : ''}${feld('n-t', 'Text', text, { zeilen: A.nd.art === 'mail' ? 13 : 7 })}${A.nd.art === 'mail' ? sigWahl(A.nd.sig) + bildZeile(gmail('mail'), A.nd.sig) : ''}${A.nd.art === 'mail' ? `<div class="chips">${A.s.pakete.length ? knopf('Pakete einfügen', 'nEin', { icon: 'plus', art: 'k', d: { w: 'pakete' } }) : ''}${an('vergleich') && vergleichFuerMail(l) ? knopf('Vergleich einfügen', 'nEin', { icon: 'chart-no-axes-column', art: 'k', d: { w: 'vergleich' } }) : ''}${an('ugc') ? knopf('Video-Idee einfügen', 'nEin', { icon: 'lightbulb', art: 'k', d: { w: 'idee' } }) : ''}</div>` : ''}${an('rechtshinweis') && (['Erstkontakt', 'Nachfassen', 'Rückhol'].includes(v.anlass) || /(bewertung|empfehlung)$/.test(v.id)) && !l.geantwortet ? '<p class="mu sm">Werbung per E-Mail oder WhatsApp braucht in Deutschland vorher eine Einwilligung (§ 7 UWG), auch bei Firmen. Ein Anruf ist erlaubt, wenn du ein mutmaßliches Interesse begründen kannst.</p>' : ''}</div>`;
}
/* Bausteine kommen vor den Gruß, sonst ans Ende */
export function vorGruss(t, neu) { const i = t.search(/\n\s*\n(?=(Viele|Beste|Herzliche|Liebe|Mit freundlichen|Kind|Best|Many)\b[^\n]*\n)/); return i < 0 ? `${t.trimEnd()}\n\n${neu}` : `${t.slice(0, i)}\n\n${neu}${t.slice(i)}`; }
akt.nEin = (d) => { const e = $('#n-t'), l = A.je[A.nd.id], neuT = d.w === 'pakete' ? T.paketText(A.s) : d.w === 'vergleich' ? vergleichFuerMail(l) : (() => { A.nd.ir = (A.nd.ir ?? -1) + 1; const L = ideen(l, Math.floor(A.nd.ir / 3), A.s.sprache === 'en'), x = L[A.nd.ir % L.length]; return `${x.titel}: ${x.text}`; })(); if (e.value.includes(neuT)) return toast('Das steht schon in der Mail.'); e.value = vorGruss(e.value, neuT); e.focus(); };
const nText = () => ({ b: $('#n-b') ? $('#n-b').value : '', t: $('#n-t').value });
akt.nKopieren = async () => { const { b, t } = nText(); if (await kopieren(b ? `${b}\n\n${t}` : t, '')) nGesendet('Text kopiert.'); };
akt.nOeffnen = () => {
  const l = A.je[A.nd.id], { b, t } = nText(); if (/\{\{?\s*[a-z_]+\s*\}?\}/.test(b + t)) return toast('Im Text ist noch ein Platzhalter offen.');
  if (A.uebung) return nGesendet('Übungsmodus: Es wurde nichts geöffnet.');
  const url = A.nd.art === 'wa' ? waLink(l.wa, t) : `mailto:${encodeURIComponent(l.mail).replace(/%40/g, '@')}?subject=${encodeURIComponent(b)}&body=${encodeURIComponent(t.replace(/\n/g, '\r\n'))}`;
  const D = dateien(); D.forEach((x, i) => (i ? setTimeout(() => laden(x.name, x.bytes, x.typ), i * 400) : laden(x.name, x.bytes, x.typ))); oeffnen(url, A.nd.art === 'wa' && !url.startsWith('intent')); nGesendet(A.nd.art === 'wa' ? 'WhatsApp ist offen, dort auf Senden tippen.' : D.length > 1 ? `Der Entwurf ist offen. Zieh diese Dateien aus deinen Downloads in die Mail und klick dort auf Senden: ${D.map((x) => x.name).join(', ')}` : D.length ? `Der Entwurf ist offen. Zieh die Datei „${D[0].name}“ aus deinen Downloads in die Mail und klick dort auf Senden.` : 'Der Entwurf ist offen, dort auf Senden klicken.');
};
/* Direkt über Gmail: ein Klick, eine Mail. Danach steht sie von selbst im Verlauf. */
akt.nSenden = async (d, el) => {
  const nd = A.nd, l = A.je[nd.id], { b, t } = nText(), lim = +A.s.nachrichtenLimit || 50; if (!b.trim()) throw new Error('Der Betreff fehlt.'); if (!t.trim()) throw new Error('Der Text ist leer.'); if (/\{\{?\s*[a-z_]+\s*\}?\}/.test(b + t)) return toast('Im Text ist noch ein Platzhalter offen.');
  if (gesendetHeute(A.S) >= lim && !nd.trotz) { nd.trotz = true; return toast(`Dein Tageslimit von ${lim} ist erreicht. Klick noch einmal, wenn du trotzdem senden willst.`, [], 6000); }
  if (!A.uebung) { if (!G.bereit('mail')) return toast('Gmail ist nicht verbunden.', [['Verbinden', () => G.anmelden()]], 8000); el.disabled = true; try { const D = dateien(); await G.mailSenden({ an: l.mail, betreff: b, text: t, ...mitBild(t, nd.sig), ...(D.length ? { anhang: D } : {}) }); } catch (x) { el.disabled = false; throw x; } }
  if (A.nd === nd) schliessen(); neuerEintrag(l.id, { typ: 'mail', vorlage: nd.v.id, t: `E-Mail gesendet: ${b.trim()}` }); belegRaus(nd.beleg); neu(); toast(A.uebung ? 'Übungsmodus: Es wurde nichts gesendet.' : `Mail an ${l.name} ist raus`); if (nd.danach) nd.danach(true);
};
/* Erst nach der Bestätigung zählt es als gesendet */
function nGesendet(hinweis) {
  const { id, art, v, danach, beleg: bId } = A.nd, l = A.je[id];
  dialog({ titel: 'Hast du es abgeschickt?', html: `<p>${esc(hinweis)}</p><p class="mu">Bei „Ja“ merkt sich die App die Nachricht bei ${esc(l.name)}.</p>`, fuss: knopf('Nein', danach ? 'nNein' : 'zu') + knopf('Ja, abgeschickt', 'nJa', { art: 'f', icon: 'check' }) });
  A.nj = () => { schliessen(); tu(() => { neuerEintrag(id, { typ: art, vorlage: v.id, t: `${art === 'wa' ? 'WhatsApp' : 'E-Mail'} geschickt: ${v.name}.` }); belegRaus(bId); }, 'Gemerkt'); if (danach) danach(true); }; A.nn = () => { schliessen(); if (danach) danach(false); };
}
akt.nJa = () => A.nj(); akt.nNein = () => A.nn();
akt.wa = (d) => nachricht(A.je[d.id], 'wa', d.v); akt.mail = (d) => nachricht(A.je[d.id], 'mail', d.v, d.idee ? { idee: d.idee } : {}); akt.nachrichtMit = (d) => nachricht(A.je[d.id], d.art, d.v);

/* ---------- Notizen, Aufgaben, Sonstiges am Kunden ---------- */
tippen.entwurf = (v, d) => { A.entwurf[d.id] = v; };
akt.baustein = (d) => { const alt = (A.entwurf[d.id] || '').trim(); A.entwurf[d.id] = alt ? `${alt.replace(/[.!?]?$/, '.')} ${d.t}` : d.t; const e = $(`[data-i=entwurf][data-id="${CSS.escape(d.id)}"]`); if (e) { e.value = A.entwurf[d.id]; if (!handy()) e.focus(); } };
akt.notiz = async (d) => { const t = (A.entwurf[d.id] || '').trim(); if (!t) return toast('Schreib zuerst eine Notiz.'); delete A.entwurf[d.id]; const e = $(`main [data-i=entwurf][data-id="${CSS.escape(d.id)}"]`); if (e) e.value = ''; tu(() => neuerEintrag(d.id, { typ: 'notiz', t }), 'Notiz gespeichert'); };
akt.eintragWeg = (d) => tu(() => ablegen('eintraege', d.id), 'Eintrag gelöscht');
akt.stern = (d) => { const l = A.je[d.id]; tu(() => setzeMeta(l.id, 'stern', !l.stern), l.stern ? 'Kein Favorit mehr' : 'Als Favorit markiert'); };
akt.hot = (d) => { const l = A.je[d.id]; tu(() => setzeMeta(l.id, 'hot', !l.hot), l.hot ? 'Nicht mehr heiß' : 'Als heißer Lead markiert'); };
akt.geantwortet = (d) => { const l = A.je[d.id], ts = Date.now(); tu(() => { setzeMeta(l.id, 'antwort', ts); neuerEintrag(l.id, { typ: 'antwort', ts, t: 'Hat geantwortet.' }); }, `${l.name} hat geantwortet`); akt.antwort(d); };
akt.nummerOk = (d) => tu(() => setzeMeta(d.id, 'falsch', null), 'Nummer gilt wieder');
akt.pause = (d) => { const l = A.je[d.id]; if (l.pauseBis) return tu(() => setzeMeta(l.id, 'pause', null), 'Pause beendet'); dialog({ titel: `${l.name} pausieren`, html: `<p>Bis dahin taucht der Kunde nicht in „Jetzt anrufen“ auf.</p><div class="chips">${[[7, '1 Woche'], [14, '2 Wochen'], [30, '1 Monat'], [90, '3 Monate']].map(([n, t]) => knopf(t, 'pauseBis', { d: { id: l.id, t: +abWerktag(plusTage(tagStart(), n)) } })).join('')}</div>${feld('d-p', 'Oder bis zu diesem Tag', '', { typ: 'date' })}`, fuss: knopf('Pausieren', 'pauseBis', { art: 'f', d: { id: l.id } }) }); };
akt.pauseBis = (d) => { const t = +d.t || +new Date($('#d-p').value + 'T00:00'); if (!(t > Date.now())) throw new Error('Wähl einen Tag in der Zukunft.'); schliessen(); tu(() => setzeMeta(d.id, 'pause', t), `Pausiert bis ${fmt.dj(t)}`); };
akt.status = (d) => statusDialog(A.je[d.id]);
export function statusDialog(l) {
  dialog({ titel: `Stufe für ${l.name}`, html: `<div class="chips">${M.STUFEN.map(([k, n]) => chip(n, 'stufeSetzen', l.stufe === k, { id: l.id, s: k })).join('')}</div><p class="mu">Anrufe und Termine setzen die Stufe auch von selbst weiter.</p>`, fuss: knopf('Pipeline bearbeiten', 'pBearbeiten', { icon: 'pencil' }) });
}
export const stufeSetzen = (l, s) => { if (l.stufe === s) return; tu(() => neuerEintrag(l.id, { typ: 'status', stufe: s }), `${l.name}: ${M.stufeName(s)}`); };
akt.stufeSetzen = (d) => { schliessen(); stufeSetzen(A.je[d.id], d.s); };
/* Sperrliste: keine Anrufe, keine Nachrichten, kein erneutes Übernehmen aus dem Scraper */
akt.sperre = async (d) => { const l = A.je[d.id]; if (!l.sperre && !(await frage('Nicht mehr kontaktieren?', `${l.name} kommt auf die Sperrliste. Anrufe und Nachrichten sind dann gesperrt, und der Scraper übernimmt die Firma nicht noch einmal.`, 'Sperren'))) return; tu(() => setzeMeta(l.id, 'sperre', l.sperre ? null : Date.now()), l.sperre ? 'Sperre aufgehoben' : 'Steht auf der Sperrliste'); };
/* Sequenz: mehrere Schritte nacheinander, Abschicken bleibt immer von Hand */
export function seqDialog(ids) {
  const X = A.s.sequenzen; if (!X.length) return geh('sequenzen'); A.sq = ids.filter((i) => A.je[i] && !M.zu(A.je[i])); if (!A.sq.length) return toast('Diese Kunden sind abgeschlossen oder gesperrt.');
  dialog({ titel: A.sq.length === 1 ? `Sequenz für ${A.je[A.sq[0]].name}` : `Sequenz für ${A.sq.length} Kunden`, fuss: knopf('Neue Sequenz', 'sqNeu', { icon: 'plus' }), html: `<div class="col g8">${X.map((x) => `<div class="row g8"><button class="vi f1" style="border:1px solid var(--ln)" data-a="seqStart" data-s="${esc(x.id)}"><span><b translate="no">${esc(x.name)}</b><br><span class="mu sm">${esc(x.schritte.map(([t, a]) => `Tag ${t}: ${M.AKTION[a]}`).join(', '))}</span></span></button>${knopf('', 'sqBearbeiten', { icon: 'pencil', titel: `${x.name} bearbeiten`, d: { s: x.id } })}</div>`).join('')}</div><p class="mu">Fällige Schritte stehen auf „Heute“ und unter „Anschreiben“. Sobald jemand antwortet, stoppt die Sequenz.</p>` });
}
akt.seqDialog = (d) => seqDialog([d.id]);
akt.seqStart = (d) => { const ids = A.sq; schliessen(); tu(() => ids.forEach((i) => setzeMeta(i, 'seq', { id: d.s, ts: Date.now(), n: 0 })), ids.length === 1 ? 'Sequenz läuft' : `Sequenz läuft für ${ids.length} Kunden`); };
akt.seqStopp = (d) => tu(() => setzeMeta(d.id, 'seq', null), 'Sequenz gestoppt');
akt.prio = (d) => { const l = A.je[d.id]; dialog({ titel: `Priorität für ${l.name}`, html: `<div class="chips">${Object.entries(M.PRIO).filter(([k]) => k !== 'pause').map(([k, t]) => chip(t, 'prioSetzen', l.triage.p === k, { id: l.id, p: k })).join('')}</div><p class="mu">Deine Wahl gilt 7 Tage oder bis zum nächsten Anruf.</p>`, fuss: l.triage.hand ? knopf('Wieder automatisch', 'prioSetzen', { d: { id: l.id, p: '' } }) : '' }); };
akt.prioSetzen = (d) => { schliessen(); tu(() => setzeMeta(d.id, 'prio', d.p ? { p: d.p, am: Date.now() } : null), d.p ? `Priorität: ${M.PRIO[d.p]}` : 'Priorität wieder automatisch'); };

/* nächster Schritt */
akt.wvErledigt = (d) => tu(() => setze('eintraege', { ...A.S.eintraege[d.e], fertig: Date.now() }), 'Erledigt');
akt.wv = (d) => { const l = A.je[d.id]; dialog({ titel: `Nächster Schritt für ${l.name}`, html: `<div class="chips">${zeitenFuer(l).map(([t, am]) => chip(t, 'wvZeit', false, { am })).join('')}</div>${feld('d-am', 'Zeitpunkt', lokalIso(l.rueckruf > Date.now() ? l.rueckruf : +abWerktag(plusTage(tagStart(), 1)) + 36e6), { typ: 'datetime-local' })}${feld('d-t', 'Was ist zu tun?', '', { ph: 'Zum Beispiel: Angebot nachfragen' })}`, fuss: knopf('Speichern', 'wvSpeichern', { art: 'f', d: { id: l.id } }) }); };
akt.wvZeit = (d) => { $('#d-am').value = lokalIso(+d.am); };
akt.wvSpeichern = (d) => { const am = zeitAus('#d-am'), t = $('#d-t').value.trim(); schliessen(); tu(() => neuerEintrag(d.id, { typ: 'wv', am, t }), `Nächster Schritt: ${wann(am)}`, { knopf: inKal(d.id) }); };
akt.termin = (d) => terminDialog(A.je[d.id]);
akt.terminWar = (d) => { const l = A.je[d.id]; dialog({ titel: `Wie lief der Termin mit ${l.name}?`, html: `<p class="mu">Termin ${esc(wann(l.termin))}</p>${notizFeld(l)}<div class="col g8">${knopf('Hat stattgefunden', 'terminErg', { icon: 'check', art: 'f', d: { id: l.id, r: 'ok' } })}${knopf('Kunde war nicht da', 'terminErg', { icon: 'user-x', d: { id: l.id, r: 'weg' } })}${knopf('Neuer Termin', 'termin', { icon: 'calendar', d: { id: l.id } })}</div>` }); };
akt.terminErg = (d) => { const l = A.je[d.id], e = terminEintrag(l), t = (A.entwurf[l.id] || '').trim(); delete A.entwurf[l.id]; schliessen(); tu(() => { if (e) setze('eintraege', { ...e, fertig: Date.now() }); neuerEintrag(l.id, { typ: 'notiz', t: `${d.r === 'ok' ? 'Termin hat stattgefunden.' : 'Termin verpasst, Kunde war nicht da.'}${t ? ' ' + t : ''}` }); }, d.r === 'ok' ? 'Termin abgehakt' : 'Als verpasst gemerkt'); if (d.r === 'weg' && (l.wa || l.mail)) nachricht(A.je[l.id], l.wa ? 'wa' : 'mail', l.wa ? 'wa_verpasst' : 'verpasst'); };
/* Texte zum Weitergeben */
export function uebergabe(l) { return [`Firma: ${l.name}`, l.person && `Ansprechpartner: ${l.person}`, `Stufe: ${l.status}`, l.tel && `Telefon: ${telSchoen(l.tel)}`, l.mail && `E-Mail: ${l.mail}`, l.web && `Website: ${l.web}`, l.leistung && `Leistung: ${l.leistung}`, l.wert && `Deal-Wert: ${euro(l.wert)}`, l.termin && `Termin: ${ohneAm(terminText(l.termin))}`, l.rueckruf && `Rückruf: ${ohneAm(terminText(l.rueckruf))}`, l.entscheider && `Entscheidet mit: ${l.entscheider}`, '', 'Zuletzt:', ...l.eintraege.slice(0, 8).map((e) => `${fmt.d(e.ts)} ${M.eintragText(e)}`)].filter((x) => x !== false && x !== '' && x != null).map(ue).join('\n'); }
akt.uebergabe = (d) => kopieren(uebergabe(A.je[d.id]), 'Übergabe kopiert');
akt.kopie = (d) => kopieren(d.t, d.m || 'Kopiert');
