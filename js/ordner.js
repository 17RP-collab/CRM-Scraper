/* Tägliche Sicherung in einen Ordner auf dem Computer. Der Ordner wird einmal ausgewählt, die App darf nur in diesen einen Ordner schreiben. */
import { kv, geheim, lokal } from './speicher.js';
import * as Kr from './krypto.js';
import { tagKey } from './kern/zeit.js';
import { behalte } from './kern/datei.js';
export const moeglich = () => 'showDirectoryPicker' in window;
const NAME = /^CRM-Scraper-Sicherung-(\d{4}-\d\d-\d\d)\.json$/;
/* Der Schlüssel wird einmal aus dem Passwort verpackt. So braucht die App das Passwort danach nicht mehr und speichert es auch nicht. */
export const paket = async (roh, h, S) => JSON.stringify({ app: 'CRM Scraper', art: 'sicherung', v: 1, ts: Date.now(), runden: h.runden, salz: h.salz, iv: h.iv, ct: h.ct, inhalt: Kr.b64(await Kr.dateiPacken(roh, { v: 1, data: S })) });
export async function kopfAus(passwort) { const roh = Kr.zufall(32), h = await Kr.einpacken(roh, passwort); return { roh, h: { runden: h.runden, salz: Kr.b64(h.salz), iv: Kr.b64(h.iv), ct: Kr.b64(h.ct) } }; }
export async function einrichten(ordner, passwort) { const { roh, h } = await kopfAus(passwort); await geheim.set('ordner', { roh: Kr.b64(roh), h }); await kv.set('ordner', ordner); lokal.set('ordner', { name: String(ordner.name).slice(0, 80), tag: '' }); }
export const stand = () => lokal.get('ordner');
export async function aus() { await kv.set('ordner', null); await geheim.set('ordner', null); lokal.set('ordner', null); }
/* Rückgabe: '' nichts zu tun, 'ok' geschrieben, 'recht' Chrome will erst gefragt werden, 'fehler' Ordner nicht erreichbar */
export async function sichern(S, fragen = false, sofort = false) {
  const st = stand(); if (!st || !moeglich()) return ''; const heute = tagKey(); if (st.tag === heute && !sofort) return ''; if (!Object.values(S.kunden).some((x) => !x.x)) return '';
  const o = await kv.get('ordner'), g = await geheim.get('ordner'); if (!o || !g) return 'fehler'; const recht = { mode: 'readwrite' };
  try {
    if ((await o.queryPermission(recht)) !== 'granted' && !(fragen && (await o.requestPermission(recht)) === 'granted')) return 'recht';
    const d = await (await o.getFileHandle(`CRM-Scraper-Sicherung-${heute}.json`, { create: true })).createWritable(); await d.write(await paket(Kr.ausB64(g.roh), g.h, S)); await d.close(); lokal.set('ordner', { ...st, tag: heute, ts: Date.now() });
    const tage = []; for await (const [n, h] of o.entries()) if (h.kind === 'file' && NAME.test(n)) tage.push(NAME.exec(n)[1]); const b = behalte(tage); for (const t of tage) if (!b.has(t)) await o.removeEntry(`CRM-Scraper-Sicherung-${t}.json`).catch(() => {});
    return 'ok';
  } catch (e) { console.warn(e); return 'fehler'; }
}
