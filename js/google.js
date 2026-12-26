/* Google: Anmeldung per Weiterleitung, Drive (eigener App-Ordner, dazu nur Dateien, die diese App selbst angelegt hat oder die ausgewählt wurden), Kalender, Mail-Versand und auf Wunsch die Kopfzeilen neuer Mails. Nur aktiv, wenn eingeschaltet. */
import { lokal } from './speicher.js';
import { b64, zufall } from './krypto.js';
import { mailBauen, alsRaw } from './kern/mailbau.js';
const D = 'https://www.googleapis.com/drive/v3/files', U = 'https://www.googleapis.com/upload/drive/v3/files', K = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
export const konf = () => ({ id: '', drive: false, kal: false, mail: false, datei: false, antwort: false, ...lokal.get('google', {}) });
export const an = (was) => { const k = konf(); return !!(k.id && k[was]); };
const RECHT = { drive: 'drive.appdata', kal: 'calendar.events', mail: 'gmail.send', datei: 'drive.file', antwort: 'gmail.metadata' }, WAS = Object.keys(RECHT);
const fehlt = (k) => WAS.some((x) => k[x] && !bereit(x)), heim = () => location.origin + location.pathname;
const token = () => { try { const t = JSON.parse(sessionStorage.getItem('lcc.token')); return t && t.bis > Date.now() + 6e4 ? t : null; } catch { return null; } };
export const bereit = (was) => { const t = token(); return !!(t && (!was || t.scope.split(' ').some((x) => x.endsWith('/' + (RECHT[was] || RECHT.drive))))); };
export const noetig = () => { const k = konf(); return !!k.id && fehlt(k); };
export function anmelden(still, wahl) {
  const k = konf(), state = b64(zufall(16)), scope = WAS.filter((x) => k[x]).map((x) => 'https://www.googleapis.com/auth/' + RECHT[x]).join(' ');
  if (!k.id || !scope) return false;
  sessionStorage.setItem('lcc.state', state); if (still) sessionStorage.setItem('lcc.still', String(Date.now()));
  const q = new URLSearchParams({ client_id: k.id, redirect_uri: heim(), response_type: 'token', scope, state, include_granted_scopes: 'true' }); if (still) q.set('prompt', 'none'); else if (wahl) q.set('prompt', 'select_account'); if (lokal.get('gHinweis') && (still || noetig())) q.set('login_hint', lokal.get('gHinweis'));
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + q); return true;
}
/* Welches Google-Konto? Ohne diesen Hinweis fragt Google bei mehreren Konten auf dem Handy jedes Mal nach. Bleibt auf dem Gerät. */
export async function kontoMerken() { if (lokal.get('gHinweis') || !bereit('drive')) return; try { const j = await (await ruf('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)')).json(); if (j.user && j.user.emailAddress) lokal.set('gHinweis', String(j.user.emailAddress).slice(0, 200)); } catch { /* geht auch ohne */ } }
/* still erneuern nur nach einer ersten erlaubten Anmeldung, höchstens alle 10 Minuten. frueh: beim Öffnen schon, wenn die Anmeldung bald abläuft */
const baldAb = () => { const t = token(); return !!t && t.bis < Date.now() + 25 * 6e4; };
export const stillMoeglich = (frueh) => navigator.onLine && (noetig() || (frueh && !!konf().id && baldAb())) && lokal.get('googleOk') && Date.now() - +(sessionStorage.getItem('lcc.still') || 0) > 6e5;
/* Rückkehr von Google auswerten. Gibt '' oder eine Meldung zurück. */
export function rueckkehr(hash) {
  const p = new URLSearchParams(String(hash).replace(/^[#?]/, '')); if (!p.has('state') || !(p.has('access_token') || p.has('error') || p.has('picked_file_ids') || p.has('code'))) return null;
  const soll = sessionStorage.getItem('lcc.state'); sessionStorage.removeItem('lcc.state'); if (!soll || soll !== p.get('state')) return 'Die Anmeldung bei Google passte nicht zu dieser Seite. Bitte noch einmal verbinden.';
  if (p.has('error')) { if (/interaction|login|consent|account/.test(p.get('error'))) { lokal.set('googleOk', null); return ''; } return p.get('error') === 'access_denied' ? 'Du hast den Zugriff bei Google nicht erlaubt.' : 'Google hat die Anmeldung abgelehnt.'; }
  /* Rückkehr aus der Dateiauswahl für das Team: Die Freigabe gilt für das Konto und diese App, der Code selbst wird nicht gebraucht */
  const wahl = sessionStorage.getItem('lcc.wahl'); sessionStorage.removeItem('lcc.wahl'); if (wahl) { lokal.set('teamGewaehlt', String(p.get('picked_file_ids') || '').split(',').filter((x) => /^[\w-]{10,120}$/.test(x)).slice(0, 10)); if (!p.has('access_token')) return ''; }
  if (!p.has('access_token')) return 'Google hat keine Anmeldung zurückgegeben. Bitte noch einmal verbinden.';
  sessionStorage.setItem('lcc.token', JSON.stringify({ t: p.get('access_token'), bis: Date.now() + (+p.get('expires_in') || 3600) * 1000, scope: p.get('scope') || '' })); lokal.set('googleOk', 1);
  const k = konf(); if (fehlt(k)) return 'Bei Google fehlt noch ein Häkchen. Bitte neu verbinden und alle Häkchen setzen.'; return '';
}
export const abmelden = () => { sessionStorage.removeItem('lcc.token'); lokal.set('googleOk', null); };
async function ruf(url, o = {}) {
  const t = token(); if (!t) throw Object.assign(new Error('Bitte Google neu verbinden.'), { code: 'login' });
  let r; try { r = await fetch(url, { ...o, headers: { ...(o.headers || {}), Authorization: 'Bearer ' + t.t }, cache: 'no-store', signal: AbortSignal.timeout(45000) }); } catch { throw Object.assign(new Error('Keine Verbindung zu Google.'), { code: 'netz' }); }
  if (r.status === 401) { sessionStorage.removeItem('lcc.token'); throw Object.assign(new Error('Bitte Google neu verbinden.'), { code: 'login' }); }
  if (!r.ok) { const txt = await r.text().catch(() => ''); throw Object.assign(new Error(/accessNotConfigured|has not been used/.test(txt) ? 'In der Google Cloud ist die Schnittstelle noch nicht eingeschaltet.' : /storageQuota/.test(txt) ? 'Dein Google Drive ist voll.' : `Google meldet Fehler ${r.status}.`), { code: r.status }); }
  return r;
}
export async function dateien() { const out = []; let seite = ''; do { const j = await (await ruf(`${D}?spaces=appDataFolder&pageSize=100&fields=nextPageToken,files(id,name,modifiedTime,size)${seite ? '&pageToken=' + encodeURIComponent(seite) : ''}`)).json(); out.push(...(j.files || [])); seite = j.nextPageToken; } while (seite); return out; }
export const holen = async (id) => new Uint8Array(await (await ruf(`${D}/${encodeURIComponent(id)}?alt=media`)).arrayBuffer());
export async function ablegen(name, bytes, id) {
  if (id) return (await ruf(`${U}/${encodeURIComponent(id)}?uploadType=media&fields=id,modifiedTime`, { method: 'PATCH', headers: { 'Content-Type': 'application/octet-stream' }, body: bytes })).json();
  const g = 'lcc' + b64(zufall(12)), body = new Blob([`--${g}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: ['appDataFolder'] })}\r\n--${g}\r\nContent-Type: application/octet-stream\r\n\r\n`, bytes, `\r\n--${g}--`]);
  return (await ruf(`${U}?uploadType=multipart&fields=id,modifiedTime`, { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + g }, body })).json();
}
/* ---------- Team: zwei Dateien in einem eigenen Ordner. Die App sieht nur, was sie selbst angelegt hat oder was dort ausgewählt wurde. ---------- */
const NAME = 'CRM Scraper Team', jsn = { 'Content-Type': 'application/json' };
async function ordner() { const q = new URLSearchParams({ q: `name = '${NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`, fields: 'files(id)', pageSize: '1' }), da = ((await (await ruf(`${D}?${q}`)).json()).files || [])[0]; return da ? da.id : (await (await ruf(`${D}?fields=id`, { method: 'POST', headers: jsn, body: JSON.stringify({ name: NAME, mimeType: 'application/vnd.google-apps.folder' }) })).json()).id; }
export async function teamDatei(name) { return (await (await ruf(`${D}?fields=id`, { method: 'POST', headers: jsn, body: JSON.stringify({ name, mimeType: 'application/octet-stream', parents: [await ordner()] }) })).json()).id; }
/* Nur diese eine Datei für genau dieses Google-Konto freigeben */
export const freigeben = (id, mail, rolle) => ruf(`${D}/${encodeURIComponent(id)}/permissions?sendNotificationEmail=false&fields=id`, { method: 'POST', headers: jsn, body: JSON.stringify({ type: 'user', role: rolle, emailAddress: mail }) });
export const stand = async (id) => { const j = await (await ruf(`${D}/${encodeURIComponent(id)}?fields=modifiedTime,size,trashed`)).json(); return { zeit: j.trashed ? '' : String(j.modifiedTime || ''), groesse: +j.size || 0 }; };
/* Google fragt einmal, welche Dateien die App öffnen darf. Vorgeschlagen werden nur die beiden Team-Dateien. */
export function dateienWaehlen(ids, art = 'code') {
  const k = konf(), state = b64(zufall(16)); if (!k.id) throw new Error('Die Google Client-ID fehlt noch.'); sessionStorage.setItem('lcc.state', state); sessionStorage.setItem('lcc.wahl', '1'); sessionStorage.setItem('lcc.weg', location.hash);
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: k.id, redirect_uri: heim(), response_type: art, scope: 'https://www.googleapis.com/auth/' + RECHT.datei, state, prompt: 'consent', trigger_onepick: 'true', allow_multiple: 'true', file_ids: ids.join(',') }));
}
/* Tabelle in Google Sheets anlegen: Drive wandelt die Excel-Datei beim Hochladen um */
export async function tabelle(name, bytes, typ) {
  const g = 'lcc' + b64(zufall(12)), body = new Blob([`--${g}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, mimeType: 'application/vnd.google-apps.spreadsheet' })}\r\n--${g}\r\nContent-Type: ${typ}\r\n\r\n`, bytes, `\r\n--${g}--`]);
  const j = await (await ruf(`${U}?uploadType=multipart&fields=id`, { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + g }, body })).json(); return /^[\w-]{10,120}$/.test(j.id || '') ? `https://docs.google.com/spreadsheets/d/${j.id}/edit` : '';
}
/* ---------- Antworten erkennen: nur Absender, Betreff und Datum neuer Mails im Posteingang, nie der Inhalt ---------- */
const P = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';
export async function posteingang(bekannt, max = 40) {
  const L = ((await (await ruf(`${P}?labelIds=INBOX&maxResults=${max}`)).json()).messages || []).map((m) => String(m.id)).filter((id) => /^[\w-]{6,40}$/.test(id) && !bekannt.has(id)), out = [];
  for (const id of L) { const j = await (await ruf(`${P}/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&fields=id,internalDate,payload(headers)`)).json(), h = Object.fromEntries((((j.payload || {}).headers) || []).map((x) => [String(x.name).toLowerCase(), String(x.value)])); out.push({ id, von: (/<([^<>\s]+@[^<>\s]+)>\s*$/.exec(h.from || '') || [])[1] || (h.from || '').trim(), betreff: (h.subject || '').slice(0, 200), ts: +j.internalDate || 0 }); }
  return out;
}
export const entfernen = (id) => ruf(`${D}/${encodeURIComponent(id)}`, { method: 'DELETE' });
/* Kalender: Termine von bis, für freie Zeiten und die Terminliste */
export async function termine(von, bis) {
  const q = new URLSearchParams({ timeMin: new Date(von).toISOString(), timeMax: new Date(bis).toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '250' });
  const j = await (await ruf(`${K}?${q}`)).json();
  return (j.items || []).filter((e) => e.status !== 'cancelled' && !(e.attendees || []).some((a) => a.self && a.responseStatus === 'declined')).map((e) => ({ id: e.id, titel: e.summary || 'Termin', ganz: !!(e.start && e.start.date), s: +new Date(e.start.dateTime || e.start.date + 'T00:00'), e: +new Date(e.end.dateTime || e.end.date + 'T00:00'), frei: e.transparency === 'transparent', k: ((e.extendedProperties || {}).private || {}).lccKunde || '', ref: ((e.extendedProperties || {}).private || {}).lccEintrag || '' }));
}
/* ref verhindert doppelte Termine beim zweiten Klick */
export async function terminAnlegen({ ref, k, titel, text, von, bis, rueckruf }) {
  const q = new URLSearchParams({ privateExtendedProperty: 'lccEintrag=' + ref, maxResults: '1' }), da = ((await (await ruf(`${K}?${q}`)).json()).items || [])[0];
  const body = JSON.stringify({ summary: titel, description: text, start: { dateTime: new Date(von).toISOString() }, end: { dateTime: new Date(bis).toISOString() }, extendedProperties: { private: { lccEintrag: ref, lccKunde: k } }, ...(rueckruf ? { transparency: 'transparent', reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 0 }] } } : {}) });
  return (await ruf(da ? `${K}/${encodeURIComponent(da.id)}` : K, { method: da ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body })).json();
}
export const terminLoeschen = async (ref) => { const q = new URLSearchParams({ privateExtendedProperty: 'lccEintrag=' + ref, maxResults: '5' }); for (const e of (await (await ruf(`${K}?${q}`)).json()).items || []) await ruf(`${K}/${encodeURIComponent(e.id)}`, { method: 'DELETE' }); };
/* Eine Mail senden, immer nur nach einem Klick auf genau diese Mail. Bricht die Leitung ab, ist unklar, ob sie raus ist, deshalb nie von selbst wiederholen. */
export async function mailSenden(m) {
  const raw = alsRaw(mailBauen(m)); try { await ruf('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ raw }) }); }
  catch (e) { if (e.code === 'netz') e.message = 'Die Verbindung ist abgebrochen. Schau in Gmail unter „Gesendet“, ob die Mail raus ist, bevor du es noch einmal versuchst.'; else if (e.code === 429) e.message = 'Gmail nimmt gerade keine weiteren Mails an. Warte eine Weile.'; throw e; }
}
