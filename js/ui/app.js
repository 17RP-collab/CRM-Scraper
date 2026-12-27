/* Grundgerüst der Oberfläche: Zustand, Zeichnen, Dialoge, Meldungen, Speichern */
import * as M from '../kern/modell.js';
import { vorlagenSprache } from '../kern/texte.js';
import { uebersetze } from '../sprache.js';
import { fmt, sprache } from '../kern/zeit.js';
import { ICONS } from '../icons.js';
import { grab } from '../kern/papier.js';
import { scoreSetzen } from '../kern/treffer.js';
import { eigeneSetzen } from '../kern/formular.js';
import * as Sp from '../speicher.js';
export const VERSION = '3.4.0';
/* Läuft die App im Add-on selbst? Dann gibt es keine Anmeldung bei Google, weil Google dorthin nicht zurückleitet. */
export const INNEN = location.protocol === 'chrome-extension:';
export const A = { S: null, s: null, L: [], je: {}, uebung: false, seite: 'heute', teil: '', entwurf: {}, wahl: new Set(), filter: {}, offen: {}, addon: null, addonWeb: false, fehler: '', gkal: [], lauf: null, geaendert: false };
export const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const I = (n, g = 20) => `<svg aria-hidden="true" width="${g}" height="${g}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ''}</svg>`;
const daten = (d) => Object.entries(d || {}).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
/* knopf(Text, Aktion, {icon, art:'f'|'k'|'r', d:{...}, titel}) */
export const knopf = (text, a, o = {}) => `<button type="button" class="btn ${o.art || ''} ${text ? '' : 'i'}" data-a="${a}"${daten(o.d)}${o.id ? ` id="${o.id}"` : ''}${o.titel || !text ? ` title="${esc(o.titel || '')}" aria-label="${esc(o.titel || text)}"` : ''}${o.aus ? ' disabled' : ''}>${o.icon ? I(o.icon, o.g || 18) : ''}${esc(text)}</button>`;
export const chip = (text, a, an, d, n) => `<button type="button" class="chip" data-a="${a}"${daten(d)} aria-pressed="${!!an}">${esc(text)}${n == null ? '' : `<b>${n}</b>`}</button>`;
export const feld = (id, text, wert = '', o = {}) => `<label class="feld"><span>${esc(text)}</span>${o.zeilen ? `<textarea id="${esc(id)}" rows="${o.zeilen}" placeholder="${esc(o.ph || '')}"${daten(o.d)}>${esc(wert)}</textarea>` : `<input id="${esc(id)}" type="${o.typ || 'text'}" value="${esc(wert)}" placeholder="${esc(o.ph || '')}"${o.modus ? ` inputmode="${o.modus}"` : ''}${o.min != null ? ` min="${o.min}"` : ''}${o.max != null ? ` max="${o.max}"` : ''}${o.schritt ? ` step="${o.schritt}"` : ''}${o.ac ? ` autocomplete="${o.ac}"` : ' autocomplete="off"'}${daten(o.d)}>`}${o.hilfe ? `<small>${esc(o.hilfe)}</small>` : ''}</label>`;
export const wahl = (id, text, liste, wert, o = {}) => `<label class="feld"><span class="${o.still ? 'sr' : ''}">${esc(text)}</span><select id="${esc(id)}"${daten(o.d)}>${liste.map((x) => (Array.isArray(x) && Array.isArray(x[1]) ? `<optgroup label="${esc(x[0])}">${x[1].map((y) => opt(y, wert)).join('')}</optgroup>` : opt(x, wert))).join('')}</select>${o.hilfe ? `<small>${esc(o.hilfe)}</small>` : ''}</label>`;
const opt = (x, wert) => { const [k, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(k)}"${String(k) === String(wert) ? ' selected' : ''}>${esc(t)}</option>`; };
export const schalter = (text, hilfe, an, c, d) => `<label class="schalt"><span><b>${esc(text)}</b>${hilfe ? `<br><span class="mu sm">${esc(hilfe)}</span>` : ''}</span><input type="checkbox" data-c="${c}"${daten(d)}${an ? ' checked' : ''}></label>`;
export const euro = (n) => `${Math.round(n).toLocaleString(sprache.ort)} €`;
export const mehrz = (n, e, m) => `${typeof n === 'number' ? n : esc(n)} ${n === 1 ? e : m}`;

/* ---------- Einstellungen nur für dieses Gerät ---------- */
export const handy = () => matchMedia('(max-width:860px)').matches;
const GER = { anruf: 'tel', wa: 'normal', gross: false, thema: 'hell', farbe: 'petrol', start: 'heute', diktat: false, autowahl: false, fokus: false, sperre: 15, sprache: 'de', diktatAus: false, diktatOk: false, diktatSprache: '', melden: false };
export const FARBEN = [['petrol', 'Petrol, wie bisher'], ['blau', 'Blau'], ['violett', 'Violett'], ['graphit', 'Graphit']], THEMEN = [['hell', 'Hell'], ['dunkel', 'Dunkel'], ['auto', 'System']];
export const ger = () => ({ ...GER, ...Sp.lokal.get('ger', {}) });
export const gerSetzen = (o) => { Sp.lokal.set('ger', { ...ger(), ...o }); aussehen(); };
export function aussehen() { const g = ger(), d = g.thema === 'dunkel' || (g.thema === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches); document.documentElement.className = `${d ? 'dark' : ''} ${g.gross ? 'gross' : ''} ${FARBEN.some(([k]) => k === g.farbe) ? 'f-' + g.farbe : ''}`; const m = $('meta[name=theme-color]'); if (m) m.content = d ? '#1A2321' : '#ffffff'; }
export const an = (f) => !A.s.aus[f];

/* ---------- Daten ändern ---------- */
const offenS = new Set(); let timer = 0, sicherung = Promise.resolve(); export const haken = { geaendert: () => {} };
export function rechne() { A.s = M.einstellungen(A.S); M.stufenSetzen(A.s.stufen); eigeneSetzen(A.s.eigeneFelder); scoreSetzen(A.s.scoreG); vorlagenSprache(A.s.sprache === 'en'); A.L = M.baueLeads(A.S, A.s); A.je = Object.fromEntries(A.L.map((l) => [l.id, l])); }
export function schmutzig(...s) {
  s.forEach((x) => offenS.add(x)); if (A.uebung) { offenS.clear(); return; }
  A.geaendert = true; Sp.lokal.set('geaendert', 1); clearTimeout(timer); timer = setTimeout(sichernJetzt, 60); haken.geaendert();
}
/* Übernommenes vom anderen Gerät: speichern, aber nicht als eigene Änderung zählen */
export const nurSichern = (...s) => { s.forEach((x) => offenS.add(x)); return sichernJetzt(); };
export function sichernJetzt() {
  clearTimeout(timer); if (!offenS.size || A.uebung) return sicherung;
  const w = [...offenS]; offenS.clear();
  sicherung = sicherung.then(() => Sp.sichern(A.S, w)).then(() => { kanal && kanal.postMessage('neu'); if (A.fehler) { A.fehler = ''; zeichne(); } }).catch((e) => { w.forEach((x) => offenS.add(x)); A.fehler = /quota/i.test(e.name + e.message) ? 'Der Speicher ist voll. Lösch alte Dokumente, sonst geht der letzte Eintrag verloren.' : 'Der letzte Eintrag ist noch nicht gespeichert. Lass die App offen und versuch es noch einmal.'; zeichne(); });
  return sicherung;
}
const kanal = 'BroadcastChannel' in window ? new BroadcastChannel('lcc') : null;
if (kanal) kanal.onmessage = async () => { if (!A.S || A.uebung) return; try { if (M.zusammen(A.S, await Sp.laden())) neu(); } catch { /* anderes Fenster hat gesperrt */ } };
/* Alles Schreiben läuft hier durch, damit Rückgängig immer geht */
let spur = null;
export function setze(samm, r) { const alt = A.S[samm][r.id]; if (spur) spur.push([samm, r.id, alt ? structuredClone(alt) : null]); const n = M.setze(A.S, samm, r); schmutzig(samm); return n; }
export const setzeMeta = (k, f, v) => setze('meta', { id: M.metaId(k, f), k, f, v });
export const setzeEinst = (id, v) => setze('einst', { id, v });
export const weg = (samm, id) => A.S[samm][id] && setze(samm, { id, x: 1, ...(A.S[samm][id].k ? { k: A.S[samm][id].k } : {}) });
/* Löschen in den Papierkorb, g: gehört zu diesem gelöschten Kunden */
export const ablegen = (samm, id, g = '') => { const r = A.S[samm][id]; if (r && !r.x) setze(samm, grab(r, g)); };
/* tu(fn, Meldung, {knopf:[Text, fn], danach}) */
export function tu(fn, meldung, o = {}) {
  spur = []; let r; try { r = fn(); } finally { o.spur = spur; spur = null; } const s = o.spur; neu(); if (typeof meldung === 'function') meldung = meldung();
  if (meldung) toast(meldung, [...(o.knopf ? [o.knopf] : []), ['Rückgängig', () => { for (const [samm, id, alt] of s.reverse()) setze(samm, alt || { id, x: 1 }); neu(); if (o.zurueck) o.zurueck(); }]], (A.s.rueckgaengig || 5) * 1000);
  return r;
}
export function neu() { rechne(); zeichne(); }

/* ---------- Zeichnen ---------- */
export const seiten = {}, akt = {}, wechsel = {}, tippen = {}, formular = {};
let letzte = '';
export function zeichne() {
  const m = $('main'); if (!A.S || !m || !seiten[A.seite]) return;
  const hier = A.seite + '/' + A.teil, gleich = hier === letzte, oben = gleich ? $$('[data-rolle],main', document).map((e) => [e.dataset.rolle || 'main', e.scrollTop, e.scrollLeft]) : [];
  const halt = gleich ? $$('[data-halt]:not([data-i=entwurf])', m).map((e) => [e.id, e.value]) : [], f = gleich && m.contains(document.activeElement) ? document.activeElement : null, fid = f && f.id, sel = f && 'selectionStart' in f ? (() => { try { return [f.selectionStart, f.selectionEnd]; } catch { return null; } })() : null;
  if (gleich) $$('details[id]', m).forEach((d) => { A.offen[hier + d.id] = d.open; });
  const s = seiten[A.seite]; m.className = s.voll && s.voll() ? 'voll' : ''; let h; try { h = s.html(A.teil); } catch (e) { console.error(e); h = `<div class="seite"><h1>Diese Seite hat einen Fehler</h1><p>Deine Daten sind gespeichert.</p><p class="mu sm">${esc(e.message)}</p>${knopf('Neu laden', 'neuLaden')}</div>`; }
  m.innerHTML = h; $$('details[id]', m).forEach((d) => { if (hier + d.id in A.offen) d.open = A.offen[hier + d.id]; });
  for (const [id, v] of halt) { const e = document.getElementById(id); if (e && e.dataset.halt !== undefined) e.value = v; }
  for (const [r, t, l] of oben) { const e = r === 'main' ? m : $(`[data-rolle="${r}"]`); if (e) { e.scrollTop = t; e.scrollLeft = l; } }
  if (!gleich) m.scrollTop = 0;
  if (fid) { const e = document.getElementById(fid); if (e) { e.focus({ preventScroll: true }); if (sel) try { e.setSelectionRange(...sel); } catch { /* Feldart ohne Auswahl */ } } }
  letzte = hier; rahmen(); if (s.danach) s.danach(A.teil);
}
export const rahmenTeile = { seite: () => '', unten: () => '' };
function rahmen() { const a = $('.side'), b = $('.tabs'), h = rahmenTeile.seite(); if (a && a.dataset.h !== h) { a.innerHTML = h; a.dataset.h = h; } const u = rahmenTeile.unten(); if (b && b.innerHTML !== u) b.innerHTML = u; document.title = `${(seiten[A.seite].titel && seiten[A.seite].titel(A.teil)) || 'Start'} · CRM Scraper`; }
export function geh(seite, teil = '') { const h = `#/${seite}${teil ? '/' + encodeURIComponent(teil) : ''}`; if (location.hash === h) zeichne(); else location.hash = h; }
export function ausAdresse() { const m = /^#\/([a-z0-9]+)(?:\/(.+))?$/.exec(location.hash); A.seite = m && seiten[m[1]] ? m[1] : seiten[ger().start] ? ger().start : 'heute'; try { A.teil = m && m[2] ? decodeURIComponent(m[2]) : ''; } catch { A.teil = ''; } schliessen(); zeichne(); }

/* ---------- Dialog und Meldung ---------- */
let beiZu = null;
export function dialog({ titel, html, fuss = '', breit = false, zu = null }) {
  const d = $('#dlg'); beiZu = zu; d.className = breit ? 'breit' : ''; d.setAttribute('aria-labelledby', 'dt');
  d.innerHTML = `<div class="dk"><h2 id="dt">${esc(titel)}</h2>${knopf('', 'zu', { icon: 'x', titel: 'Schließen', art: 'k' })}</div><div class="di" data-rolle="dialog">${html}</div>${fuss ? `<div class="df">${fuss}</div>` : ''}`;
  if (!d.open) d.showModal(); const f = $('[autofocus]', d); if (f && !handy()) f.focus(); return d;
}
/* sofort aufräumen: das close-Ereignis kommt erst später und träfe sonst den nächsten Dialog */
const zuEnde = () => { const f = beiZu; beiZu = null; $('#dlg').innerHTML = ''; if (f) f(); };
export const schliessen = () => { if ($('#dlg').open) { $('#dlg').close(); zuEnde(); } };
export function frage(titel, text, ja, o = {}) { return new Promise((r) => { let erg = false; A.jaFn = () => { erg = true; schliessen(); }; dialog({ titel, html: `<p class="pre">${esc(text)}</p>`, fuss: knopf(o.nein || 'Abbrechen', 'zu') + knopf(ja, 'ja', { art: o.rot ? 'r' : 'f' }), zu: () => r(erg) }); }); }
akt.ja = () => A.jaFn && A.jaFn(); akt.zu = schliessen; akt.neuLaden = () => location.reload();
let tt = 0, tk = [];
export function toast(text, knoepfe = [], ms = 4000) {
  const t = $('#toast'); tk = knoepfe; t.innerHTML = `<div class="row"><span>${esc(text)}</span>${knoepfe.map((k, i) => `<button type="button" data-t="${i}">${esc(k[0])}</button>`).join('')}</div>`;
  try { if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); } catch { t.style.display = 'block'; } clearTimeout(tt); tt = setTimeout(toastZu, ms);
}
export const toastZu = () => { const t = $('#toast'); try { t.hidePopover(); } catch { t.style.display = 'none'; } };
export async function kopieren(text, meldung = 'Kopiert') { try { await navigator.clipboard.writeText(text); if (meldung) toast(meldung); return true; } catch { const e = document.createElement('textarea'); e.value = text; e.style.position = 'fixed'; ($('#dlg').open ? $('#dlg') : document.body).append(e); e.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* geht nicht */ } e.remove(); toast(ok ? meldung : 'Kopieren ging nicht. Markier den Text und kopier ihn von Hand.'); return ok; } }
export function laden(name, inhalt, typ = 'application/octet-stream') { const a = document.createElement('a'); a.href = URL.createObjectURL(inhalt instanceof Blob ? inhalt : new Blob([inhalt], { type: typ })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3e4); }
export function drucken(html, titel = '') { $('#druck').innerHTML = html; uebersetze($('#druck')); const alt = document.title; if (titel) document.title = titel; const w = () => { $('#druck').innerHTML = ''; document.title = alt; removeEventListener('afterprint', w); }; addEventListener('afterprint', w); window.print(); }
export function oeffnen(url, neuTab) { const a = document.createElement('a'); a.href = url; if (neuTab) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } document.body.append(a); a.click(); a.remove(); }

/* ---------- Ereignisse ---------- */
const fange = (e) => { if (e && e.message) { /* reine Hinweise sind kein Fehler */ if (e.constructor !== Error) console.error(e); toast(e.message, [], 6000); } };
export function lauschen() {
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-t]'); if (t && $('#toast').contains(t)) { const k = tk[+t.dataset.t]; toastZu(); if (k) k[1](); return; }
    const e = ev.target.closest('[data-a]'); if (!e || e.disabled) return; const f = akt[e.dataset.a]; if (f) { if (e.tagName !== 'A') ev.preventDefault(); try { const r = f(e.dataset, e, ev); if (r && r.catch) r.catch(fange); } catch (x) { fange(x); } }
  });
  document.addEventListener('change', (ev) => { const e = ev.target.closest('[data-c]'); if (e && wechsel[e.dataset.c]) try { const r = wechsel[e.dataset.c](e.type === 'checkbox' ? e.checked : e.value, e.dataset, e); if (r && r.catch) r.catch(fange); } catch (x) { fange(x); } });
  document.addEventListener('input', (ev) => { const e = ev.target.closest('[data-i]'); if (e && tippen[e.dataset.i]) tippen[e.dataset.i](e.value, e.dataset, e); });
  document.addEventListener('submit', (ev) => { ev.preventDefault(); const f = formular[ev.target.dataset.f]; if (f) { const r = f(ev.target); if (r && r.catch) r.catch(fange); } });
  $('#dlg').addEventListener('close', () => { if (!$('#dlg').open) zuEnde(); });
  $('#dlg').addEventListener('click', (e) => { if (e.target === $('#dlg')) { const v = $$('textarea,input[type=text]', $('#dlg')).some((x) => x.value !== x.defaultValue); if (!v) schliessen(); } });
  addEventListener('hashchange', ausAdresse); addEventListener('pagehide', sichernJetzt); document.addEventListener('visibilitychange', () => { if (document.hidden) sichernJetzt(); });
  addEventListener('unhandledrejection', (e) => fange(e.reason)); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', aussehen); matchMedia('(max-width:860px)').addEventListener('change', zeichne);
}
/* ---------- wiederkehrende Bausteine ---------- */
export const kopf = (titel, unter = '', rechts = '') => `<div class="row sp wrap"><div><h1 tabindex="-1">${esc(titel)}</h1>${unter ? `<div class="mu">${unter}</div>` : ''}</div><div class="row wrap">${rechts}</div></div>`;
export const leerText = (t, k = '') => `<div class="leer"><p>${t}</p>${k ? `<div class="row wrap mt" style="justify-content:center">${k}</div>` : ''}</div>`;
export const balken = (p) => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, p || 0))}%"></i></div>`;
/* Farbe nach Stufe: neu grau, Kontakt orange, in Arbeit petrol, fertig grün, kein Interesse rot */
const SFARBE = { neu: 'n', kontakt: 'w', fertig: 'g', kein: 'r' };
export const statusTag = (l, tippbar) => `${tippbar ? `<button class="tag tipp ${SFARBE[l.stufe] || ''}" data-a="status" data-id="${esc(l.id)}" title="Stufe ändern">${esc(l.status)}${I('chevron-down', 15)}</button>` : `<span class="tag ${SFARBE[l.stufe] || ''}">${esc(l.status)}</span>`}`;
export const geldzeile = (l) => [l.branche, l.ort, l.wert ? euro(l.wert) : ''].filter(Boolean).join(', ');
/* Google-Bewertung und Facebook-Ads, überall gleich */
export const sterneHtml = (s, n) => (s ? `<span class="stern num" title="${s.toLocaleString(sprache.ort)} Sterne aus ${mehrz(n, 'Google-Bewertung', 'Google-Bewertungen')}"><i aria-hidden="true">★</i> ${s.toLocaleString(sprache.ort, { minimumFractionDigits: 1 })} <span class="mu">(${n.toLocaleString(sprache.ort)})</span></span>` : '<span class="mu sm">keine Bewertungen</span>');
export const adsTag = (a, leer = '') => (!a ? leer : a.status === 'ja' ? `<span class="tag o">${mehrz(a.n, 'Anzeige aktiv', 'Anzeigen aktiv')}</span>` : a.status === 'nein' ? '<span class="tag n">keine Ads</span>' : '<span class="tag n">Ads nicht lesbar</span>');
const GICON = [[/^Rückruf (Mo|Di|Mi|Do|Fr|Sa|So|Tue|Wed|Thu|Sun|morgen|tomorrow|am |\d)/, 'clock', 0], [/^Rückruf/, 'clock', 1], [/Ergebnis fehlt|ohne Ergebnis/, 'circle-help', 1], [/^Termin/, 'calendar', 0], [/^(Verhandlung|Angebot)| seit \d+ Tage?n?$| nachfassen$/, 'hourglass', 1], [/^Neu/, 'sparkles', 0], [/^Sequenz/, 'send', 0], [/nicht erreicht/, 'phone-missed', 0], [/^Hat geantwortet/, 'message-circle', 1], [/^Aufgabe/, 'list-checks', 1], [/^Heiß/, 'flame', 1], [/^Von dir/, 'hand', 0]];
export function grundZeile(l, n = 1) { return l.triage.gruende.slice(0, n).map((g) => { const x = GICON.find(([r]) => r.test(g)) || [0, 'info', 0]; return `<div class="gr ${x[2] ? 'warn' : ''}">${I(x[1], 17)}<span>${esc(g)}</span></div>`; }).join(''); }
/* Team: ein Pfeil mit Namen heißt weitergeleitet, zwei Personen heißt vom Partner bekommen */
export const teamTag = (l) => { const t = l.team; if (!t) return ''; const n = esc(t.name); if (t.dran === 'du') return `<span class="tag team" title="An ${n} weitergeleitet, ${n} arbeitet damit">${I('forward', 15)}${n}</span>`; if (t.von === 'du') return `<span class="tag team ${t.ende ? 'n' : ''}" title="${t.ende ? `${n} hat den Lead zurückgeholt` : `Zugeteilt von ${n}`}">${I('users', 15)}Von ${n}</span>`; return ''; };
export const kundeLink = (l) => `<a class="nm" href="#/kunde/${encodeURIComponent(l.id)}">${esc(l.name)}</a>${l.stern ? `<span class="warn" title="Favorit">${I('star', 16)}</span>` : ''}`;
export function leadZeile(l, o = {}) {
  return `<div class="li"><div class="col" style="gap:5px;min-width:0"><div class="row wrap g8">${o.haken ? `<input type="checkbox" data-c="waehle" data-id="${esc(l.id)}" aria-label="${esc(l.name)} auswählen"${A.wahl.has(l.id) ? ' checked' : ''}>` : ''}${o.ampel ? `<span class="punkt ${l.ampel[0]}" title="${l.ampel[1]}"></span>` : ''}${kundeLink(l)}${statusTag(l)}${teamTag(l)}${l.ads && l.ads.status === 'ja' ? adsTag(l.ads) : ''}${o.score && !M.zu(l) ? `<span class="mu sm num" title="Wichtigkeit von 1 bis 99">${l.score}</span>` : ''}</div>${grundZeile(l, o.gruende || 1)}<div class="mu sm">${esc(geldzeile(l))}${l.sterne ? ` ${sterneHtml(l.sterne, l.bewertungen)}` : ''}</div>${o.zusatz || ''}</div><div class="row knoepfe">${o.knoepfe ?? leadKnoepfe(l)}</div></div>`;
}
export const leadKnoepfe = (l) => (M.fern(l) ? knopf('Öffnen', 'kunde', { d: { id: l.id } }) : `<span class="nurmac">${l.wa ? knopf('WhatsApp', 'wa', { icon: 'message-circle', d: { id: l.id } }) : l.mail ? knopf('Mail', 'mail', { icon: 'mail', d: { id: l.id } }) : ''}</span>${l.tel ? knopf('Anrufen', 'ruf', { icon: 'phone', art: 'f', d: { id: l.id } }) : knopf('Öffnen', 'kunde', { d: { id: l.id } })}${l.wa ? knopf('WhatsApp', 'wa', { icon: 'message-circle', art: 'nurhandy', d: { id: l.id } }) : ''}`);
akt.kunde = (d) => geh('kunde', d.id); akt.geh = (d) => geh(d.s, d.t || '');
export const zeitText = (ts) => (ts ? (new Date(ts).toDateString() === new Date().toDateString() ? fmt.t(ts) : `${fmt.d(ts)} ${fmt.t(ts)}`) : '');
