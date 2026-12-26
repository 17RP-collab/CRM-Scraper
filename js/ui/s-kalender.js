/* Kalender-Datei für Termine, Rückrufe, Aufgaben und Anlässe. Dazu Meldungen, solange die App offen ist. */
import * as M from '../kern/modell.js';
import { anlaesse, tagLesen } from '../kern/anlass.js';
import { ics } from '../kern/datei.js';
import { telSchoen } from '../kern/kontakt.js';
import { tagDiff, fmt } from '../kern/zeit.js';
import { lokal } from '../speicher.js';
import { ue } from '../sprache.js';
import { A, $, knopf, schalter, mehrz, euro, akt, wechsel, ger, gerSetzen, dialog, schliessen, laden, toast, zeichne, geh } from './app.js';

const kundeText = (l) => ue([l.tel && `Telefon: ${telSchoen(l.tel)}`, [l.person, l.leistung, l.wert && euro(l.wert)].filter(Boolean).join(', ')].filter(Boolean).join('\n'));
const dauer = () => (+A.s.terminDauer || 30) * 6e4;
const terminE = (l) => { const e = l.eintraege.find((x) => (x.typ === 'termin' || x.r === 'te') && x.am === l.termin); return { id: e ? e.id : l.id + l.termin, von: l.termin, bis: l.termin + dauer(), titel: ue(`Termin ${l.name}`), text: kundeText(l), vorher: 15 }; };
const rueckrufE = (l) => ({ id: 'r-' + l.rueckrufId, von: l.rueckruf, bis: l.rueckruf + 15 * 6e4, titel: ue(`Rückruf ${l.name}`), text: [(A.S.eintraege[l.rueckrufId] || {}).t, kundeText(l)].filter(Boolean).join('\n'), vorher: 0 });
const aufgabeE = (a) => { const l = A.je[a.k]; return { id: 'a-' + a.id, von: a.am, bis: a.am + 15 * 6e4, titel: a.t + (l ? ` (${l.name})` : ''), text: [a.n, l && kundeText(l)].filter(Boolean).join('\n'), vorher: 0 }; };
const anlassE = (l, x) => ({ id: `j-${l.id}-${x.id}`, von: x.am, ganz: true, jaehrlich: true, feb: /02-29$/.test(x.d) && !!tagLesen(x.d), titel: `${x.art === 'anlass' ? x.n : ue(x.n)}: ${x.art === 'geburtstag' && l.person ? l.person : l.name}`, text: kundeText(l) });
/* Ein einzelner Eintrag */
akt.kalDatei = (d) => { const l = A.je[d.id], e = d.art === 'termin' ? l.termin && terminE(l) : d.art === 'rueckruf' ? l.rueckruf && rueckrufE(l) : A.S.aufgaben[d.id] && aufgabeE(A.S.aufgaben[d.id]); if (!e || !e.von) return toast('Dieser Eintrag ist nicht mehr da.'); laden(`${ue({ termin: 'Termin', rueckruf: 'Rückruf', aufgabe: 'Aufgabe' }[d.art])}.ics`, ics(e), 'text/calendar'); toast('Öffne die Datei, dann erinnert dich dein Kalender.'); };
akt.icsDatei = (d) => akt.kalDatei({ ...d, art: 'termin' });
/* Alles, was noch kommt */
const TEILE = [['termine', 'Termine', () => A.L.filter((l) => l.termin > Date.now()).map(terminE)], ['rueckrufe', 'Rückrufe', () => A.L.filter((l) => l.rueckruf > Date.now()).map(rueckrufE)], ['aufgaben', 'Aufgaben mit Datum', () => M.offeneAufgaben(A.S).filter((a) => a.am > Date.now()).map(aufgabeE)], ['anlaesse', 'Geburtstage und Anlässe', () => A.L.filter((l) => !l.sperre).flatMap((l) => anlaesse(l).map((x) => anlassE(l, x)))]];
akt.kalAlle = () => { A.ka0 = A.ka0 || { termine: 1, rueckrufe: 1, aufgaben: 1, anlaesse: 1 }; dialog({ titel: 'In deinen Kalender', html: `<p>Du bekommst eine Datei für Apple Kalender, Google Kalender oder Outlook. Öffne sie auf dem Handy, dann erinnert es dich auch, wenn diese App zu ist.</p><div>${TEILE.map(([k, t, f]) => schalter(t, mehrz(f().length, 'Eintrag', 'Einträge'), A.ka0[k], 'kalTeil', { k })).join('')}</div><p class="mu sm">Neue und verschobene Einträge kommen nicht von selbst nach. Lade die Datei dann noch einmal. Mit dem Google Kalender geht es automatisch, einschalten kannst du ihn in den Einstellungen.</p>`, fuss: knopf('Kalender-Datei laden', 'kalLos', { icon: 'download', art: 'f' }) }); };
wechsel.kalTeil = (v, d) => { A.ka0[d.k] = v ? 1 : 0; };
akt.kalLos = () => { const E = TEILE.filter(([k]) => A.ka0[k]).flatMap(([, , f]) => f()); if (!E.length) return toast('Es gibt nichts für den Kalender.'); schliessen(); laden('CRM-Scraper.ics', ics(E), 'text/calendar'); toast(`${mehrz(E.length, 'Eintrag', 'Einträge')} geladen`); };

/* ---------- Meldungen, solange die App offen ist ---------- */
const kannMelden = () => 'Notification' in window && !!navigator.serviceWorker;
export const meldeSchalter = () => (A.addon || !kannMelden() ? '' : schalter('Erinnerungen auf diesem Gerät', 'Termine, Rückrufe, Aufgaben und neue Antworten aus Gmail melden, solange die App offen ist, auch im Hintergrund. Ist sie zu, erinnert dich dein Kalender: auf „Termine“ gibt es dafür eine Datei.', ger().melden && Notification.permission === 'granted', 'melden', {}));
wechsel.melden = async (v) => { if (v && (await Notification.requestPermission()) !== 'granted') { gerSetzen({ melden: false }); zeichne(); throw new Error('Dein Gerät erlaubt keine Mitteilungen. Du kannst sie in den Einstellungen des Geräts einschalten.'); } gerSetzen({ melden: !!v }); toast(v ? 'Erinnerungen sind an' : 'Erinnerungen sind aus'); };
/* Was in den letzten zehn Minuten fällig wurde und noch nicht gemeldet ist */
export function faellig(L, aufgaben, war, now = Date.now()) {
  const X = [], gut = (t) => t <= now && t > now - 6e5; for (const l of L) { if (l.termin > now && gut(l.termin - 9e5)) X.push({ id: `t${l.id}|${l.termin}`, titel: `Termin um ${fmt.t(l.termin)} Uhr`, text: l.name, k: l.id }); if (l.rueckruf && gut(l.rueckruf)) X.push({ id: `r${l.id}|${l.rueckruf}`, titel: 'Rückruf fällig', text: l.name, k: l.id }); }
  for (const a of aufgaben) if (a.am && gut(a.am)) X.push({ id: `a${a.id}|${a.am}`, titel: 'Aufgabe fällig', text: a.t, k: a.k }); return X.filter((x) => !war[x.id]);
}
export async function melden() {
  if (!A.S || A.uebung) return; const n = A.L.filter((l) => (l.rueckruf && tagDiff(l.rueckruf) <= 0) || (l.termin && tagDiff(l.termin) === 0)).length + M.offeneAufgaben(A.S).filter((a) => a.am && tagDiff(a.am) <= 0).length;
  if (navigator.setAppBadge) (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
  if (A.addon || !kannMelden() || !ger().melden || Notification.permission !== 'granted') return;
  const war = Object.fromEntries(Object.entries(lokal.get('gemeldet', {})).filter(([, t]) => t > Date.now() - 864e5)), X = faellig(A.L, M.offeneAufgaben(A.S), war); if (!X.length) return;
  const r = await navigator.serviceWorker.getRegistration(); if (!r) return; for (const x of X.slice(0, 5)) { war[x.id] = Date.now(); await r.showNotification(ue(x.titel), { body: x.text, tag: x.id, data: { k: x.k || '' } }); } for (const x of X) war[x.id] = Date.now(); lokal.set('gemeldet', war);
}
/* Neue Antworten per Mail. Ist die App zu, prüft niemand: dafür bräuchte es einen Server. */
export async function antwortMelden(L) {
  if (!L.length || A.addon || !kannMelden() || !ger().melden || Notification.permission !== 'granted') return; const r = await navigator.serviceWorker.getRegistration(); if (!r) return;
  for (const l of L.slice(0, 3)) await r.showNotification(ue('Neue Antwort'), { body: l.name, tag: 'm' + l.id, data: { k: l.id } }); if (L.length > 3) await r.showNotification(ue('Neue Antworten'), { body: ue(`Und ${mehrz(L.length - 3, 'weitere', 'weitere')}`), tag: 'mehr', data: {} });
}
if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.art === 'zu' && A.S && !$('#dlg').open) { if (A.je[e.data.k]) geh('kunde', e.data.k); else geh('heute'); } });
