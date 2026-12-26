/* Öffnen mit Fingerabdruck oder Gesicht. Das Gerät liefert über WebAuthn (Erweiterung PRF) nach der Prüfung einen geheimen Wert, damit wird der Datenschlüssel verschlüsselt abgelegt. Ohne Finger oder Gesicht ist er nicht lesbar, es ist also keine bloße Abfrage davor. Die PIN bleibt immer gültig. */
import { zufall, zu, auf } from './krypto.js';
const ZEIT = 60000;
export async function bioMoeglich() { try { return !!(window.isSecureContext && window.PublicKeyCredential && navigator.credentials && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; } }
async function ausPrf(wert) { const k = await crypto.subtle.importKey('raw', wert, 'HKDF', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: new TextEncoder().encode('crm-scraper-bio-1') }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
const prfWert = (c) => { const x = c && c.getClientExtensionResults().prf; return x && x.results && x.results.first ? new Uint8Array(x.results.first) : null; };
const fragen = async (id, salz) => prfWert(await navigator.credentials.get({ publicKey: { challenge: zufall(32), allowCredentials: [{ type: 'public-key', id, transports: ['internal'] }], userVerification: 'required', timeout: ZEIT, extensions: { prf: { eval: { first: salz } } } } }));
/* Ergebnis wird im Speicher abgelegt: Kennung, Salz und der verschlüsselte Datenschlüssel */
export async function bioAnlegen(roh) {
  const salz = zufall(32); let c;
  try { c = await navigator.credentials.create({ publicKey: { challenge: zufall(32), rp: { name: 'CRM Scraper' }, user: { id: zufall(16), name: 'CRM Scraper', displayName: 'CRM Scraper' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required' }, attestation: 'none', timeout: ZEIT, extensions: { prf: { eval: { first: salz } } } } }); } catch (e) { throw fehler(e); }
  const id = new Uint8Array(c.rawId), p = c.getClientExtensionResults().prf; if (!p || p.enabled === false) throw new Error('Dieses Gerät kann das noch nicht sicher genug. Nimm weiter die PIN.');
  let w = prfWert(c); if (!w) try { w = await fragen(id, salz); } catch (e) { throw fehler(e); }
  if (!w) throw new Error('Dieses Gerät kann das noch nicht sicher genug. Nimm weiter die PIN.');
  return { id, salz, ...(await zu(await ausPrf(w), roh)) };
}
export async function bioOeffnen(p) { let w; try { w = await fragen(p.id, p.salz); } catch (e) { throw fehler(e); } if (!w) throw new Error('Das hat nicht geklappt. Nimm deine PIN.'); try { return await auf(await ausPrf(w), p); } catch { throw new Error('Das hat nicht geklappt. Nimm deine PIN.'); } }
const fehler = (e) => new Error(e && e.name === 'NotAllowedError' ? 'Abgebrochen. Versuch es noch einmal oder nimm deine PIN.' : 'Das hat nicht geklappt. Nimm deine PIN.');
