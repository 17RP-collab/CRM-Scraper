/* Start der App */
import * as M from './kern/modell.js';
import { suche } from './kern/suche.js';
import { fremd } from './kern/team.js';
import { gleicherTag, wann, fmt, tagStart, plusTage, istFrei, tagKey } from './kern/zeit.js';
import { ohneAntwort } from './kern/statistik.js';
import * as Sp from './speicher.js';
import { spracheLaden, ue } from './sprache.js';
import * as G from './google.js';
import * as Ab from './abgleich.js';
import { A, INNEN, $, esc, I, knopf, feld, kopf, seiten, akt, tippen, formular, haken, ger, aussehen, ausAdresse, zeichne, neu, rechne, geh, dialog, schliessen, toast, lauschen, rahmenTeile, zeitText, nurSichern, sichernJetzt, gerSetzen, THEMEN } from './ui/app.js';
import { kalenderHolen, rueckrufeKalender } from './ui/aktionen.js';
import { teamAbgleich, teamBald, teamNeu, teamWeiter } from './ui/s-team.js';
import { sichernOrdner } from './ui/s-einstellungen.js';
import './ui/s-heute.js';
import { takt } from './ui/s-anrufen.js';
import { antwortenHolen } from './antworten.js';
import { alsApp, installHilfe } from './ui/installieren.js';
import { istHandy, koppelStart } from './ui/s-koppeln.js';
import { trefferSichern, ausAddon, scraperStart, scLaeuft, vonSelbst } from './scraper.js';
import { aufgabeNeu } from './ui/s-aufgaben.js'; import { melden } from './ui/s-kalender.js'; import './ui/s-nach.js'; import './ui/s-formular.js'; import './ui/s-felder.js'; import './ui/s-kunden.js'; import './ui/s-import.js'; import './ui/s-kunde.js'; import './ui/s-pipeline.js'; import './ui/s-sequenzen.js'; import './ui/s-termine.js'; import './ui/s-vorlagen.js'; import './ui/s-bibliothek.js'; import './ui/s-anschreiben.js'; import './ui/s-ads.js'; import './ui/s-scrapen.js'; import './ui/s-stellen.js'; import './ui/s-auswertung.js'; import './ui/s-belege.js'; import './ui/s-zahlung.js'; import { aboLauf } from './ui/s-abo.js'; import './ui/s-projekte.js'; import './ui/s-rechte.js'; import { wolkeStart, bald as wolkeBald } from './ui/s-wolke.js'; import './ui/s-einstellungen.js'; import { korbAufraeumen, korbZahl } from './ui/s-papierkorb.js';

/* ---------- Rahmen ---------- */
const NAV = [['scrapen', 'map-pin', 'Scrapen'], ['stellen', 'building-2', 'Stellen'], ['heute', 'house', 'Heute'], ['triage', 'list-checks', 'Triage'], ['anrufen', 'phone', 'Anrufen'], ['kunden', 'users', 'Kunden'], ['team', 'forward', 'Team'], ['pipeline', 'columns-3', 'Pipeline'], ['termine', 'calendar', 'Termine'], ['aufgaben', 'check-check', 'Aufgaben'], ['vorlagen', 'file-text', 'Vorlagen'], ['anschreiben', 'send', 'Anschreiben'], ['sequenzen', 'repeat', 'Sequenzen'], ['ads', 'megaphone', 'Ads'], ['projekte', 'folder', 'Kunden-Projekte'], ['belege', 'receipt', 'Rechnungen'], ['auswertung', 'chart-no-axes-column', 'Auswertung']];
const nav = () => NAV.filter(([k]) => !A.s.aus[k] || !['team', 'triage', 'pipeline', 'anschreiben', 'sequenzen', 'ads', 'projekte', 'belege', 'auswertung'].includes(k));
const zahl = (k) => { const n = { triage: () => A.L.filter((l) => l.triage.p === 'jetzt').length, anrufen: () => M.anrufListe(A.L).length, kunden: () => A.L.filter((l) => !M.zu(l) && !fremd(l)).length, team: teamNeu, termine: () => A.L.filter((l) => l.termin && gleicherTag(l.termin, Date.now())).length, aufgaben: () => M.offeneAufgaben(A.S).filter((a) => a.am && a.am < +plusTage(tagStart(), 1)).length }[k]; return (n && n()) || ''; };
const aktiv = (k) => A.seite === k || (k === 'kunden' && ['kunde', 'kundendaten', 'doppelt'].includes(A.seite)) || (k === 'projekte' && A.seite === 'projekt');
const link = (k, i, t, n = '') => `<a class="nav" href="#/${k}"${aktiv(k) ? ' aria-current="page"' : ''}>${I(i)}${t}${n ? `<b>${n}</b>` : ''}</a>`;
const verbKnopf = () => `<button class="row" data-a="${istHandy() ? 'koppelnDialog' : 'handyVerbinden'}">${I('smartphone', 18)}<span>${istHandy() ? 'Mit dem Computer verbinden' : 'Handy verbinden'}</span></button>`;
const instKnopf = () => (alsApp() ? '' : `<div style="padding:0 0 8px"><button class="btn" data-a="installieren" style="width:100%;background:var(--sf);border:1px solid var(--ln);justify-content:center">${I('download', 18)}Als App installieren</button></div>`);
rahmenTeile.seite = () => {
  const h = Object.values(Sp.lokal.get('andere', {})).sort((a, b) => b.ts - a.ts)[0], g = G.konf(), th = ger().thema;
  return `<div class="brand">CRM Scraper</div>${nav().map(([k, i, t]) => link(k, i, t, zahl(k))).join('')}<div class="sync">${instKnopf()}${A.uebung ? `<button class="row warn" data-a="uebungAus">${I('play', 18)}<span>Übungsmodus beenden</span></button>` : ''}<div class="row ${A.addon ? '' : 'warn'}">${I(A.addon ? 'circle-check' : 'circle-help', 18)}<span>${A.addon ? 'Add-on verbunden' : 'Add-on fehlt'}</span></div><button class="row" data-a="thema" title="Hell, dunkel oder wie das System">${I(th === 'dunkel' ? 'moon' : th === 'auto' ? 'monitor' : 'sun', 18)}<span>Design: ${THEMEN.find(([k]) => k === th)[1]}</span></button>${g.drive ? (G.bereit('drive') ? `${h ? `<button class="row" data-a="jetztAbgleichen" title="Jetzt abgleichen">${I('smartphone', 18)}<span>${A.sync ? 'Abgleich läuft' : `${esc(h.name)}: ${zeitText(h.ts)}`}</span></button>` : verbKnopf()}` : `<button class="row warn" data-a="gVerbinden">${I('triangle-alert', 18)}<span>Google neu verbinden</span></button>`) : h ? `<div class="row">${I('smartphone', 18)}<span>${esc(h.name)}: ${zeitText(h.ts)}</span></div>` : verbKnopf()}${link('einstellungen', 'settings', 'Einstellungen')}</div>`;
};
rahmenTeile.unten = () => [['heute', 'house', 'Heute'], ['anrufen', 'phone', 'Anrufen'], ['kunden', 'users', 'Kunden'], ['termine', 'calendar', 'Termine'], ['mehrseite', 'menu', 'Mehr']].map(([k, i, t]) => `<a href="#/${k}"${aktiv(k) || (k === 'mehrseite' && !['heute', 'anrufen', 'kunden', 'kunde', 'kundendaten', 'termine'].includes(A.seite)) ? ' aria-current="page"' : ''}>${I(i, 23)}${t}</a>`).join('');
seiten.mehrseite = { titel: () => 'Mehr', html: () => { const g = G.konf(); return `<div class="seite">${kopf('Mehr')}${A.uebung ? `<div class="banner"><span>Übungsmodus: Nichts wird gespeichert.</span>${knopf('Beenden', 'uebungAus', { art: 'k' })}</div>` : ''}<section class="card" style="padding:8px">${nav().filter(([k]) => !['heute', 'anrufen', 'kunden', 'termine'].includes(k)).map(([k, i, t]) => link(k, i, t, zahl(k))).join('')}${link('papierkorb', 'trash-2', 'Papierkorb', korbZahl() || '')}${link('einstellungen', 'settings', 'Einstellungen')}${alsApp() ? '' : `<button class="nav" data-a="installieren" style="width:100%;border:0;background:none;text-align:left">${I('download')}Als App installieren</button>`}</section>${g.drive ? `<section class="card pad col g8"><span>Letzter Abgleich: ${zeitText(Sp.lokal.get('driveTs')) || 'noch nie'}</span>${G.bereit('drive') ? knopf(A.sync ? 'Abgleich läuft' : 'Jetzt abgleichen', 'jetztAbgleichen', { icon: 'refresh-cw', aus: A.sync }) : knopf('Mit Google verbinden', 'gVerbinden', { icon: 'refresh-cw', art: 'f' })}</section>` : INNEN ? '' : `<section class="card" style="padding:8px"><button class="nav" data-a="${istHandy() ? 'koppelnDialog' : 'handyVerbinden'}" style="width:100%;border:0;background:none;text-align:left">${I('smartphone')}${istHandy() ? 'Mit dem Computer verbinden' : 'Handy verbinden'}</button></section>`}</div>`; } };

/* ---------- Abgleich ---------- */
let st = 0;
haken.geaendert = () => { teamBald(); wolkeBald(); clearTimeout(st); st = setTimeout(() => abgleichen(), 6000); clearTimeout(et); et = setTimeout(() => { erinnerungen(); rueckrufeKalender(); }, 1500); };
export async function abgleichen(laut) {
  if (laut && A.uebung) return toast('Beende zuerst den Übungsmodus.');
  if (A.uebung || !A.S || !G.an('drive') || !G.bereit('drive') || A.sync) return; if (!navigator.onLine) { if (laut) toast('Kein Internet. Der Abgleich läuft, sobald du wieder online bist.'); return; }
  A.sync = true; if (laut) zeichne(); const g = A.geaendert; A.geaendert = false;
  try { await sichernJetzt(); const r = await Ab.drive(A.S, g, !A.s.aus.sicherung7); if (r.neu) { await nurSichern(...M.SAMMLUNGEN); rechne(); aboLauf(); wolkeBald(); erinnerungen(); rueckrufeKalender(); } if (!A.geaendert) Sp.lokal.set('geaendert', null); if (r.fremd) toast('Ein anderes Gerät nutzt einen anderen Schlüssel. Bitte neu koppeln.', [], 8000); else if (laut) toast(r.neu ? 'Abgeglichen, es gab Neues.' : 'Abgeglichen'); } catch (e) { A.geaendert = A.geaendert || g; if (laut || !['netz', 'login'].includes(e.code)) toast(e.message, [], 6000); } finally { A.sync = false; if (!$('#dlg').open) zeichne(); }
}
haken.abgleichen = () => abgleichen(); akt.jetztAbgleichen = () => abgleichen(true);

/* ---------- Add-on ---------- */
const senden = (o) => window.postMessage({ lcc: 'app', ...o }, location.origin);
addEventListener('message', (e) => {
  if (e.source !== window || e.origin !== location.origin || !e.data || e.data.lcc !== 'addon') return; const d = e.data;
  if (d.art === 'hallo') { const neuDa = !A.addon, w = !!d.web; A.addon = String(d.version || '1').slice(0, 12); if (A.S) { if (!d.antwort) senden({ art: 'bereit' }); if (neuDa || w !== A.addonWeb) { A.addonWeb = w; if (!$('#dlg').open) zeichne(); if (neuDa) { erinnerungen(); vonSelbst(); } } } A.addonWeb = w; return; }
  if (A.S && !A.uebung) ausAddon(d);
});
akt.thema = () => { const i = THEMEN.findIndex(([k]) => k === ger().thema); gerSetzen({ thema: THEMEN[(i + 1) % THEMEN.length][0] }); zeichne(); };
let et = 0;
function erinnerungen() { if (!A.addon || A.uebung) return; const now = Date.now(), L = []; for (const l of A.L) { if (l.termin > now) L.push({ id: 't' + l.id, ts: l.termin - 15 * 6e4, titel: ue(`Termin um ${wann(l.termin).split(' ').pop()} Uhr`), text: l.name }); if (l.rueckruf > now) L.push({ id: 'r' + l.id, ts: l.rueckruf, titel: ue('Rückruf fällig'), text: l.name }); } senden({ art: 'erinnerungen', sprache: ger().sprache === 'en' ? 'en' : 'de', liste: L.filter((x) => x.ts > now && x.ts < now + 14 * 864e5).slice(0, 100), morgen: A.s.aus.morgen ? null : morgenMeldung(now) }); }
/* Überblick für die nächsten Tage, nur Zahlen und Uhrzeiten, keine Namen. Das Add-on zeigt ihn morgens, auch wenn die App zu ist. */
function morgenMeldung(now) {
  const still = A.s.aus.antwort ? 0 : ohneAntwort(A.L, A.s.antwortTage).length, tage = {}, z = (n, e, m) => (n ? `${n} ${n === 1 ? e : m}` : '');
  for (let i = 0; i < 8; i++) { const d = plusTage(tagStart(now), i); if (istFrei(d)) continue; const te = A.L.filter((l) => l.termin && gleicherTag(l.termin, d)).sort((a, b) => a.termin - b.termin), rr = A.L.filter((l) => l.rueckruf && (gleicherTag(l.rueckruf, d) || (l.rueckruf < +d))).length, au = M.offeneAufgaben(A.S).filter((a) => a.am && (gleicherTag(a.am, d) || a.am < +d)).length, neu_ = A.L.filter((l) => l.stufe === 'neu' && !l.versuche && l.tel).length;
    tage[tagKey(d)] = [te.length && `${z(te.length, 'Termin', 'Termine')}, ${te.length === 1 ? '' : 'der erste '}um ${fmt.t(te[0].termin)} Uhr`, z(rr, 'Rückruf', 'Rückrufe'), z(au, 'Aufgabe', 'Aufgaben'), z(neu_, 'neuer Kunde ohne Anruf', 'neue Kunden ohne Anruf'), still && `${still} ohne Antwort auf deine Nachricht`].filter(Boolean).map(ue).join('. ') || ue('Keine Termine und keine Rückrufe.'); }
  return { um: /^\d\d:\d\d$/.test(A.s.morgenUm) ? A.s.morgenUm : '08:30', tage };
}

/* ---------- Befehls-Suche und Tasten ---------- */
const BEF = () => [...nav().map(([k, i, t]) => [t, i, () => geh(k)]), ['Einstellungen', 'settings', () => geh('einstellungen')], ['Alle der Reihe nach anrufen', 'play', () => akt.laufStart({})], ['Neuer Termin', 'calendar', () => akt.terminNeu()], ['Neue Aufgabe', 'plus', () => akt.aufgabe({})], ['Neue Sequenz', 'repeat', () => akt.sqNeu()], ['Pipeline bearbeiten', 'columns-3', () => akt.pBearbeiten({})], ['Neuer Kunde', 'plus', () => akt.kundeNeu()], ...(A.s.aus.projekte ? [] : [['Neues Projekt', 'folder', () => akt.projektNeu({})]]), ...(A.s.aus.belege ? [] : [['Neue Rechnung', 'receipt', () => akt.belegNeu({ art: 'rechnung' })]]), ['Heute fertig?', 'circle-check', () => akt.heuteFertig()], ['Sicherung laden', 'download', () => akt.sichern()], ['Selbsttest', 'circle-check', () => akt.selbsttest()], ['Tour starten', 'compass', () => akt.tour()], ['Tasten', 'keyboard', () => akt.tasten()]];
let tr = [], ti = 0;
function befehle() { dialog({ titel: 'Suchen', html: `<label class="feld"><span class="sr">Kunde oder Befehl</span><input id="bq" type="text" data-i="befehl" placeholder="Kunde oder Befehl" autofocus autocomplete="off"></label><div id="bl" role="listbox"></div>` }); befListe(''); }
function befListe(q) { const f = q.trim().toLowerCase(); tr = [...(f ? suche(A.L, q).slice(0, 7).map((l) => [l.name, 'users', () => geh('kunde', l.id), l.ort]) : []), ...BEF().filter((b) => !f || b[0].toLowerCase().includes(f))].slice(0, 12); ti = 0; befZeichne(); }
const befZeichne = () => { $('#bl').innerHTML = tr.map((b, i) => `<button class="vi" role="option" data-a="befehl" data-n="${i}"${i === ti ? ' aria-current="true"' : ''}><span class="row g8">${I(b[1], 18)}${esc(b[0])}</span><span class="mu sm">${esc(b[3] || '')}</span></button>`).join('') || '<p class="mu">Nichts gefunden.</p>'; };
tippen.befehl = befListe; akt.befehl = (d) => { const f = tr[+d.n]; schliessen(); if (f) f[2](); };
akt.tasten = () => dialog({ titel: 'Tasten', html: [['⌘ K', 'Kunde oder Befehl suchen'], ['/', 'Kunden suchen'], ['1 bis 5', 'Ergebnis im Anruf-Modus'], ['A', 'Anrufen'], ['W', 'WhatsApp'], ['N', 'Ins Notizfeld'], ['Esc', 'Notizfeld verlassen, Fenster schließen'], ['→', 'Kunden überspringen'], ['L', 'Leitfaden'], ['?', 'Diese Hilfe']].map((k) => `<div class="kv"><kbd>${k[0]}</kbd><b style="font-weight:500">${k[1]}</b></div>`).join('') });
document.addEventListener('keydown', (e) => {
  if (!A.S) return; if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); return befehle(); }
  if ($('#bq')) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); ti = (ti + (e.key === 'ArrowDown' ? 1 : tr.length - 1)) % (tr.length || 1); befZeichne(); } else if (e.key === 'Enter') { e.preventDefault(); akt.befehl({ n: ti }); } return; }
  const feldAktiv = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName); if (e.key === 'Escape' && feldAktiv && !$('#dlg').open) return document.activeElement.blur();
  if (feldAktiv || $('#dlg').open || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  if (e.key === '?') return akt.tasten(); if (e.key === '/') { e.preventDefault(); return geh('kunden', 'suche'); }
  const l = A.seite === 'anrufen' && A.lauf && A.je[A.lauf.ids[A.lauf.i]] || (A.seite === 'kunde' && A.je[A.teil]); if (!l) return; const k = e.key.toLowerCase(), d = { id: l.id };
  if (A.seite === 'anrufen') { if (/^[1-5]$/.test(k)) return akt.erg({ ...d, r: ['ne', 'er', 'te', 'rr', 'ki'][k - 1] }); if (k === 'arrowright') return akt.laufWeiter(); }
  if (k === 'n') { e.preventDefault(); $('#notiz') && $('#notiz').focus(); } else if (k === 'a') akt.ruf(d); else if (k === 'w' && l.wa) akt.wa(d); else if (k === 'l') akt.leitfaden(d);
});

/* ---------- PIN-Sperre ---------- */
let fehl = 0, zuletzt = Date.now();
function sperrbild() { $('#app').hidden = true; $('#sperre').hidden = false; $('#sperre').innerHTML = `<form data-f="pin"><h1>CRM Scraper</h1>${feld('pin', 'Deine PIN oder dein Passwort', '', { typ: 'password', ac: 'current-password' })}<button class="btn f">Öffnen</button><button type="button" class="btn" id="biok" data-a="bioAuf" hidden>${I('fingerprint', 18)}Mit Fingerabdruck oder Gesicht</button><p id="pinf" class="rot" role="alert"></p><button type="button" class="link" data-a="pinVergessen">Vergessen?</button></form>`; $('#pin').focus(); Sp.bioDa().then((da) => { const b = $('#biok'); if (da && b) b.hidden = false; }); }
/* Nur auf Klick: Safari verlangt das, und niemand erschrickt vor einem Fenster */
akt.bioAuf = async (d, el) => { if (el.disabled) return; el.disabled = true; try { await Sp.bioEntsperren(); } catch (e) { el.disabled = false; $('#pinf').textContent = ue(e.message); return; } $('#sperre').hidden = true; $('#sperre').innerHTML = ''; return los(); };
formular.pin = async (f) => { const b = $('button', f), v = $('#pin').value; if (!v || b.disabled) return; b.disabled = true; b.textContent = 'Prüfe …'; const ok = await Sp.entsperren(v); if (ok) { $('#sperre').hidden = true; $('#sperre').innerHTML = ''; return los(); } fehl++; await new Promise((r) => setTimeout(r, Math.min(30, 2 ** Math.max(0, fehl - 3)) * 1000)); b.disabled = false; b.textContent = 'Öffnen'; $('#pinf').textContent = 'Das stimmt nicht. Versuch es noch einmal.'; $('#pin').value = ''; $('#pin').focus(); };
akt.pinVergessen = () => dialog({ titel: 'PIN oder Passwort vergessen', html: '<p>Ohne PIN oder Passwort lassen sich die Daten auf diesem Gerät nicht öffnen. Du kannst sie löschen und neu anfangen. Mit einer Sicherung oder dem Abgleich vom anderen Gerät kommt alles zurück.</p>', fuss: knopf('Alles löschen und neu anfangen', 'allesWeg', { art: 'r' }) });
formular.aufgabeNeu = (f) => aufgabeNeu(f.dataset.id);
akt.sperren = async () => { await entwurfSichern(); await sichernJetzt(); await trefferSichern(); location.reload(); };
['pointerdown', 'keydown'].forEach((x) => addEventListener(x, () => { zuletzt = Date.now(); }, { passive: true }));
const sperrePruefen = () => { if (A.S && Sp.lokal.get('pin') && Date.now() - zuletzt > ger().sperre * 6e4 && !(A.lauf && A.lauf.start && Date.now() - A.lauf.start < 36e5) && !scLaeuft()) akt.sperren(); };

/* angefangene Notizen überleben Neuladen und Sperren */
let ent = '{}'; async function entwurfSichern() { if (A.uebung || !A.S) return; const j = JSON.stringify(A.entwurf); if (j !== ent) { ent = j; await Sp.geheim.set('entwurf', A.entwurf); } }

/* Beim Zurückkommen die Google-Anmeldung von selbst erneuern, wenn gerade nichts offen ist. Mit PIN passiert das beim nächsten Öffnen vor der PIN. */
function wiederVerbinden() {
  if (!A.S || A.uebung || A.lauf || scLaeuft() || Sp.lokal.get('pin') || $('#dlg').open || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || !G.stillMoeglich()) return false;
  (async () => { await entwurfSichern(); await sichernJetzt(); sessionStorage.setItem('lcc.weg', location.hash); G.anmelden(true); })(); return true;
}

/* ---------- Start ---------- */
let tk = 0;
/* Nach der Dateiauswahl fürs Team fehlt noch die normale Anmeldung */
function googleWeiter() { const t = sessionStorage.getItem('lcc.teamNach'); if (!t) return false; sessionStorage.removeItem('lcc.teamNach'); if (A.meldung || (G.bereit('datei') && !G.noetig())) return false; sessionStorage.setItem('lcc.weg', '#/team/' + encodeURIComponent(t)); return G.anmelden(); }
async function los() {
  const S = await Sp.laden(); A.entwurf = (await Sp.geheim.get('entwurf').catch(() => null)) || {}; A.S = S; /* erst setzen, wenn gleich danach gerechnet wird */ ent = JSON.stringify(A.entwurf); A.geaendert = !!Sp.lokal.get('geaendert'); rechne(); $('#app').hidden = false; ausAdresse();
  if (A.meldung) toast(A.meldung, [], 8000); if (A.koppelCode) akt.koppelnDialog(); else if (A.teamCode) akt.teamCode(); else if (A.instZeigen) installHilfe(); A.instZeigen = false;
  senden({ art: 'bereit' }); G.kontoMerken(); if (googleWeiter()) return; koppelStart().then((offen) => { if (!offen) abgleichen(); }, (e) => toast(e.message, [], 8000)); teamWeiter(); teamAbgleich(); antwortenHolen(); setInterval(() => { if (!document.hidden || ger().melden) antwortenHolen(); }, 3e5); sichernOrdner(); kalenderHolen(); rueckrufeKalender(); erinnerungen(); korbAufraeumen(); setInterval(korbAufraeumen, 36e5); aboLauf(); setInterval(aboLauf, 36e5); wolkeStart(); melden(); setInterval(melden, 3e4); scraperStart(senden); setInterval(takt, 1000); setInterval(() => { entwurfSichern(); sperrePruefen(); }, 5000); setInterval(() => { if (!document.hidden && (A.seite === 'kunde' && (A.je[A.teil] || {}).team || ++tk % 2 === 0)) teamAbgleich(); }, 1e4); setInterval(() => { if (!document.hidden) { sichernOrdner(); abgleichen(); if (!A.lauf && !scLaeuft() && !$('#dlg').open && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) neu(); } }, 18e4);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { entwurfSichern(); if (A.geaendert) abgleichen(); } else { sperrePruefen(); if (!wiederVerbinden()) { abgleichen(); teamAbgleich(); antwortenHolen(); } } }); addEventListener('online', () => abgleichen());
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch { /* freiwillig */ }
}
/* Koppel-Link geöffnet, während die App schon läuft */
/* Das Add-on öffnet diese Adresse, damit der Knopf zum Installieren gleich da ist */
const INST = '#/installieren', instWeg = () => history.replaceState(null, '', location.pathname);
addEventListener('hashchange', () => { if (location.hash === INST) { instWeg(); if (A.S) setTimeout(() => { ausAdresse(); installHilfe(); }); return; } if (location.hash.startsWith('#einladung=')) { A.wolkeCode = location.hash.slice(11); history.replaceState(null, '', location.pathname + '#/projekte'); if (A.S) setTimeout(() => { ausAdresse(); akt.wEinloesen(); }); return; } if (location.hash.startsWith('#team=')) { A.teamCode = location.hash.slice(6); history.replaceState(null, '', location.pathname + '#/team'); if (A.S) setTimeout(() => { ausAdresse(); akt.teamCode(); }); return; } if (!location.hash.startsWith('#koppeln=')) return; A.koppelCode = location.hash.slice(9); history.replaceState(null, '', location.pathname + '#/einstellungen'); if (A.S) setTimeout(() => { ausAdresse(); akt.koppelnDialog(); }); });
async function start() {
  await spracheLaden(ger().sprache === 'en').catch(() => {}); aussehen(); lauschen(); if (location.hash === INST) { instWeg(); A.instZeigen = true; } const h = location.hash;
  if (h.startsWith('#koppeln=')) { A.koppelCode = h.slice(9); history.replaceState(null, '', location.pathname + '#/einstellungen'); }
  else if (h.startsWith('#einladung=')) { A.wolkeCode = h.slice(11); history.replaceState(null, '', location.pathname + '#/projekte'); }
  else if (h.startsWith('#team=')) { A.teamCode = h.slice(6); history.replaceState(null, '', location.pathname + '#/team'); }
  else { const m = G.rueckkehr(/[?&]state=/.test(location.search) ? location.search : h); if (m !== null) { A.meldung = m; history.replaceState(null, '', location.pathname + (sessionStorage.getItem('lcc.weg') || '')); } else if (G.stillMoeglich(true)) { sessionStorage.setItem('lcc.weg', h); if (G.anmelden(true)) return; } }
  if (!INNEN && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then((r) => { r.update().catch(() => {}); }).catch(() => {});
  try { (await Sp.start()) === 'gesperrt' ? sperrbild() : await los(); } catch (e) { console.error(e); $('#app').hidden = true; $('#sperre').hidden = false; $('#sperre').innerHTML = `<div class="col g14" style="max-width:420px"><h1>Die App startet nicht</h1><p>Der Speicher des Browsers lässt sich nicht öffnen. Im privaten Fenster geht das nicht. Schließ andere Fenster vom CRM Scraper und lade neu.</p><p class="mu sm">${esc(e.message || e)}</p>${knopf('Neu laden', 'neuLaden', { art: 'f' })}</div>`; }
}
start();
