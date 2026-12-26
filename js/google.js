/* Google: Anmeldung per Weiterleitung, Drive (nur eigener App-Ordner), Kalender und Mail-Versand (nur senden, nicht lesen). Nur aktiv, wenn eingeschaltet. */
import { lokal } from './speicher.js';
import { b64, zufall } from './krypto.js';
import { mailBauen, alsRaw } from './kern/mailbau.js';
const D = 'https://www.googleapis.com/drive/v3/files', U = 'https://www.googleapis.com/upload/drive/v3/files', K = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
export const konf = () => lokal.get('google', { id: '', drive: false, kal: false, mail: false });
export const an = (was) => { const k = konf(); return !!(k.id && k[was]); };
const fehlt = (k) => ['drive', 'kal', 'mail'].some((x) => k[x] && !bereit(x)), heim = () => location.origin + location.pathname;
const token = () => { try { const t = JSON.parse(sessionStorage.getItem('lcc.token')); return t && t.bis > Date.now() + 6e4 ? t : null; } catch { return null; } };
export const bereit = (was) => { const t = token(); return !!(t && (!was || t.scope.includes({ kal: 'calendar', mail: 'gmail.send' }[was] || 'drive.appdata'))); };
export const noetig = () => { const k = konf(); return !!k.id && fehlt(k); };
export function anmelden(still) {
  const k = konf(), state = b64(zufall(16)), scope = [k.drive && 'https://www.googleapis.com/auth/drive.appdata', k.kal && 'https://www.googleapis.com/auth/calendar.events', k.mail && 'https://www.googleapis.com/auth/gmail.send'].filter(Boolean).join(' ');
  if (!k.id || !scope) return false;
  sessionStorage.setItem('lcc.state', state); if (still) sessionStorage.setItem('lcc.still', String(Date.now()));
  const q = new URLSearchParams({ client_id: k.id, redirect_uri: heim(), response_type: 'token', scope, state, include_granted_scopes: 'true' }); if (still) q.set('prompt', 'none'); if (lokal.get('gHinweis') && (still || noetig())) q.set('login_hint', lokal.get('gHinweis'));
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + q); return true;
}
/* Welches Google-Konto? Ohne diesen Hinweis fragt Google bei mehreren Konten auf dem Handy jedes Mal nach. Bleibt auf dem Gerät. */
export async function kontoMerken() { if (lokal.get('gHinweis') || !bereit('drive')) return; try { const j = await (await ruf('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)')).json(); if (j.user && j.user.emailAddress) lokal.set('gHinweis', String(j.user.emailAddress).slice(0, 200)); } catch { /* geht auch ohne */ } }
/* still erneuern nur nach einer ersten erlaubten Anmeldung, höchstens alle 10 Minuten. frueh: beim Öffnen schon, wenn die Anmeldung bald abläuft */
const baldAb = () => { const t = token(); return !!t && t.bis < Date.now() + 25 * 6e4; };
export const stillMoeglich = (frueh) => navigator.onLine && (noetig() || (frueh && !!konf().id && baldAb())) && lokal.get('googleOk') && Date.now() - +(sessionStorage.getItem('lcc.still') || 0) > 6e5;
/* Rückkehr von Google auswerten. Gibt '' oder eine Meldung zurück. */
export function rueckkehr(hash) {
  const p = new URLSearchParams(hash.replace(/^#/, '')); if (!p.has('state') || !(p.has('access_token') || p.has('error'))) return null;
  const soll = sessionStorage.getItem('lcc.state'); sessionStorage.removeItem('lcc.state'); if (!soll || soll !== p.get('state')) return 'Die Anmeldung bei Google passte nicht zu dieser Seite. Bitte noch einmal verbinden.';
  if (p.has('error')) { if (/interaction|login|consent|account/.test(p.get('error'))) { lokal.set('googleOk', null); return ''; } return p.get('error') === 'access_denied' ? 'Du hast den Zugriff bei Google nicht erlaubt.' : 'Google hat die Anmeldung abgelehnt.'; }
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
