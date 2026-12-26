/* Verschlüsselung: AES-GCM 256, PIN mit PBKDF2 */
const enc = new TextEncoder(), dec = new TextDecoder();
export const zufall = (n) => crypto.getRandomValues(new Uint8Array(n));
export const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const ausB64 = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export const schluessel = (roh) => crypto.subtle.importKey('raw', roh, 'AES-GCM', false, ['encrypt', 'decrypt']);
export async function zu(key, bytes) { const iv = zufall(12); return { iv, ct: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes)) }; }
export const auf = async (key, p) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: p.iv }, key, p.ct));
export const zuJson = (key, o) => zu(key, enc.encode(JSON.stringify(o)));
export const aufJson = async (key, p) => JSON.parse(dec.decode(await auf(key, p)));
export const RUNDEN = 600000;
async function ausPin(pin, salz, runden) { const k = await crypto.subtle.importKey('raw', enc.encode(pin.normalize('NFC')), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salz, iterations: runden }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
export async function einpacken(roh, pin) { const salz = zufall(16); return { art: 'pin', salz, runden: RUNDEN, ...(await zu(await ausPin(pin, salz, RUNDEN), roh)) }; }
export async function auspacken(p, pin) { try { return await auf(await ausPin(pin, p.salz, p.runden), p); } catch { return null; } }
const strom = async (bytes, s) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(s)).arrayBuffer());
/* Datei: Kennung LCC1, 12 Byte Startwert, verschlüsselter gepackter Inhalt */
const KENN = enc.encode('LCC1');
export async function dateiPacken(roh, o) { const { iv, ct } = await zu(await schluessel(roh), await strom(enc.encode(JSON.stringify(o)), new CompressionStream('gzip'))); const u = new Uint8Array(16 + ct.length); u.set(KENN); u.set(iv, 4); u.set(ct, 16); return u; }
export async function dateiLesen(roh, u8) {
  if (dec.decode(u8.subarray(0, 4)) !== 'LCC1') throw new Error('Das ist keine Datei vom CRM Scraper.');
  let p; try { p = await auf(await schluessel(roh), { iv: u8.subarray(4, 16), ct: u8.subarray(16) }); } catch { throw new Error('Der Schlüssel passt nicht zu dieser Datei.'); }
  return JSON.parse(dec.decode(await strom(p, new DecompressionStream('gzip'))));
}
