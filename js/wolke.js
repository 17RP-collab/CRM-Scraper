/* Verbindung zu einer eigenen Supabase-Datenbank. Alles wird auf dem Gerät verschlüsselt, bevor es das Gerät verlässt.
 * Bereiche: „ich“ enthält die eigenen Daten für die eigenen Geräte, jedes geteilte Projekt hat einen eigenen Bereich mit eigenem Schlüssel. */
import { SAMMLUNGEN, leer } from './kern/modell.js';
import { projektRein, teilRein } from './kern/projekt.js';
import { zufall, b64, ausB64, schluessel, zu, auf } from './krypto.js';
import { geheim, dokLesen } from './speicher.js';
import { dateienVon } from './kern/papier.js';
const enc = new TextEncoder(), dec = new TextDecoder(), TEIL = 4e7, EIMER = 'crm';
export const urlOk = (u) => /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(u || '');
export const urlRein = (t) => { const m = /^(?:https:\/\/)?([a-z0-9]{20})(?:\.supabase\.co)?(?:[/?#].*)?$/.exec(String(t || '').trim().toLowerCase()) || /supabase\.com\/dashboard\/project\/([a-z0-9]{20})/.exec(String(t || '')); return m ? `https://${m[1]}.supabase.co` : ''; };
/* Nur der öffentliche Schlüssel darf in die App. Der geheime umgeht alle Regeln und wird abgelehnt. */
export function keyPruefen(k) {
  const t = String(k || '').trim(); if (/^sb_publishable_[\w-]{10,200}$/.test(t)) return t; if (/^sb_secret_/.test(t)) throw new Error('Das ist der geheime Schlüssel. Er darf niemals in eine App. Nimm den „Publishable key“, er beginnt mit sb_publishable_.');
  if (/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(t)) { let r = ''; try { r = JSON.parse(dec.decode(ausB64(t.split('.')[1]))).role; } catch { /* kein gültiger Schlüssel */ } if (r === 'anon') return t; if (r) throw new Error('Das ist der geheime Schlüssel „service_role“. Er darf niemals in eine App. Nimm den Schlüssel „anon public“.'); }
  throw new Error('Dieser Schlüssel passt nicht. Kopier in Supabase unter „API Keys“ den „Publishable key“.');
}

/* ---------- Anmeldung ---------- */
/* Gespeichert ist je Adresse { u, k, mail, uid, neu: Erneuerungs-Schlüssel, ich: eigene Daten abgleichen }, verschlüsselt auf dem Gerät. Das Passwort wird nie gespeichert. */
let V = null; const MARKE = {};
export const verbindungen = async () => { if (!V) { const x = await geheim.get('wolke'); V = Array.isArray(x) ? x.filter((c) => c && urlOk(c.u)) : []; } return V; };
export const bekannt = () => V || []; const merken = () => geheim.set('wolke', V && V.length ? V : null);
const fehler = (t, code = '') => Object.assign(new Error(t), { code });
function deute(st, j) {
  const m = String((j && (j.error_code || j.code || j.error)) || ''), t = String((j && (j.msg || j.message || j.error_description)) || '');
  if (/invalid_credentials|invalid_grant/.test(m) || /invalid login/i.test(t)) return fehler('E-Mail oder Passwort stimmt nicht.', 'passwort'); if (/email_not_confirmed/.test(m) || /not confirmed/i.test(t)) return fehler('Bestätige zuerst die Mail von Supabase in deinem Postfach.', 'mail'); if (/user_already_exists|email_exists/.test(m) || /already registered/i.test(t)) return fehler('Diese E-Mail hat dort schon ein Konto. Melde dich mit deinem Passwort an.', 'da'); if (/weak_password/.test(m)) return fehler('Das Passwort ist zu schwach. Nimm mindestens 10 Zeichen.', 'schwach'); if (/signup_disabled/.test(m)) return fehler('Neue Konten sind in diesem Supabase-Projekt ausgeschaltet.', 'zu');
  if (/PGRST202|42883/.test(m)) return fehler('Die Datenbank ist noch nicht eingerichtet. Führ zuerst den SQL-Text in Supabase aus.', 'sql'); if (t === 'einladung_ungueltig') return fehler('Diese Einladung ist abgelaufen oder schon benutzt. Lass dir eine neue schicken.', 'einladung'); if (t === 'nur_inhaber') return fehler('Nur wer die Datenbank eingerichtet hat, darf dort etwas anlegen.', 'inhaber'); if (t === 'kein_zugriff' || /42501/.test(m)) return fehler('Dafür hast du keinen Zugriff.', 'zugriff');
  if (st === 413 || /too large|exceeded the maximum/i.test(t)) return fehler('Die Datei ist für deinen Supabase-Tarif zu groß. Kostenlos gehen 50 MB.', 'gross'); if (st === 429) return fehler('Supabase bremst gerade. Versuch es in ein paar Minuten noch einmal.', 'bremse'); if (st === 401) return fehler('Die Anmeldung bei Supabase ist abgelaufen. Melde dich in den Einstellungen neu an.', 'login'); if (st >= 500) return fehler('Supabase antwortet gerade nicht. Kostenlose Projekte schlafen nach einer Woche ohne Nutzung ein, wecke es im Supabase-Dashboard auf.', 'netz'); return fehler(`Supabase meldet einen Fehler (${st}).`, 'fehler');
}
async function ruf(u, k, pfad, o = {}, marke = '') {
  if (!urlOk(u)) throw fehler('Die Adresse von Supabase stimmt nicht.'); let r; try { r = await fetch(u + pfad, { ...o, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store', headers: { apikey: k, ...(marke ? { Authorization: `Bearer ${marke}` } : {}), ...(o.headers || {}) } }); } catch { throw fehler('Supabase ist nicht erreichbar. Prüf die Adresse und dein Internet.', 'netz'); }
  if (!r.ok) throw deute(r.status, await r.json().catch(() => null)); return r;
}
const json = (o) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
function sitzung(c, j) { if (!j || !j.access_token || !j.refresh_token) return false; MARKE[c.u] = { t: String(j.access_token), bis: Date.now() + (Math.min(+j.expires_in || 3600, 86400) - 60) * 1000 }; c.neu = String(j.refresh_token); if (j.user && j.user.id) c.uid = String(j.user.id); return true; }
/* neu: Konto anlegen. Gibt false zurück, wenn erst die Mail bestätigt werden muss */
export async function anmelden({ u, k, mail, pass, neu = false }) {
  k = keyPruefen(k); await verbindungen(); const r = await (await ruf(u, k, neu ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password', json({ email: mail, password: pass }))).json(), c = { ...(V.find((x) => x.u === u) || {}), u, k, mail };
  if (!sitzung(c, r)) return false; V = [...V.filter((x) => x.u !== u), c]; await merken(); return c;
}
async function marke(c) {
  const m = MARKE[c.u]; if (m && m.bis > Date.now()) return m.t;
  /* Zwei Fenster dürfen nicht gleichzeitig erneuern, sonst sperrt Supabase die Anmeldung */
  const los = async () => { const x = MARKE[c.u]; if (x && x.bis > Date.now()) return x.t; const alt = ((await geheim.get('wolke')) || []).find((y) => y.u === c.u); if (alt && alt.neu) c.neu = alt.neu; if (!c.neu) throw deute(401); let j; try { j = await (await ruf(c.u, c.k, '/auth/v1/token?grant_type=refresh_token', json({ refresh_token: c.neu }))).json(); } catch (e) { if (['netz', 'bremse'].includes(e.code)) throw e; throw deute(401); } if (!sitzung(c, j)) throw deute(401); await merken(); return MARKE[c.u].t; };
  return navigator.locks ? navigator.locks.request('lcc-wolke-marke', los) : los();
}
const mit = async (c, pfad, o) => { try { return await ruf(c.u, c.k, pfad, o, await marke(c)); } catch (e) { if (e.code !== 'login' || !MARKE[c.u]) throw e; delete MARKE[c.u]; return ruf(c.u, c.k, pfad, o, await marke(c)); } };
export const rpc = async (c, name, o = {}) => { const r = await mit(c, `/rest/v1/rpc/${name}`, json(o)), t = await r.text(); return t ? JSON.parse(t) : null; };
export async function abmelden(u) { const c = (await verbindungen()).find((x) => x.u === u); if (!c) return; try { await mit(c, '/auth/v1/logout?scope=local', { method: 'POST' }); } catch { /* lokal trotzdem weg */ } delete MARKE[u]; V = V.filter((x) => x !== c); await merken(); }
export const speichern = merken;
export const verbindung = (u) => bekannt().find((c) => c.u === u) || null;

/* ---------- Verschlüsseln ---------- */
const packen = async (key, bytes) => { const { iv, ct } = await zu(key, bytes), u = new Uint8Array(12 + ct.length); u.set(iv); u.set(ct, 12); return u; }, oeffnen = (key, u) => auf(key, { iv: u.subarray(0, 12), ct: u.subarray(12) });
export const probe = async (roh) => b64(await packen(await schluessel(roh), enc.encode('CRM Scraper'))); export const probeOk = async (roh, p) => { try { return dec.decode(await oeffnen(await schluessel(roh), ausB64(p))) === 'CRM Scraper'; } catch { return false; } };
/* Kennung eines Datensatzes in der Cloud: eine Prüfsumme mit dem Schlüssel, damit auch die Namen nichts verraten */
const kennung = async (hm, t) => b64(new Uint8Array(await crypto.subtle.sign('HMAC', hm, enc.encode(t))).subarray(0, 24)), hmac = (roh) => crypto.subtle.importKey('raw', roh, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);

/* ---------- Abgleich eines Bereichs ---------- */
const merkName = (raum) => `wk-${raum}`; export const merk = async (raum) => ({ seq: 0, u: {}, f: {}, frei: [], ...((await geheim.get(merkName(raum))) || {}) }); export const merkSetzen = (raum, Z) => geheim.set(merkName(raum), Z);
/* Was in den Bereich gehört: [Sammlung, Datensatz] */
export function* eigenes(S) { for (const s of SAMMLUNGEN) for (const r of Object.values(S[s])) yield [s, r]; }
/* Partner sehen nie, was zu Geld oder Kundenkartei gehört: Kosten, Budget und Verknüpfungen bleiben hier */
export function* geteiltes(S, pid) { const p = S.projekte[pid]; if (p && !p.x) { const { budget, ...r } = projektRein(p) || {}; if (r.id) yield ['projekte', r]; } for (const t of Object.values(S.pteile)) if (t.p === pid && t.art !== 'kosten' && !(t.alt && t.alt.art === 'kosten') && !(t.g && t.g === pid && t.x)) { const r = teilRein(t); if (r) yield ['pteile', r]; } }
/* Empfangenes prüfen. Aus einem Projekt-Bereich kommen nur Teile genau dieses Projekts, und Eigenes bleibt stehen. */
/* frisch: gerade beigetreten. Dann gilt der Stand aus dem Bereich, auch wenn hier noch alte Grabsteine liegen. */
export function annehmen(S, { s, r } = {}, pid = '', frisch = false) {
  if (!r || typeof r !== 'object' || typeof r.id !== 'string') return null; if (!pid) return SAMMLUNGEN.includes(s) && Number.isFinite(r.u) ? [s, r] : null; const hoch = (x, alt) => (frisch && alt && alt.u >= x.u ? { ...x, u: alt.u + 1 } : x);
  if (s === 'projekte') { const x = r.id === pid && !r.x && projektRein(r), alt = S.projekte[pid]; if (!x || !alt || alt.x) return null; const { budget, ...y } = x; return ['projekte', { ...alt, ...hoch(y, alt) }]; }
  if (s !== 'pteile') return null; const x = teilRein(r), alt = S.pteile[r.id]; if (!x || x.p !== pid || x.art === 'kosten' || (alt && (alt.p !== pid || alt.art === 'kosten'))) return null; return ['pteile', hoch(x, alt)];
}
/* roh: Schlüssel, pid: Projekt oder leer für die eigenen Daten, uebernehmen(neue Datensätze) schreibt in den Speicher */
export async function bereich(c, raum, roh, S, { pid = '', schreiben = true, uebernehmen }) {
  const key = await schluessel(roh), hm = await hmac(roh), Z = await merk(raum.id); let neu = 0; if (raum.seq < Z.seq) { Z.seq = 0; Z.u = {}; Z.f = {}; } /* Datenbank wurde neu angelegt */
  for (let mehr = raum.seq > Z.seq; mehr;) {
    const L = await rpc(c, 'crm_lesen', { p_raum: raum.id, p_ab: Z.seq, p_anzahl: 500 }), Q = leer(); let n = 0;
    for (const z of L) { Z.seq = Math.max(Z.seq, +z.seq || 0); let o; try { o = JSON.parse(dec.decode(await oeffnen(key, ausB64(z.inhalt)))); } catch { continue; } const a = annehmen(S, o || {}, pid, !!Z.frisch); if (!a) continue; Q[a[0]][a[1].id] = a[1]; Z.u[`${a[0]}|${a[1].id}`] = Math.max(Z.u[`${a[0]}|${a[1].id}`] || 0, a[1].u); n++; }
    if (n) neu += await uebernehmen(Q); await merkSetzen(raum.id, Z); mehr = L.length === 500;
  }
  if (Z.frisch) { delete Z.frisch; await merkSetzen(raum.id, Z); }
  if (!schreiben) return { neu, raus: 0 };
  const P = []; for (const [s, r] of pid ? geteiltes(S, pid) : eigenes(S)) if (r.u > (Z.u[`${s}|${r.id}`] || 0)) P.push([s, r]); let raus = 0;
  for (let i = 0; i < P.length;) {
    const T = [], X = []; let g = 0; for (; i < P.length && X.length < 250 && g < 2e6; i++) { const [s, r] = P[i], inhalt = b64(await packen(key, enc.encode(JSON.stringify({ s, r })))); if (inhalt.length > 2.9e6) continue; g += inhalt.length; T.push({ id: await kennung(hm, `${s}|${r.id}`), u: Math.round(r.u), inhalt }); X.push([`${s}|${r.id}`, r.u]); }
    if (!T.length) break; const a = await rpc(c, 'crm_schreiben', { p_raum: raum.id, p_saetze: T }); for (const [k, u] of X) Z.u[k] = u; if (+a.von === Z.seq) Z.seq = +a.bis; raus += T.length; await merkSetzen(raum.id, Z);
  }
  return { neu, raus };
}

/* ---------- Dateien ---------- */
const pfad = (raum, dok, i) => `${raum}/${dok}.${i}`, teileZahl = (g) => Math.max(1, Math.ceil(g / TEIL)), obj = (p) => `/storage/v1/object/${EIMER}/${p}`;
const loesche = (c, P) => mit(c, `/storage/v1/object/${EIMER}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: P }) });
export async function dateiRauf(c, raum, roh, dok, f) { const key = await schluessel(roh), n = teileZahl(f.size); for (let i = 0; i < n; i++) await mit(c, obj(pfad(raum, dok, i)), { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'x-upsert': 'true' }, body: await packen(key, new Uint8Array(await f.slice(i * TEIL, (i + 1) * TEIL).arrayBuffer())) }); }
export async function dateiRunter(c, raum, roh, dok, { g, n, typ }) { const key = await schluessel(roh), T = []; for (let i = 0; i < teileZahl(g); i++) T.push(await oeffnen(key, new Uint8Array(await (await mit(c, obj(pfad(raum, dok, i)))).arrayBuffer()))); return new File(T, n || 'Datei', { type: typ || '' }); }
/* Hochladen, was fehlt, und wegräumen, was endgültig gelöscht ist. gehoert(dok) sagt, ob die Datei in diesen Bereich gehört. */
export async function dateien(c, raum, roh, S, gehoert, melde = () => {}) {
  const Z = await merk(raum); let n = 0; for (const d of dateienVon(S)) { if (!/^[\w-]{1,60}$/.test(d.id) || !gehoert(d.id)) continue; if (d.korb) continue; if (d.weg) { if (Z.f[d.id] > 0) { await loesche(c, Array.from({ length: Z.f[d.id] }, (_, i) => pfad(raum, d.id, i))); Z.f[d.id] = 0; await merkSetzen(raum, { ...(await merk(raum)), f: Z.f }); } continue; } if (Z.f[d.id]) continue; const f = await dokLesen(d.id); if (!f) continue; melde(f.name); await dateiRauf(c, raum, roh, d.id, f); Z.f[d.id] = teileZahl(f.size); await merkSetzen(raum, { ...(await merk(raum)), f: Z.f }); n++; }
  /* Links für Kunden: Die Kopie verschwindet nach Ablauf */
  const alt = (Z.frei || []).filter((x) => x.bis < Date.now()); if (alt.length) { await loesche(c, alt.map((x) => x.p)); await merkSetzen(raum, { ...(await merk(raum)), frei: Z.frei.filter((x) => x.bis >= Date.now()) }); } return n;
}
export const WOCHE = 604800, LINK_OK = /^(image\/(png|jpeg|webp|gif)|video\/(mp4|webm|quicktime)|application\/pdf)$/;
/* Unverschlüsselte Kopie mit einem Link, der sieben Tage gilt. Nur Bilder, Videos und PDF. */
export async function linkFuer(c, raum, f, typ) {
  if (!LINK_OK.test(typ)) throw fehler('Ein Link geht nur für Bilder, Videos und PDFs.'); const end = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov', 'application/pdf': 'pdf' }[typ], p = `${raum}/frei/${b64(zufall(18))}.${end}`;
  await mit(c, obj(p), { method: 'POST', headers: { 'Content-Type': typ }, body: f }); const Z = await merk(raum); await merkSetzen(raum, { ...Z, frei: [...Z.frei, { p, bis: Date.now() + WOCHE * 1000 }] });
  const j = await (await mit(c, `/storage/v1/object/sign/${EIMER}/${p}`, json({ expiresIn: WOCHE }))).json(), s = String(j.signedURL || j.signedUrl || ''), url = s.startsWith('https://') ? s : `${c.u}/storage/v1${s.startsWith('/') ? '' : '/'}${s}`; if (!url.startsWith(`${c.u}/storage/v1/`)) throw fehler('Der Link ließ sich nicht erstellen.'); return url;
}
/* Alle Dateien eines Bereichs löschen, bevor der Bereich selbst verschwindet */
export async function dateienWeg(c, raum) { for (const ordner of [raum, `${raum}/frei`]) for (let i = 0; i < 200; i++) { const L = await (await mit(c, `/storage/v1/object/list/${EIMER}`, json({ prefix: ordner, limit: 100, offset: 0 }))).json(), P = (Array.isArray(L) ? L : []).filter((x) => x && x.id).map((x) => `${ordner}/${x.name}`); if (!P.length) break; await loesche(c, P); } }

/* ---------- Codes ---------- */
const alsCode = (o) => b64(enc.encode(JSON.stringify(o))), lies = (t) => { try { return JSON.parse(dec.decode(ausB64(String(t).trim().replace(/^.*#(?:einladung|cloud)=/, '')))); } catch { return null; } };
const schl = (t) => { try { return ausB64(t).length === 32; } catch { return false; } };
export const geraeteCode = (c, roh) => alsCode({ w: 1, u: c.u, k: c.k, m: c.mail, s: b64(roh) });
export function geraeteLesen(t) { const j = lies(t); if (!j || j.w !== 1 || !urlOk(j.u) || !schl(j.s)) throw new Error('Der Code ist nicht vollständig. Bitte noch einmal kopieren.'); return { u: j.u, k: keyPruefen(j.k), mail: String(j.m || '').slice(0, 200), s: j.s }; }
export async function einladung(c, raum, roh, rolle, name, pid) { const t = b64(zufall(24)), h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t)))].map((x) => x.toString(16).padStart(2, '0')).join(''); await rpc(c, 'crm_einladen', { p_raum: raum, p_hash: h, p_rolle: rolle }); return alsCode({ e: 1, u: c.u, k: c.k, s: b64(roh), t, n: name, p: pid }); }
export function einladungLesen(t) { const j = lies(t); if (!j || j.e !== 1 || !urlOk(j.u) || !schl(j.s) || !/^[\w-]{32}$/.test(j.t || '') || !/^[\w-]{1,60}$/.test(j.p || '')) throw new Error('Die Einladung ist nicht vollständig. Bitte noch einmal kopieren.'); return { u: j.u, k: keyPruefen(j.k), s: j.s, t: j.t, p: j.p, n: String(j.n || '').slice(0, 120) }; }
export { zufall, b64, ausB64 };
