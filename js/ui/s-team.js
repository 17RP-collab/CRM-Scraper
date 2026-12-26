/* Seite „Team“: Leads zuteilen, Listen „Von …“ und „An …“, gemeinsame Notizen, Einrichtung */
import * as M from '../kern/modell.js';
import * as T from '../kern/team.js';
import * as Te from '../team.js';
import * as G from '../google.js';
import * as Sp from '../speicher.js';
import { fmt, gleicherTag, wann } from '../kern/zeit.js';
import { mailOk } from '../kern/kontakt.js';
import { A, INNEN, $, esc, I, knopf, chip, feld, wahl, kopf, leerText, seiten, akt, wechsel, tippen, setze, setzeMeta, setzeEinst, tu, neu, rechne, zeichne, geh, dialog, schliessen, frage, toast, laden, oeffnen, kopieren, mehrz, leadZeile, zeitText, nurSichern, sichernJetzt, schmutzig, haken, ausAdresse } from './app.js';

const schreib = Object.assign((s, r) => setze(s, r), { meta: setzeMeta });
const tm = (id) => T.teams(A.s).find((t) => t.id === id), ich = () => A.s.name || 'Partner';
/* Mit Drive verbunden heißt: beide Dateien bekannt. Sonst geht es über Dateien von Hand. */
const drive = (t) => !!(t.meine && t.seine) && !INNEN;
/* sofort wechseln, damit sich danach ein Dialog öffnen kann */
const hin = (t) => { history.replaceState(null, '', `${location.pathname}#/team/${encodeURIComponent(t.id)}`); ausAdresse(); };
const teamSetzen = (t) => setzeEinst('team', [...T.teams(A.s).filter((x) => x.id !== t.id), t]);
const gelesen = () => Sp.lokal.get('teamGelesen', {}) || {}, neueNotizen = (l) => (l.team ? l.team.notizen.filter((n) => n.du && n.ts > (gelesen()[l.team.g] || 0)) : []);
export const teamNeu = () => (T.teams(A.s).length ? A.L.filter((l) => neueNotizen(l).length || (T.fremd(l) && l.team.dran === 'ich' && !gelesen()[l.team.g])).length : 0);
export const gesehen = (l) => { if (!l.team) return; const g = gelesen(), ts = Math.max(l.team.ts, ...l.team.notizen.map((n) => n.ts)); if ((g[l.team.g] || 0) < ts) { g[l.team.g] = ts; Sp.lokal.set('teamGelesen', g); } };

/* Neues vom Partner auf „Heute“ */
export const teamHeute = () => { const L = T.teams(A.s).length ? A.L.filter((l) => l.team && (neueNotizen(l).length || (T.fremd(l) && l.team.dran === 'ich' && !gelesen()[l.team.g]))) : []; return L.length ? `<section class="card karten"><div class="kopf row sp"><h2>Neu im Team</h2><button class="link" data-a="geh" data-s="team">Alle ansehen</button></div>${L.slice(0, 3).map((l) => leadZeile(l, { zusatz: zusatz(l) })).join('')}</section>` : ''; };
/* ---------- Seite ---------- */
seiten.team = { titel: () => 'Team', html(teil) {
  const L = T.teams(A.s); if (!L.length) return `<div class="seite">${kopf('Team', 'Leads mit einem Partner teilen, ohne dass sich eure Listen vermischen.')}${anfang()}</div>`;
  const t = tm(teil) || L[0], X = A.L.filter((l) => l.team && l.team.t === t.id), von = X.filter((l) => T.vonPartner(l) && !l.team.ende), an = X.filter(T.weiter), weg = X.filter(T.zurueckgeholt), w = A.filter.team || (von.length || !an.length ? 'von' : 'an'), Z = (w === 'von' ? [...von, ...weg] : an).sort((a, b) => neueNotizen(b).length - neueNotizen(a).length || b.team.ts - a.team.ts), ruf = von.filter((l) => l.tel && !M.zu(l) && !l.pauseBis && !l.heuteAngerufen), mail = von.filter((l) => (l.mail || l.wa) && !M.zu(l));
  return `<div class="seite">${kopf('Team', `Mit ${esc(t.name)}`, `${drive(t) && G.bereit('datei') ? knopf('Jetzt abgleichen', 'teamJetzt', { icon: 'refresh-cw', d: { t: t.id } }) : ''}${knopf('Einrichten', 'teamEin', { icon: 'settings', d: { t: t.id } })}`)}
  ${L.length > 1 ? `<div class="chips">${L.map((x) => chip(x.name, 'geh', x.id === t.id, { s: 'team', t: x.id })).join('')}</div>` : ''}${hinweis(t)}
  <div class="row sp wrap"><div class="chips">${chip(`Von ${t.name}`, 'teamW', w === 'von', { w: 'von' }, von.length)}${chip(`An ${t.name}`, 'teamW', w === 'an', { w: 'an' }, an.length)}</div>${w === 'von' ? `<div class="row wrap">${mail.length ? knopf('Anschreiben', 'teamSchreiben', { icon: 'send', d: { ids: mail.map((l) => l.id).join(',') } }) : ''}${ruf.length ? knopf(`${ruf.length} der Reihe nach anrufen`, 'laufStart', { icon: 'play', art: 'f', d: { ids: ruf.map((l) => l.id).join(','), name: `Von ${t.name}` } }) : ''}</div>` : ''}</div>
  <section class="card karten">${Z.slice(0, 100).map((l) => leadZeile(l, { zusatz: zusatz(l) })).join('') || leerText(w === 'von' ? `${esc(t.name)} hat dir gerade nichts zugeteilt.` : `Du hast ${esc(t.name)} noch nichts zugeteilt.`, w === 'an' ? knopf('Zu den Kunden', 'geh', { d: { s: 'kunden' } }) : '')}</section>${Z.length > 100 ? `<p class="mu">Es werden die ersten 100 von ${Z.length} gezeigt.</p>` : ''}
  ${drive(t) ? '' : handDatei(t)}</div>`;
} };
akt.teamW = (d) => { A.filter.team = d.w; zeichne(); };
akt.teamSchreiben = (d) => { A.filter.a = { ...(A.filter.a || {}), kreis: 'auswahl', ids: d.ids.split(','), st: 'offen' }; geh('anschreiben'); };
const zusatz = (l) => { const n = l.team.notizen[0], k = neueNotizen(l).length; return `<div class="sm">${esc(standSatz(l))}</div>${n ? `<div class="sm ${k ? '' : 'mu'}">${k ? `<span class="tag w">${mehrz(k, 'neue Notiz', 'neue Notizen')}</span> ` : ''}${esc(n.du ? l.team.name : 'Du')}: ${esc(n.t.slice(0, 140))}</div>` : ''}`; };
/* Was beim Partner passiert ist, in einem Satz */
export function standSatz(l) {
  const s = l.team && l.team.stand, n = l.team && l.team.name; if (!s) return l.team && l.team.dran === 'du' ? `${n} hat den Lead noch nicht geöffnet.` : '';
  const T_ = [M.stufeName(s.stufe), s.hatte && `${n} kannte die Firma schon`, s.termin > Date.now() && `Termin ${wann(s.termin)}`, s.rueckruf > Date.now() && `Rückruf ${wann(s.rueckruf)}`, s.anrufe && mehrz(s.anrufe, 'Anruf', 'Anrufe'), s.nachr && mehrz(s.nachr, 'Nachricht', 'Nachrichten'), s.antwort && 'hat geantwortet', s.letzter && `zuletzt ${gleicherTag(s.letzter, Date.now()) ? 'heute' : fmt.dj(s.letzter)}`].filter(Boolean); return `${n}: ${T_.join(', ')}`;
}
function hinweis(t) {
  if (A.uebung) return ''; if (!drive(t)) return `<div class="banner i"><span>${INNEN ? 'In der App im Add-on geht der Austausch über Dateien. Von selbst läuft er in der App unter eurer Internet-Adresse.' : 'Der Austausch läuft gerade über Dateien. Mit Google Drive geht es von selbst.'}</span></div>`;
  if (!G.bereit('datei')) return `<div class="banner"><span>Google ist gerade nicht verbunden. Bis dahin tauscht ihr nichts aus.</span>${knopf('Verbinden', 'teamVerbinden', { art: 'k' })}</div>`;
  if (Te.fehler(t) === 'zugriff') return `<div class="banner"><span>Google lässt die App noch nicht an die Team-Dateien. Wähl beide Dateien einmal aus.</span>${knopf('Dateien auswählen', 'teamWaehlen', { art: 'k', d: { t: t.id } })}</div>`; const z = Te.zuletzt(t); return `<p class="mu sm">${z ? `Zuletzt abgeglichen: ${zeitText(z)}. Solange die App offen ist, alle 20 Sekunden.` : 'Der erste Abgleich läuft gleich.'}</p>`;
}
const handDatei = (t) => `<section class="card pad col g14"><h2>Austausch über Dateien</h2><p class="mu">Schick ${esc(t.name)} deine Team-Datei, zum Beispiel per WhatsApp, und lies die Datei von ${esc(t.name)} hier ein. Sie ist verschlüsselt, nur ihr beide könnt sie öffnen.</p><div class="row wrap">${knopf('Meine Team-Datei speichern', 'teamDatei', { icon: 'download', d: { t: t.id } })}<label class="btn" style="cursor:pointer">${I('upload', 18)}Datei von ${esc(t.name)} einlesen<input type="file" class="sr" data-c="teamEin" data-t="${esc(t.id)}"></label></div></section>`;

/* ---------- Einrichten ---------- */
const anfang = () => `<div class="drei"><section class="card pad col g14"><h2>Team gründen</h2><p>Du lädst deinen Partner ein. Danach könnt ihr euch gegenseitig Leads zuteilen und Notizen schreiben, die beide sehen.</p>${knopf('Partner einladen', 'teamNeu', { icon: 'users', art: 'f' })}</section>
  <section class="card pad col g14"><h2>Einladung bekommen?</h2><p>Öffne den Link von deinem Partner oder füg ihn hier ein.</p>${knopf('Einladung einfügen', 'teamCode', { icon: 'copy' })}</section>
  <section class="card pad col g14"><h2>Was dein Partner sieht</h2><p>Nur Leads, die du zuteilst, und die gemeinsamen Notizen dazu. Deine übrigen Kunden bleiben bei dir.</p><p class="mu sm">Damit niemand doppelt anruft, tauscht ihr Prüfzahlen der Firmen aus, die ihr schon kontaktiert habt. Namen stehen dort nicht.</p></section></div>`;
akt.teamNeu = () => dialog({ titel: 'Partner einladen', html: `${feld('te-n', 'Name des Partners', '', { ph: 'Zum Beispiel: Kim' })}${A.s.name ? '' : feld('te-i', 'Dein Name', '', { hilfe: 'Steht bei deinen Notizen.' })}${INNEN ? '' : feld('te-m', 'Google-Adresse des Partners', '', { typ: 'email', hilfe: 'Für den Austausch von selbst über Google Drive. Leer lassen, wenn ihr Dateien von Hand tauschen wollt.' })}`, fuss: knopf('Einladung erstellen', 'teamNeuLos', { art: 'f' }) });
akt.teamNeuLos = async (d, el) => {
  if (A.uebung) return toast('Beende zuerst den Übungsmodus.'); const name = $('#te-n').value.trim().slice(0, 40), mail = $('#te-m') ? $('#te-m').value.trim() : ''; if (!name) throw new Error('Wie heißt dein Partner?'); if (mail && !mailOk(mail)) throw new Error('Diese E-Mail-Adresse stimmt nicht.'); const i = $('#te-i') ? $('#te-i').value.trim().slice(0, 60) : '';
  if (mail && !G.konf().id) throw new Error('Trag zuerst in den Einstellungen unter „Abgleich“ die Google Client-ID ein. Ohne sie geht es über Dateien, dann lass das Feld leer.');
  const t = Te.neuesTeam(name); el.disabled = true; tu(() => { if (i) setzeEinst('name', i); teamSetzen(t); }, ''); schliessen(); hin(t); if (!mail) return einladung(t); await verbinde(t, mail);
};
/* Ohne Recht zuerst zu Google, danach geht es hier weiter */
async function verbinde(t, mail) {
  Sp.lokal.set('google', { ...G.konf(), datei: true }); if (!G.bereit('datei')) { sessionStorage.setItem('lcc.teamMail', JSON.stringify([t.id, mail])); sessionStorage.setItem('lcc.weg', '#/team/' + t.id); toast('Weiter bei Google. Setz dort alle Häkchen.'); await sichernJetzt(); return G.anmelden(); }
  toast('Die Team-Dateien werden angelegt.', [], 8000); const n = await Te.dateienAnlegen(t, mail); tu(() => teamSetzen(n), ''); einladung(n); teamAbgleich();
}
export function teamWeiter() { let x; try { x = JSON.parse(sessionStorage.getItem('lcc.teamMail')); } catch { x = null; } sessionStorage.removeItem('lcc.teamMail'); if (x && G.bereit('datei') && tm(x[0])) verbinde(tm(x[0]), x[1]).catch((e) => toast(e.message, [], 8000)); }
const linkVon = (t) => { const c = Te.code(t, ich(), G.konf().id); return INNEN ? c : `${location.origin}${location.pathname}#team=${c}`; };
function einladung(t) { const l = linkVon(t); dialog({ titel: `Einladung für ${t.name}`, html: `<p>Schick diesen Link nur ${esc(t.name)}. Darin steckt der Schlüssel für eure gemeinsamen Leads.</p>${feld('te-l', INNEN ? 'Einladung' : 'Link', l, { zeilen: 4 })}${t.meine ? '' : '<p class="mu">Danach tauscht ihr Team-Dateien aus, siehe Seite „Team“.</p>'}`, fuss: knopf('Per WhatsApp', 'teamWa', { icon: 'message-circle', d: { t: t.id } }) + knopf('Kopieren', 'kopie', { icon: 'copy', art: 'f', d: { t: l, m: 'Einladung kopiert' } }) }); }
akt.teamWa = (d) => oeffnen(`https://wa.me/?text=${encodeURIComponent(`Meine Einladung zum gemeinsamen Team im CRM Scraper. Bitte nicht weitergeben:\n${linkVon(tm(d.t))}`)}`, true);
akt.teamCode = () => { const c = A.teamCode || ''; dialog({ titel: 'Einladung annehmen', html: `${feld('te-c', 'Einladung vom Partner', c, { zeilen: 4 })}${A.s.name ? '' : feld('te-i', 'Dein Name', '', { hilfe: 'Steht bei deinen Notizen.' })}`, fuss: knopf('Annehmen', 'teamAnnehmen', { art: 'f' }) }); };
akt.teamAnnehmen = async () => {
  if (A.uebung) throw new Error('Beende zuerst den Übungsmodus.'); const { t, client } = Te.ausCode($('#te-c').value), i = $('#te-i') ? $('#te-i').value.trim().slice(0, 60) : ''; if ($('#te-i') && !i) throw new Error('Wie heißt du?'); const alt = tm(t.id); if (alt && alt.ich === 'a') throw new Error('Das ist deine eigene Einladung. Schick sie deinem Partner.');
  A.teamCode = ''; tu(() => { if (i) setzeEinst('name', i); teamSetzen(t); }, ''); schliessen(); hin(t); if (!drive(t)) return toast(`Du bist im Team mit ${t.name}.`);
  if (client && !G.konf().id) Sp.lokal.set('google', { ...G.konf(), id: client }); if (!G.konf().id) return toast('Trag noch die Google Client-ID in den Einstellungen ein.', [], 8000); Sp.lokal.set('google', { ...G.konf(), datei: true });
  dialog({ titel: `Im Team mit ${t.name}`, html: '<p>Jetzt fragt Google einmal, welche Dateien die App öffnen darf. Wähl die beiden Team-Dateien aus und bestätige. Danach meldest du dich noch einmal an. Alles andere in deinem Google Drive bleibt für die App unsichtbar.</p>', fuss: knopf('Später', 'zu') + knopf('Weiter zu Google', 'teamWaehlen', { art: 'f', d: { t: t.id } }) });
};
akt.teamWaehlen = async (d) => { await sichernJetzt(); const t = tm(d.t); sessionStorage.setItem('lcc.teamNach', t.id); /* beim zweiten Versuch der andere Weg */ const n = +(sessionStorage.getItem('lcc.wahlNr') || 0); sessionStorage.setItem('lcc.wahlNr', String(n + 1)); return G.dateienWaehlen([t.meine, t.seine], n % 2 ? 'token' : 'code'); };
akt.teamVerbinden = async () => { await sichernJetzt(); Sp.lokal.set('google', { ...G.konf(), datei: true }); sessionStorage.setItem('lcc.weg', location.hash); G.anmelden(); };
akt.teamEin = (d) => { const t = tm(d.t); dialog({ titel: `Team mit ${t.name}`, html: `${feld('te-n', 'Name des Partners', t.name)}<label class="row g8"><input type="checkbox" id="te-k"${t.ohneCheck ? '' : ' checked'}><span>Prüfzahlen schon kontaktierter Firmen mitschicken, damit niemand doppelt anruft</span></label><div class="row wrap">${t.ich === 'a' ? knopf('Einladung zeigen', 'teamEinladung', { icon: 'copy', d }) : ''}${t.ich === 'a' && !t.meine && !INNEN ? knopf('Google Drive einschalten', 'teamDrive', { icon: 'refresh-cw', d }) : ''}${drive(t) ? knopf('Dateien bei Google auswählen', 'teamWaehlen', { d }) : ''}${knopf('Team verlassen', 'teamWeg', { icon: 'trash-2', art: 'r', d })}</div>${drive(t) ? handDatei(t) : ''}`, fuss: knopf('Speichern', 'teamSpeichern', { art: 'f', d }) }); };
akt.teamEinladung = (d) => einladung(tm(d.t));
akt.teamDrive = (d) => dialog({ titel: 'Google Drive einschalten', html: feld('te-m', 'Google-Adresse des Partners', '', { typ: 'email', hilfe: 'Nur dieses Konto bekommt Zugriff auf die beiden Team-Dateien.' }), fuss: knopf('Weiter', 'teamDriveLos', { art: 'f', d }) });
akt.teamDriveLos = async (d) => { const m = $('#te-m').value.trim(); if (!mailOk(m)) throw new Error('Diese E-Mail-Adresse stimmt nicht.'); if (!G.konf().id) throw new Error('Trag zuerst in den Einstellungen unter „Abgleich“ die Google Client-ID ein.'); schliessen(); await verbinde(tm(d.t), m); };
akt.teamSpeichern = (d) => { const n = $('#te-n').value.trim().slice(0, 40), k = !$('#te-k').checked; if (!n) throw new Error('Wie heißt dein Partner?'); schliessen(); tu(() => teamSetzen({ ...tm(d.t), name: n, ohneCheck: k }), 'Gespeichert'); };
akt.teamWeg = async (d) => { const t = tm(d.t); if (!(await frage('Team verlassen?', `Der Austausch mit ${t.name} endet auf deinen Geräten. Deine Leads und die Leads von ${t.name}, die du schon hast, bleiben im CRM und gelten dann als deine.`, 'Verlassen', { rot: true }))) return; tu(() => setzeEinst('team', T.teams(A.s).filter((x) => x.id !== t.id)), 'Team verlassen'); geh('team'); };
akt.teamDatei = async (d) => { if (A.uebung) return toast('Beende zuerst den Übungsmodus.'); fortschreiben(); const t = tm(d.t); laden(`Team-Datei-${ich().replace(/[^\p{L}\d]+/gu, '-').slice(0, 30)}.lcc`, await Te.alsDatei(A.S, t, ich())); toast(`Schick die Datei jetzt an ${t.name}.`); };
wechsel.teamEin = async (_, d, el) => { const f = el.files[0]; el.value = ''; if (!f) return; if (A.uebung) return toast('Beende zuerst den Übungsmodus.'); if (f.size > 3e7) throw new Error('Diese Datei ist zu groß.'); const t = tm(d.t), e = await Te.ausDatei(A.S, A.s, t, new Uint8Array(await f.arrayBuffer()), A.L); schmutzig('team', 'kunden', 'meta'); neu(); schliessen(); melden(t, e) || toast('Es war schon alles auf dem gleichen Stand.'); };

/* ---------- Zuteilen ---------- */
export function zuteilDialog(n, schon, hol) {
  const L = T.teams(A.s); if (!L.length) return geh('team'); A.tz = hol; const t = L[0];
  dialog({ titel: `${mehrz(n, 'Lead', 'Leads')} zuteilen`, html: `${L.length > 1 ? wahl('tz-t', 'An wen?', L.map((x) => [x.id, x.name]), t.id) : `<p>${n === 1 ? 'Der Lead geht' : 'Die Leads gehen'} an <b>${esc(t.name)}</b>. Bei dir ${n === 1 ? 'bleibt er' : 'bleiben sie'} in der Liste und ${n === 1 ? 'bekommt' : 'bekommen'} das Zeichen ${I('forward', 15)} ${esc(t.name)}.</p>`}${schon ? `<div class="banner"><span>${mehrz(schon, 'Firma wird', 'Firmen werden')} ausgelassen, dort hat dein Partner schon Kontakt.</span></div>` : ''}${feld('tz-n', 'Nachricht dazu (freiwillig)', '', { zeilen: 2, ph: 'Kommt als gemeinsame Notiz an jeden Lead' })}<label class="row g8"><input type="checkbox" id="tz-a" checked><span>Meine bisherigen Notizen mitgeben</span></label>`, fuss: knopf('Zuteilen', 'tzLos', { art: 'f', icon: 'forward' }) });
}
akt.teamZu = (d) => zuteilDialog(1, 0, () => [d.id]);
akt.tzLos = () => {
  const t = tm($('#tz-t') ? $('#tz-t').value : T.teams(A.s)[0].id), text = $('#tz-n').value.trim(), notizen = $('#tz-a').checked; schliessen(); const ids = A.tz(), ix = T.teamIndex(A.S, A.s), aus = { schon: 0, sperre: 0, dran: 0 }, L = [];
  for (const id of ids) { const l = A.je[id]; if (!l) continue; const x = T.teilbar(l); if (x) aus[x]++; else if (!l.team && T.schonDran({ ...ix, kontakt: { [t.id]: ix.kontakt[t.id] || new Set() } }, T.lMerkmale(l))) aus.dran++; else L.push(l); }
  const rest = [aus.schon && `${aus.schon} schon zugeteilt`, aus.dran && `${aus.dran} hat ${t.name} schon kontaktiert`, aus.sperre && `${aus.sperre} auf der Sperrliste`].filter(Boolean).join(', '); if (!L.length) return toast(rest ? `Nichts zugeteilt: ${rest}.` : 'Es ist niemand ausgewählt.', [], 6000);
  tu(() => L.forEach((l) => T.zuteilen(schreib, t, l, { notizen, text })), `${mehrz(L.length, 'Lead', 'Leads')} an ${t.name} zugeteilt${rest ? `. Ausgelassen: ${rest}` : ''}`); teamBald(1500);
};
akt.teamEnde = async (d) => {
  const l = A.je[d.id], t = tm(l.team.t), holen = l.team.von === 'ich'; if (!(await frage(holen ? 'Lead zurückholen?' : 'Lead zurückgeben?', holen ? `${t.name} sieht dann, dass du wieder dran bist. Die gemeinsamen Notizen bleiben.` : l.team.hatte ? `${t.name} übernimmt wieder. Die Firma bleibt in deiner Liste.` : `${t.name} übernimmt wieder, und der Lead verschwindet aus deiner Liste.`, holen ? 'Zurückholen' : 'Zurückgeben'))) return;
  const { kundenLoeschen } = await import('./aktionen.js'), weg = !holen && !l.team.hatte; if (weg) geh('team', t.id); tu(() => (weg ? kundenLoeschen([l.id]) : T.beenden(schreib, t, l)), holen ? 'Lead ist wieder bei dir' : `Zurück an ${t.name}`); teamBald(1500);
};
/* Beim Löschen Bescheid geben */
export const vorLoeschen = (ids) => { for (const i of ids) { const l = A.je[i], t = l && l.team && !l.team.ende && tm(l.team.t); if (t) T.beenden(schreib, t, l); } };

/* ---------- Gemeinsame Notizen in der Akte ---------- */
export function teamKasten(l) {
  const t = l.team, x = t && tm(t.t); if (!x) return ''; const n = esc(t.name), d = { id: l.id };
  const kopfz = t.dran === 'du' ? `Weitergeleitet an ${n}` : t.ende ? (T.zurueckgeholt(l) ? `${n} hat den Lead zurückgeholt` : `Vorher bei ${n}`) : t.von === 'du' ? `Zugeteilt von ${n}` : `Mit ${n} geteilt`;
  return `<section class="card pad o1" id="teamkasten"><div class="row sp wrap"><h2 class="row g8">${I(t.dran === 'du' ? 'forward' : 'users', 19)}${kopfz}</h2><span class="mu sm">${fmt.dj(t.ts)}</span></div>${T.zurueckgeholt(l) ? `<p style="margin:8px 0">Bitte nicht mehr kontaktieren.</p>${knopf('Aus meiner Liste entfernen', 'kundeWeg', { icon: 'trash-2', art: 'k', d })}` : ''}${standSatz(l) ? `<p style="margin:8px 0 0">${esc(standSatz(l))}</p>` : ''}
  <h3 style="margin:14px 0 8px">Gemeinsame Notizen</h3><div class="col g8" data-rolle="tnotizen" style="max-height:340px;overflow:auto">${[...t.notizen].reverse().slice(-60).map((y) => `<div class="tnotiz ${y.du ? '' : 'ich'}"><div class="mu sm">${y.du ? n : 'Du'}, ${gleicherTag(y.ts, Date.now()) ? 'heute' : fmt.d(y.ts)} ${fmt.t(y.ts)}</div><div class="pre" translate="no">${esc(y.t)}</div></div>`).join('') || `<p class="mu">Was du hier schreibst, sieht auch ${n}.</p>`}</div>
  ${t.ende ? '' : `<div class="row" style="align-items:flex-end;margin-top:10px"><label class="f1"><span class="sr">Gemeinsame Notiz</span><textarea id="tn" rows="2" data-i="tnotiz" data-id="${esc(l.id)}" placeholder="Notiz für euch beide">${esc(A.entwurf['t' + l.id] || '')}</textarea></label>${knopf('', 'tnSenden', { icon: 'send', art: 'f', titel: 'Für beide speichern', d })}</div>`}
  ${t.ende ? '' : `<div class="row" style="margin-top:12px">${knopf(t.von === 'ich' ? 'Zurückholen' : 'Zurückgeben', 'teamEnde', { art: 'k', d })}</div>`}</section>`;
}
tippen.tnotiz = (v, d) => { A.entwurf['t' + d.id] = v; };
akt.tnSenden = (d) => { const l = A.je[d.id], t = (A.entwurf['t' + l.id] || '').trim(); if (!t) return toast('Schreib zuerst eine Notiz.'); delete A.entwurf['t' + l.id]; const e = $('#tn'); if (e) e.value = ''; tu(() => T.notiz(schreib, tm(l.team.t), l.team.g, t), `Notiz gespeichert, ${l.team.name} sieht sie auch`); teamBald(300); };

/* ---------- Abgleich im Hintergrund ---------- */
const fortschreiben = () => { if (T.fortschreiben(A.S, A.s, A.L)) schmutzig('team'); };
function melden(t, e) {
  const l = e.notizen.length && A.L.find((x) => x.team && x.team.g === e.notizen.at(-1).g), T_ = [e.leads.length && `${mehrz(e.leads.length, 'neuer Lead', 'neue Leads')} von ${t.name}`, e.notizen.length && (e.notizen.length === 1 && l ? `${t.name} zu ${l.name}: ${e.notizen[0].t.slice(0, 80)}` : mehrz(e.notizen.length, `neue Notiz von ${t.name}`, `neue Notizen von ${t.name}`)), e.zurueck.length && `${mehrz(e.zurueck.length, 'Lead', 'Leads')} beendet`].filter(Boolean); if (!T_.length) return e.n > 0;
  const hier = A.seite === 'kunde' && l && A.teil === l.id && e.notizen.length === 1 && !e.leads.length; if (!hier) toast(T_.join('. '), [['Ansehen', () => { if (l && !e.leads.length) geh('kunde', l.id); else { A.filter.team = 'von'; geh('team', t.id); } }]], 9000); return true;
}
let bt = 0, laut = 0; export const teamBald = (ms = 3000) => { clearTimeout(bt); bt = setTimeout(() => teamAbgleich(), ms); };
export async function teamAbgleich() {
  if (A.uebung || !A.S || A.teamLauf) return; const L = T.teams(A.s); if (!L.length) return; A.teamLauf = true;
  try {
    fortschreiben(); if (INNEN || !navigator.onLine || !G.bereit('datei')) return;
    for (const t of L) { if (!drive(t)) continue; const e = await Te.abgleich(A.S, A.s, t, A.L, ich()); if (!A.S || A.uebung) return; if (e.n || e.leads.length) { await nurSichern('team', 'kunden', 'meta'); rechne(); ruhigZeichnen(); melden(t, e); } }
  } catch (e) { if (!['netz', 'login'].includes(e.code) && Date.now() - laut > 6e5) { laut = Date.now(); toast(e.code === 404 || e.code === 403 ? 'An die Team-Dateien kommt die App noch nicht heran. Öffne die Seite „Team“.' : e.message, [['Team', () => geh('team')]], 8000); } } finally { A.teamLauf = false; }
}
/* Beim Tippen nichts wegnehmen: In Notizfeldern bleibt der Text, in anderen Feldern wird erst später gezeichnet */
function ruhigZeichnen() { const f = document.activeElement; if ($('#dlg').open || (/^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName) && !['tn', 'notiz'].includes(f.id))) return; zeichne(); }
akt.teamJetzt = async (d) => { if (A.uebung) return toast('Beende zuerst den Übungsmodus.'); await teamAbgleich(); zeichne(); if (!Te.fehler(tm(d.t))) toast('Abgeglichen'); };
