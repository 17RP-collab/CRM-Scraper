/* Supabase: verbinden, abgleichen, Projekte teilen und Einladungen annehmen */
import * as W from '../wolke.js';
import * as Ab from '../abgleich.js';
import * as G from '../google.js';
import * as M from '../kern/modell.js';
import * as P from '../kern/projekt.js';
import { SQL, SQL_STAND } from '../kern/supabase-sql.js';
import { A, INNEN, $, esc, I, knopf, feld, wahl, schalter, akt, wechsel, setze, ablegen, neu, zeichne, geh, dialog, schliessen, frage, toast, kopieren, nurSichern, sichernJetzt, zeitText, mehrz } from './app.js';
import * as Sp from '../speicher.js';
import { ich, dateiHolen as holen } from './s-projekte.js';

const Z = { stand: {}, laeuft: false, fehler: '', ts: 0, was: '' }; /* stand[u] = Antwort von crm_start */
const eigene = () => W.bekannt().find((c) => c.inhaber), roh = (p) => W.ausB64(p.cl.s), clOk = (p) => !!(p && p.cl && W.urlOk(p.cl.u) && p.cl.r && p.cl.s);
/* Im Dialog zuerst: Dieselben Felder stehen auch auf der Seite dahinter */
const wert = (id) => (($('#dlg').open && $(`#dlg #${id}`)) || $(`#${id}`)).value;
const zeichneLeise = () => { if (A.S && !$('#dlg').open && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) neu(); };

/* ---------- Für die Projektseiten ---------- */
export const darf = (p) => { if (!p.cl) return { schreiben: true, besitzer: true, geld: true, rolle: 'besitzer' }; const r = p.cl.rolle; return { schreiben: r !== 'lesen', besitzer: r === 'besitzer', geld: r === 'besitzer', rolle: r }; };
export function hinweis() {
  if (A.uebung) return ''; const L = P.projekte(A.S).filter(clOk), ohne = L.find((p) => !W.verbindung(p.cl.u)); if (ohne) return `<div class="banner"><span>Für geteilte Projekte fehlt auf diesem Gerät die Anmeldung bei Supabase.</span>${knopf('Anmelden', 'wLogin', { art: 'k', d: { u: ohne.cl.u } })}</div>`;
  if (Z.fehler && L.length) return `<div class="banner"><span>${esc(Z.fehler)}</span>${knopf('Noch einmal', 'wJetzt', { art: 'k' })}</div>`; return !W.bekannt().length && P.projekte(A.S).length ? `<div class="banner i"><span>Du willst mit Partnern an Projekten arbeiten? Verbinde einmal Supabase.</span>${knopf('Einrichten', 'wEinstell', { art: 'k' })}</div>` : '';
}
export const teilenKnopf = (p) => (darf(p).besitzer ? knopf(p.cl ? 'Partner einladen' : 'Mit Partnern teilen', 'wTeilen', { icon: 'users', d: { id: p.id } }) : '');
export function personenKasten(p, X) {
  const D = darf(p), L = X.personen; if (!p.cl) return `<section class="card pad"><h2>Mitarbeitende</h2><p class="mu mt">Du arbeitest allein an diesem Projekt.</p><div class="row mt">${knopf('Mit Partnern teilen', 'wTeilen', { icon: 'users', art: 'k', d: { id: p.id } })}</div></section>`;
  return `<section class="card"><div class="kopf row sp"><h2>Mitarbeitende</h2><span class="mu sm">${Z.laeuft ? 'Abgleich läuft' : Z.ts ? `Stand ${zeitText(Z.ts)}` : ''}</span></div>${L.map((x) => `<div class="li"><div><b translate="no">${esc(x.n || 'Ohne Namen')}</b>${x.id === A.s.pIch ? ' <span class="mu">(du)</span>' : ''}<div class="mu sm">${P.ROLLEN[x.rolle]}</div></div></div>`).join('') || '<p class="mu" style="padding:12px 18px">Noch niemand.</p>'}<div class="row wrap" style="padding:12px 18px;border-top:1px solid var(--ln)">${D.besitzer ? knopf('Zugriffe verwalten', 'wMitglieder', { icon: 'settings', art: 'k', d: { id: p.id } }) : knopf('Projekt verlassen', 'wVerlassen', { icon: 'x', art: 'k', d: { id: p.id } })}</div></section>`;
}
const verb = (p) => { const c = W.verbindung(p.cl.u); if (!c) throw new Error('Melde dich zuerst in den Einstellungen bei Supabase an.'); return c; };
export async function projektLoesen(p) { const c = verb(p); if (darf(p).besitzer) { await W.dateienWeg(c, p.cl.r); await W.rpc(c, 'crm_raum_weg', { p_raum: p.cl.r }); } else await W.rpc(c, 'crm_entfernen', { p_raum: p.cl.r, p_uid: c.uid }); await W.merkSetzen(p.cl.r, null); }
/* Datei aus der Cloud, null wenn sie dort nicht liegt */
export async function dateiHolen(p, v) {
  const dok = v.id.slice(4), o = { g: v.g, n: v.n, typ: v.typ }; if (A.uebung) return null; if (clOk(p) && W.verbindung(p.cl.u)) return W.dateiRunter(verb(p), p.cl.r, roh(p), dok, o); return ausEigenem(dok, o);
}
export async function ausEigenem(dok, o) { const c = W.bekannt().find((x) => x.ich && x.raum), k = c && (await Ab.schluesselHolen()); if (!k || !(o.g > 0)) return null; try { return await W.dateiRunter(c, c.raum, k, dok, o); } catch (e) { if (e.code === 'netz' || e.code === 'login') throw e; return null; } }
/* Link für den Kunden: bewusst eine unverschlüsselte Kopie, deshalb wird gefragt. Leer, wenn es keine Cloud gibt. */
export async function freigabeLink(p, v) {
  if (A.uebung) return ''; let c, raum; if (clOk(p) && darf(p).schreiben && W.verbindung(p.cl.u)) { c = verb(p); raum = p.cl.r; } else { c = eigene(); if (!c) return ''; raum = await meinRaum(c); } if (!W.LINK_OK.test(v.typ)) return '';
  if (!(await frage('Link für den Kunden erstellen?', 'Der Kunde öffnet die Datei im Browser, ohne Anmeldung. Dafür liegt eine unverschlüsselte Kopie bei Supabase. Wer den Link hat, kann sie sehen. Nach sieben Tagen gilt er nicht mehr.', 'Link erstellen'))) throw new Error('Nichts verschickt.'); toast('Der Link wird erstellt.', [], 60000); const l = await W.linkFuer(c, raum, await holen(v), v.typ); toast('Der Link ist fertig.'); return l;
}

/* ---------- Abgleich ---------- */
let t = 0; export const bald = () => { if (A.uebung || !W.bekannt().length) return; clearTimeout(t); t = setTimeout(() => wolkeAbgleich(), 2500); };
async function meinRaum(c) { if (c.raum) return c.raum; const k = (await Ab.schluesselHolen()) || (await Ab.schluesselNeu()); c.raum = await W.rpc(c, 'crm_raum', { p_art: 'ich', p_probe: await W.probe(k) }); await W.speichern(); return c.raum; }
async function uebernehmen(S, Q) { if (A.S !== S || A.uebung) throw Object.assign(new Error('Abgebrochen'), { code: 'still' }); const n = M.zusammen(S, Q); if (n) { if (G.an('drive')) { A.geaendert = true; Sp.lokal.set('geaendert', 1); } await nurSichern(...M.SAMMLUNGEN.filter((s) => Object.keys(Q[s]).length)); if (A.fehler) throw new Error(A.fehler); zeichneLeise(); } return n; }
/* Zugriff beendet: Beim Partner geht das Projekt in den Papierkorb, beim Besitzer bleibt es und ist nur nicht mehr geteilt */
function raumWeg(p) { const b = darf(p).besitzer, { cl, ...r } = p; setze('projekte', r); if (b) return toast(`„${p.name}“ ist nicht mehr geteilt.`, [], 7000); for (const x of Object.values(A.S.pteile)) if (!x.x && x.p === p.id) ablegen('pteile', x.id, p.id); ablegen('projekte', p.id); toast(`Der Zugriff auf „${p.name}“ wurde beendet.`, [], 9000); }
async function eine(c, S) {
  const st = await W.rpc(c, 'crm_start'); if (!st || !Array.isArray(st.raeume)) throw new Error('Supabase antwortet unerwartet. Führ den SQL-Text noch einmal aus.'); Z.stand[c.u] = st; if (c.inhaber !== st.inhaber || c.uid !== st.uid) { c.inhaber = st.inhaber; c.uid = st.uid; await W.speichern(); } let n = 0; const auf = (Q) => uebernehmen(S, Q);
  if (c.ich && st.inhaber) {
    const k = (await Ab.schluesselHolen()) || (await Ab.schluesselNeu()); let r = st.raeume.find((x) => x.art === 'ich'); if (!r) r = { id: await W.rpc(c, 'crm_raum', { p_art: 'ich', p_probe: await W.probe(k) }), seq: 0 }; else if (!(await W.probeOk(k, r.probe))) throw Object.assign(new Error('Dieses Gerät hat einen anderen Schlüssel als deine Daten bei Supabase. Hol dir auf dem ersten Gerät den Code unter „Weiteres Gerät verbinden“.'), { code: 'schluessel' });
    if (c.raum !== r.id) { c.raum = r.id; await W.speichern(); } n += (await W.bereich(c, r, k, S, { uebernehmen: auf })).neu; await W.dateien(c, r.id, k, S, (d) => { const x = S.pteile['dat_' + d], p = x && S.projekte[x.p]; return !(p && p.cl); }, (f) => { Z.was = f; });
  } else if (c.raum && st.inhaber && st.raeume.some((x) => x.id === c.raum)) await W.dateien(c, c.raum, new Uint8Array(32), S, () => false);
  for (const p of P.projekte(S).filter((x) => clOk(x) && x.cl.u === c.u)) {
    const r = st.raeume.find((x) => x.id === p.cl.r); if (!r) { raumWeg(p); continue; } if (r.rolle !== p.cl.rolle) setze('projekte', { ...p, cl: { ...p.cl, rolle: r.rolle } }); const s = r.rolle !== 'lesen';
    n += (await W.bereich(c, r, roh(p), S, { pid: p.id, schreiben: s, uebernehmen: auf })).neu; if (s) await W.dateien(c, r.id, roh(p), S, (d) => { const x = S.pteile['dat_' + d]; return !!x && x.p === p.id && (x.von === A.s.pIch || r.rolle === 'besitzer') && !Object.values(S.meta).some((m) => String(m.id).endsWith('|dok_' + d)); }, (f) => { Z.was = f; });
  }
  return n;
}
export async function wolkeAbgleich(laut = false) {
  if (A.uebung) { if (laut) toast('Beende zuerst den Übungsmodus.'); return; } if (!A.S || Z.laeuft) { if (Z.laeuft) Z.noch = true; return; } const L = await W.verbindungen(); if (!L.length) return; if (!navigator.onLine) { if (laut) toast('Kein Internet. Der Abgleich läuft, sobald du wieder online bist.'); return; }
  Z.laeuft = true; const S = A.S; if (laut) zeichneLeise(); let n = 0, f = null;
  const los = async (sperre) => { if (!sperre) return; await sichernJetzt(); for (const c of L) try { n += await eine(c, S); } catch (e) { if (e.code !== 'still') f = e; } };
  try { await (navigator.locks ? navigator.locks.request('lcc-wolke', { ifAvailable: true }, los) : los(true)); } finally { Z.laeuft = false; Z.was = ''; }
  const alt = Z.fehler; if (f) { Z.fehler = f.message; if (laut || (alt !== f.message && f.code !== 'netz')) toast(f.message, [], 8000); } else { Z.fehler = ''; Z.ts = Date.now(); Sp.lokal.set('wolkeTs', Z.ts); if (laut) toast(n ? 'Abgeglichen, es gab Neues.' : 'Abgeglichen'); } if (n || laut || alt !== Z.fehler || A.seite === 'projekt') zeichneLeise(); if (Z.noch) { Z.noch = false; bald(); }
}
akt.wJetzt = () => wolkeAbgleich(true);
export async function wolkeStart() { await W.verbindungen(); Z.ts = Sp.lokal.get('wolkeTs') || 0; if (A.wolkeCode) { akt.wEinloesen(); } wolkeAbgleich(); let i = 0; setInterval(() => { if (document.hidden || !W.bekannt().length) return; const p = A.seite === 'projekt' && A.S.projekte[String(A.teil).split('/')[0]]; if ((p && p.cl) || ++i % 6 === 0) wolkeAbgleich(); }, 1e4); addEventListener('online', () => wolkeAbgleich()); document.addEventListener('visibilitychange', () => { if (!document.hidden) wolkeAbgleich(); }); }

/* ---------- Teilen ---------- */
akt.wEinstell = () => { A.offen['einstellungen/e-wo'] = true; geh('einstellungen'); setTimeout(() => { const e = $('#e-wo'); if (e) { e.open = true; e.scrollIntoView({ block: 'start' }); } }, 60); };
const rollen = [['bearbeiten', 'Kann alles bearbeiten und hochladen'], ['lesen', 'Kann nur ansehen']], meinName = (X) => (X.personen.find((x) => x.id === A.s.pIch) || {}).n || A.s.name || '';
akt.wTeilen = async (d) => {
  if (A.uebung) return toast('Im Übungsmodus lässt sich nichts teilen.'); const p = A.S.projekte[d.id]; await W.verbindungen(); if (p.cl ? !W.verbindung(p.cl.u) : !eigene()) return dialog({ titel: 'Mit Partnern teilen', html: '<p>Dafür brauchst du einmal ein eigenes, kostenloses Supabase-Projekt. Deine Partner melden sich dort mit E-Mail und Passwort an und sehen nur die Projekte, zu denen du sie einlädst.</p>', fuss: knopf('Supabase einrichten', 'wEinstell', { art: 'f' }) });
  dialog({ titel: 'Partner einladen', html: `<p>Dein Partner sieht Briefing, Aufgaben, Ideen, Dateien und Kommentare dieses Projekts. Budget, Rechnungen, Nutzungsrechte und deine Kundenliste bleiben bei dir.</p>${feld('wt-n', 'Dein Name, so sehen dich die anderen', meinName(P.lies(A.S, p.id)))}${wahl('wt-r', 'Was darf dein Partner?', rollen, 'bearbeiten')}`, fuss: knopf('Einladung erstellen', 'wTeilenLos', { art: 'f', icon: 'users', d: { id: p.id } }) });
};
const person = (pid, n, rolle, c) => setze('pteile', { id: `pe-${pid}-${ich()}`, p: pid, art: 'person', von: ich(), ts: Date.now(), n: n.slice(0, 60), uid: c.uid || '', rolle });
akt.wTeilenLos = async (d, el) => {
  const n = $('#wt-n').value.trim(), rolle = $('#wt-r').value; let p = A.S.projekte[d.id]; if (!n) throw new Error('Trag deinen Namen ein.'); el.disabled = true;
  try {
    const c = p.cl ? verb(p) : eigene(); if (!p.cl) { const k = W.zufall(32), r = await W.rpc(c, 'crm_raum', { p_art: 'projekt', p_probe: await W.probe(k) }); setze('projekte', { ...A.S.projekte[p.id], cl: { u: c.u, r, s: W.b64(k), rolle: 'besitzer' } }); p = A.S.projekte[p.id]; } const alt = A.S.pteile[`pe-${p.id}-${ich()}`]; if (!alt || alt.x || alt.n !== n) person(p.id, n, 'besitzer', c); neu(); await sichernJetzt();
    const code = await W.einladung(c, p.cl.r, roh(p), rolle, p.name, p.id), link = INNEN ? '' : `${location.origin}${location.pathname}#einladung=${code}`; wolkeAbgleich();
    dialog({ titel: 'Einladung ist fertig', html: `<p>Schick ${link ? 'diesen Link' : 'diesen Code'} an genau eine Person. Er gilt sieben Tage und nur einmal.</p>${feld('we-l', link ? 'Link' : 'Code', link || code, { zeilen: 4 })}<p class="mu sm">${link ? 'Dein Partner öffnet ihn im Browser. Oder er fügt ihn in seinem CRM Scraper unter „Kunden-Projekte“, „Einladung einlösen“ ein.' : 'Dein Partner fügt ihn in seinem CRM Scraper unter „Kunden-Projekte“, „Einladung einlösen“ ein.'} Wer ihn zuerst öffnet, bekommt Zugriff. Schick ihn deshalb nicht in Gruppen.</p>`, fuss: knopf('Kopieren', 'kopie', { icon: 'copy', art: 'f', d: { t: link || code } }) });
  } finally { el.disabled = false; }
};
akt.wMitglieder = async (d) => {
  const p = A.S.projekte[d.id], c = verb(p), L = await W.rpc(c, 'crm_mitglieder', { p_raum: p.cl.r }), X = P.lies(A.S, p.id); dialog({ titel: 'Zugriffe', html: `${(Array.isArray(L) ? L : []).map((m) => { const n = (X.personen.find((x) => x.uid === m.uid) || {}).n; return `<div class="kv"><span><b translate="no">${esc(m.ich ? 'Du' : n || 'Noch ohne Namen')}</b><br><span class="mu sm">${P.ROLLEN[m.rolle] || ''}</span></span>${m.rolle === 'besitzer' ? '' : knopf('Entfernen', 'wRaus', { art: 'k', icon: 'user-x', d: { id: p.id, u: m.uid } })}</div>`; }).join('')}<p class="mu sm">Wer entfernt wird, bekommt nichts Neues mehr. Was schon auf seinem Gerät liegt, kann er behalten haben.</p>`, fuss: knopf('Nicht mehr teilen', 'wEnde', { art: 'r', d: { id: p.id } }) + knopf('Partner einladen', 'wTeilen', { icon: 'users', art: 'f', d: { id: p.id } }) });
};
akt.wRaus = async (d) => { const p = A.S.projekte[d.id]; if (!(await frage('Zugriff entfernen?', 'Diese Person kann das Projekt dann nicht mehr öffnen.', 'Entfernen', { rot: true }))) return; await W.rpc(verb(p), 'crm_entfernen', { p_raum: p.cl.r, p_uid: d.u }); const x = P.lies(A.S, p.id).personen.find((y) => y.uid === d.u); if (x) setze('pteile', { ...A.S.pteile[`pe-${p.id}-${x.id}`], ab: 1 }); neu(); toast('Zugriff entfernt'); return akt.wMitglieder({ id: p.id }); };
akt.wEnde = async (d) => { const p = A.S.projekte[d.id]; if (!(await frage('Nicht mehr teilen?', 'Das Projekt bleibt bei dir. Bei Supabase wird es gelöscht, deine Partner kommen nicht mehr heran. Dateien, die nur in der Cloud liegen, lade vorher herunter.', 'Nicht mehr teilen', { rot: true }))) return; await projektLoesen(p); const { cl, ...r } = A.S.projekte[p.id]; setze('projekte', r); for (const x of P.lies(A.S, p.id).personen) if (x.id !== A.s.pIch) setze('pteile', { ...A.S.pteile[`pe-${p.id}-${x.id}`], ab: 1 }); neu(); toast('Das Projekt gehört wieder nur dir.'); };
akt.wVerlassen = async (d) => { const p = A.S.projekte[d.id]; if (!(await frage('Projekt verlassen?', `Du siehst „${p.name}“ dann nicht mehr. Für alle anderen bleibt es.`, 'Verlassen', { rot: true }))) return; await projektLoesen(p); raumWeg(A.S.projekte[p.id]); neu(); geh('projekte'); };

/* ---------- Einladung annehmen und anmelden ---------- */
const kontoFelder = (mail = '') => `${feld('wk-m', 'E-Mail', mail, { typ: 'email', ac: 'username' })}${feld('wk-p', 'Passwort', '', { typ: 'password', ac: 'current-password', hilfe: 'Mindestens 10 Zeichen. Nimm eines, das du sonst nirgends benutzt.' })}`;
const kontoLesen = (neuK) => { const mail = wert('wk-m').trim(), pass = wert('wk-p'); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) throw new Error('Prüf die E-Mail-Adresse.'); if (!pass || (neuK && pass.length < 10)) throw new Error('Das Passwort braucht mindestens 10 Zeichen.'); return { mail, pass, neu: neuK }; };
const MAILWEG = 'Supabase hat dir eine Mail geschickt. Klick dort auf den Link und melde dich danach hier an. Die Seite, die sich öffnet, darf leer sein. Kommt keine Mail, muss der Besitzer in Supabase „Confirm email“ ausschalten.';
akt.wEinloesen = async () => {
  if (A.uebung) return toast('Beende zuerst den Übungsmodus.'); let j; try { j = A.wolkeCode ? W.einladungLesen(A.wolkeCode) : null; } catch (e) { A.wolkeCode = ''; toast(e.message, [], 6000); }
  if (!j) return dialog({ titel: 'Einladung einlösen', html: feld('wc', 'Link oder Code von deinem Partner', '', { zeilen: 4 }), fuss: knopf('Weiter', 'wCode', { art: 'f' }) }); await W.verbindungen(); const c = W.verbindung(j.u);
  dialog({ titel: 'Einladung', html: `<p>Du bist eingeladen, am Projekt „<b translate="no">${esc(j.n)}</b>“ mitzuarbeiten.</p><p class="mu sm">Die Daten liegen verschlüsselt im Supabase-Projekt deines Partners: <span translate="no">${esc(j.u.slice(8))}</span>. Nimm nur Einladungen von Leuten an, die du kennst.</p>${feld('wn', 'Dein Name, so sehen dich die anderen', A.s.name || '')}${c ? '' : kontoFelder()}`, fuss: c ? knopf('Mitmachen', 'wBeitreten', { art: 'f', icon: 'check' }) : knopf('Ich habe schon ein Konto', 'wBeitreten', { d: { k: 'alt' } }) + knopf('Konto anlegen und mitmachen', 'wBeitreten', { art: 'f', icon: 'check', d: { k: 'neu' } }) });
};
akt.wCode = () => { A.wolkeCode = $('#wc').value; W.einladungLesen(A.wolkeCode); return akt.wEinloesen(); };
akt.wBeitreten = async (d, el) => {
  const j = W.einladungLesen(A.wolkeCode), n = $('#wn').value.trim(); if (!n) throw new Error('Trag deinen Namen ein.'); const da = A.S.projekte[j.p]; if (P.gueltig(da)) { A.wolkeCode = ''; schliessen(); toast('Dieses Projekt hast du schon.'); return geh('projekt', j.p); } el.disabled = true;
  try {
    let c = W.verbindung(j.u); if (!c) { c = await W.anmelden({ u: j.u, k: j.k, ...kontoLesen(d.k === 'neu') }); if (!c) return toast(MAILWEG, [], 20000); }
    const r = await W.rpc(c, 'crm_beitreten', { p_code: j.t }); await W.merkSetzen(r.raum, { seq: 0, u: {}, f: {}, frei: [], frisch: 1 }); A.wolkeCode = '';
    /* Platzhalter mit alter Zeit: Der echte Stand kommt gleich aus dem Bereich */
    A.S.projekte[j.p] = { id: j.p, name: j.n, kn: '', phase: 'idee', info: '', ab: '', bis: '', ts: Date.now(), cl: { u: j.u, r: r.raum, s: j.s, rolle: r.rolle }, u: da ? da.u + 1 : 1 }; await nurSichern('projekte'); if (r.rolle !== 'lesen') person(j.p, n, r.rolle, c); schliessen(); neu(); geh('projekt', j.p); toast('Willkommen im Projekt'); await wolkeAbgleich();
  } finally { el.disabled = false; }
};
akt.wLogin = (d) => { const p = P.projekte(A.S).find((x) => clOk(x) && x.cl.u === d.u), c = W.verbindung(d.u); dialog({ titel: 'Bei Supabase anmelden', html: `<p class="mu sm" translate="no">${esc(d.u.slice(8))}</p>${c || (p && p.cl.k) ? '' : feld('wk-k', 'Publishable key', '', { ph: 'sb_publishable_…', hilfe: 'Steht in Supabase unter „API Keys“. Oder lass dir eine neue Einladung schicken.' })}${kontoFelder(c ? c.mail : '')}`, fuss: knopf('Anmelden', 'wLoginLos', { art: 'f', d }) }); };
akt.wLoginLos = async (d, el) => { const c = W.verbindung(d.u), k = c ? c.k : $('#wk-k').value; el.disabled = true; try { await W.anmelden({ u: d.u, k, ...kontoLesen(false) }); schliessen(); await wolkeAbgleich(true); neu(); } finally { el.disabled = false; } };

/* ---------- Einstellungen ---------- */
export const wolkeStand = () => { const L = W.bekannt(); return !L.length ? 'Eigene Datenbank für alle Geräte und für Projekte mit Partnern' : Z.fehler ? '<span class="warn">Es gibt ein Problem</span>' : `Verbunden, zuletzt ${zeitText(Z.ts) || 'noch nie'}`; };
export function wolkeHtml() {
  const L = W.bekannt(), e = eigene(), neuS = e && Z.stand[e.u] && Z.stand[e.u].stand < SQL_STAND;
  const eine_ = (c) => `<div class="card pad col g8"><div class="row sp wrap"><span><b>${c.inhaber ? 'Deine Datenbank' : 'Datenbank von einem Partner'}</b><br><span class="mu sm" translate="no">${esc(c.u.slice(8))}, ${esc(c.mail)}</span></span>${knopf('Abmelden', 'wRausHier', { art: 'k', d: { u: c.u } })}</div>${c.inhaber ? `${schalter('Alle meine Daten hier abgleichen', 'Kunden, Rechnungen, Projekte und Dateien sind auf allen deinen Geräten gleich. Supabase sieht nur verschlüsselte Einträge.', !!c.ich, 'wIch', { u: c.u })}<div class="row wrap">${knopf('Weiteres Gerät verbinden', 'wGeraet', { icon: 'smartphone', art: 'k', d: { u: c.u } })}${knopf('SQL-Text kopieren', 'wSql', { icon: 'copy', art: 'k' })}<button class="link rot" data-a="wLeeren" data-u="${esc(c.u)}">Meine Daten bei Supabase löschen</button></div>` : ''}</div>`;
  return `<p>Supabase ist eine Datenbank im Internet. Du legst dort ein eigenes, kostenloses Projekt an. Alles wird auf deinem Gerät verschlüsselt, bevor es dorthin geht.</p>${A.uebung ? '<p class="warn">Im Übungsmodus nicht möglich.</p>' : ''}${Z.fehler ? `<div class="banner"><span>${esc(Z.fehler)}</span></div>` : ''}${neuS ? `<div class="banner"><span>Für diese Version muss der SQL-Text noch einmal ausgeführt werden. Deine Daten bleiben.</span></div>` : ''}${L.map(eine_).join('')}${L.length ? `<div class="row wrap">${knopf(Z.laeuft ? 'Abgleich läuft' : 'Jetzt abgleichen', 'wJetzt', { icon: 'refresh-cw', aus: Z.laeuft })}</div>` : ''}
  ${e ? '' : `<h3>Eigene Datenbank einrichten</h3><ol class="schritte"><li>Leg auf <a class="link" href="https://supabase.com/dashboard/new" target="_blank" rel="noopener noreferrer">supabase.com</a> ein Projekt an. Als Region passt „Central EU (Frankfurt)“.</li><li>Öffne dort den „SQL Editor“, füge diesen Text ein und klick auf „Run“.<br>${knopf('SQL-Text kopieren', 'wSql', { icon: 'copy', art: 'k' })}</li><li>Schalte unter „Authentication“, „Sign In / Providers“, „Email“ den Punkt „Confirm email“ aus. Sonst bekommen Partner keinen Zugang, weil Supabase ihnen keine Mail schickt.</li><li>Kopier unter „Project Settings“ die Projekt-Adresse und unter „API Keys“ den „Publishable key“ hierher.</li></ol>${feld('ws-u', 'Projekt-Adresse', '', { ph: 'https://….supabase.co' })}${feld('ws-k', 'Publishable key', '', { ph: 'sb_publishable_…', hilfe: 'Nie den „Secret key“. Die App lehnt ihn ab.' })}${kontoFelder(A.s.mail || '')}<div class="row wrap end">${knopf('Ich habe schon ein Konto', 'wVerbinden', { d: { k: 'alt' } })}${knopf('Konto anlegen und verbinden', 'wVerbinden', { art: 'f', d: { k: 'neu' } })}</div><p class="mu sm">Wer sich zuerst anmeldet, ist der Inhaber. Mach das deshalb gleich nach dem SQL-Text.</p><h3>Zweites Gerät</h3><p>Hier läuft die App schon woanders mit Supabase? Dann lass dir dort unter „Weiteres Gerät verbinden“ den Code zeigen.</p><div class="row">${knopf('Code eingeben', 'wGeraetEin', { icon: 'smartphone' })}</div>`}`;
}
akt.wSql = () => kopieren(SQL, 'SQL-Text kopiert');
akt.wVerbinden = async (d, el) => {
  if (A.uebung) throw new Error('Beende zuerst den Übungsmodus.'); const u = W.urlRein($('#ws-u').value); if (!u) throw new Error('Die Projekt-Adresse sieht so aus: https://….supabase.co'); const k = W.keyPruefen($('#ws-k').value), o = kontoLesen(d.k === 'neu'); el.disabled = true;
  try { const c = await W.anmelden({ u, k, ...o }); if (!c) return dialog({ titel: 'Noch ein Schritt', html: `<p>${MAILWEG}</p>`, fuss: knopf('Verstanden', 'zu', { art: 'f' }) }); return await verbunden(c); } finally { el.disabled = false; }
};
async function verbunden(c, still) { let st; try { st = await W.rpc(c, 'crm_start'); } catch (e) { await W.abmelden(c.u); throw e; } c.inhaber = st.inhaber; c.uid = st.uid; if (st.inhaber && c.ich == null) c.ich = true; await W.speichern(); neu(); if (!st.inhaber && !still) toast('Angemeldet. Die Datenbank gehört aber einem anderen Konto, du kannst hier nur bei geteilten Projekten mitmachen.', [], 12000); else toast('Verbunden. Deine Daten werden jetzt verschlüsselt abgeglichen.', [], 6000); return wolkeAbgleich(); }
wechsel.wIch = async (v, d) => { const c = W.verbindung(d.u); c.ich = !!v; await W.speichern(); if (v) await wolkeAbgleich(true); zeichne(); };
akt.wRausHier = async (d) => { if (!(await frage('Bei Supabase abmelden?', 'Auf diesem Gerät bleibt alles. Der Abgleich hört hier auf.', 'Abmelden'))) return; await W.abmelden(d.u); delete Z.stand[d.u]; Z.fehler = ''; zeichne(); toast('Abgemeldet'); };
akt.wLeeren = async (d) => { const c = W.verbindung(d.u); if (!(await frage('Deine Daten bei Supabase löschen?', 'Dein eigener Bereich mit Dateien wird dort gelöscht. Auf deinen Geräten bleibt alles, was dort schon liegt. Geteilte Projekte bleiben.', 'Löschen', { rot: true }))) return; c.ich = false; const r = c.raum; c.raum = ''; await W.speichern(); if (r) { await W.dateienWeg(c, r); await W.rpc(c, 'crm_raum_weg', { p_raum: r }); await W.merkSetzen(r, null); } zeichne(); toast('Gelöscht. Der Abgleich deiner Daten ist aus.'); };
akt.wGeraet = async (d) => { const c = W.verbindung(d.u), k = (await Ab.schluesselHolen()) || (await Ab.schluesselNeu()), t_ = W.geraeteCode(c, k); dialog({ titel: 'Weiteres Gerät verbinden', html: `<p>Öffne auf dem anderen Gerät die Einstellungen, „Supabase“, „Code eingeben“. Füge dort diesen Code ein und melde dich mit deinem Passwort an.</p>${feld('wg', 'Code', t_, { zeilen: 4 })}<p class="mu sm">Im Code steckt der Schlüssel zu deinen Daten, aber nicht dein Passwort. Gib ihn niemandem.</p>`, fuss: knopf('Code kopieren', 'kopie', { icon: 'copy', art: 'f', d: { t: t_ } }) }); };
akt.wGeraetEin = () => { if (A.uebung) throw new Error('Beende zuerst den Übungsmodus.'); dialog({ titel: 'Code vom ersten Gerät', html: `${feld('wg', 'Code', '', { zeilen: 4 })}${feld('wk-p', 'Dein Supabase-Passwort', '', { typ: 'password', ac: 'current-password' })}`, fuss: knopf('Verbinden', 'wGeraetLos', { art: 'f' }) }); };
akt.wGeraetLos = async (d, el) => {
  const j = W.geraeteLesen(wert('wg')), pass = wert('wk-p'); if (!pass) throw new Error('Trag dein Passwort ein.'); const alt = await Ab.schluesselHolen(), anders = !!alt && W.b64(alt) !== j.s; el.disabled = true;
  try { const c = await W.anmelden({ u: j.u, k: j.k, mail: j.mail, pass }); if (!c) throw new Error(MAILWEG); const st = await W.rpc(c, 'crm_start'), r = st.raeume.find((x) => x.art === 'ich'); if (r && !(await W.probeOk(W.ausB64(j.s), r.probe))) { await W.abmelden(j.u); throw new Error('Der Code passt nicht zu dieser Datenbank.'); } if (anders) { await Sp.geheim.set('abgleich', j.s); Sp.lokal.set('stand', null); } else if (!alt) await Sp.geheim.set('abgleich', j.s); schliessen(); await verbunden(c, true); toast(`${mehrz(A.L.length, 'Kunde ist', 'Kunden sind')} auf diesem Gerät.`, [], 6000); } finally { el.disabled = false; }
};
