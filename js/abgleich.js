/* Abgleich Mac und Handy: jedes Gerät schreibt nur seine eigene verschlüsselte Datei und liest die anderen */
import { zusammen, zurueckholen, SAMMLUNGEN } from './kern/modell.js';
import { dateiPacken, dateiLesen, b64, ausB64, zufall } from './krypto.js';
import { geheim, lokal, dokLesen, dokWeg } from './speicher.js';
import { dateienVon } from './kern/papier.js';
import { tagKey } from './kern/zeit.js';
import { behalte } from './kern/datei.js';
import * as G from './google.js';
/* Nur eigene Dateien. Eine andere App mit derselben Client-ID darf im gleichen Ordner liegen. */
const dateien = async () => (await G.dateien()).filter((f) => f.name.startsWith('crm-'));
export const geraet = () => { let g = lokal.get('geraet'); if (!g) { const handy = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent); g = { id: b64(zufall(9)).replace(/[-_]/g, 'x'), art: handy ? 'handy' : 'mac', name: handy ? 'Handy' : 'Mac' }; lokal.set('geraet', g); } return g; };
export const schluesselHolen = async () => { const s = await geheim.get('abgleich'); return s ? ausB64(s) : null; };
export async function schluesselNeu() { const r = zufall(32); await geheim.set('abgleich', b64(r)); return r; }
export async function koppelCode() { const r = (await schluesselHolen()) || (await schluesselNeu()); return b64(new TextEncoder().encode(JSON.stringify({ s: b64(r), c: G.konf().id }))); }
const CID = '.apps.googleusercontent.com'; export const idOk = (id) => /^[\w-]+\.apps\.googleusercontent\.com$/.test(id);
/* Zwei Arten: { s, c } dauerhaft mit dem Schlüssel, { n, e, c } einmal gültig aus „Handy verbinden“ */
export function codeLesen(code) {
  try {
    const t = String(code).trim().replace(/^.*koppeln=/, ''), m = /^2\.([\w-]{16})\.([\w-]{43})\.([\w-]+)$/.exec(t); if (m) return { n: m[1], e: m[2], c: m[3] + CID };
    const j = JSON.parse(new TextDecoder().decode(ausB64(t))); if (ausB64(j.s).length !== 32 || (j.c && !idOk(String(j.c)))) throw 0; return { s: j.s, c: j.c ? String(j.c) : '' };
  } catch { throw new Error('Der Code ist nicht vollständig. Bitte noch einmal kopieren.'); }
}
export async function koppeln(code) {
  const j = codeLesen(code); if (!j.s) throw new Error('Der Code ist nicht vollständig. Bitte noch einmal kopieren.');
  await geheim.set('abgleich', j.s); lokal.set('stand', null); if (j.c) lokal.set('google', { ...G.konf(), id: j.c, drive: true });
}
/* Handy verbinden: Der Schlüssel liegt kurz im eigenen Google Drive, verschlossen mit einem Einmal-Schlüssel, der nur im QR-Code steht. Wer nur den Code oder nur das Google-Konto hat, kommt nicht an die Daten. */
export const KOPPEL_MS = 9e5; const KOPPEL = /^crm-koppel-([\w-]{16})\.lcc$/;
export async function einmalAn() {
  const k = (await schluesselHolen()) || (await schluesselNeu()), n = b64(zufall(12)), e = zufall(32); for (const f of await dateien()) if (KOPPEL.test(f.name)) await G.entfernen(f.id);
  const r = await G.ablegen(`crm-koppel-${n}.lcc`, await dateiPacken(e, { v: 1, ts: Date.now(), s: b64(k) })); return { id: r.id, code: ['2', n, b64(e), G.konf().id.replace(CID, '')].join('.') };
}
export const einmalOffen = async (id) => (await dateien()).some((f) => f.id === id);
export async function einmalHolen({ n, e }) {
  const f = (await dateien()).find((x) => x.name === `crm-koppel-${n}.lcc`); if (!f) throw Object.assign(new Error('Zu diesem Code liegt nichts bereit. Wähle bei Google dasselbe Konto wie am Computer und lass dir dort einen neuen Code zeigen.'), { code: 'konto' });
  const j = await dateiLesen(ausB64(e), await G.holen(f.id)); if (!j || j.v !== 1 || ausB64(String(j.s)).length !== 32) throw new Error('Der Code ist nicht vollständig. Bitte noch einmal kopieren.');
  if (Date.now() - j.ts > KOPPEL_MS + 6e4) { await G.entfernen(f.id).catch(() => {}); throw new Error('Der Code ist abgelaufen. Lass dir am Computer einen neuen zeigen.'); }
  await geheim.set('abgleich', j.s); lokal.set('stand', null); await G.entfernen(f.id).catch(() => {});
}
const paket = (S) => { const g = geraet(); return { v: 1, ger: g.id, art: g.art, name: g.name, ts: Date.now(), data: Object.fromEntries(SAMMLUNGEN.map((s) => [s, S[s]])) }; };
export const alsDatei = async (S) => dateiPacken((await schluesselHolen()) || (await schluesselNeu()), paket(S));
function einlesen(S, j) {
  if (!j || j.v !== 1 || !j.data) throw new Error('Diese Datei stammt aus einer neueren Version. Bitte die App neu laden.');
  const n = zusammen(S, j.data), a = lokal.get('andere', {}); if (j.ger !== geraet().id) { a[j.ger] = { name: String(j.name).slice(0, 30), art: j.art, ts: j.ts }; lokal.set('andere', a); } return n;
}
export async function ausDatei(S, u8) { const k = await schluesselHolen(); if (!k) throw new Error('Koppel dieses Gerät zuerst mit dem anderen.'); return einlesen(S, await dateiLesen(k, u8)); }
/* jeden Tag eine verschlüsselte Sicherung. Die letzten sieben bleiben, davor je Woche eine für vier Wochen. */
const SICH = /^crm-sicherung-(\d{4}-\d\d-\d\d)\.lcc$/, nachDatum = (L) => L.filter((f) => SICH.test(f.name)).sort((a, b) => (a.name < b.name ? 1 : -1));
async function tagesSicherung(S, k, liste) {
  const da = nachDatum(liste); if (!Object.values(S.kunden).some((x) => !x.x) || (da[0] && SICH.exec(da[0].name)[1] >= tagKey())) { if (da[0]) lokal.set('sicherDrive', SICH.exec(da[0].name)[1]); return; }
  await G.ablegen(`crm-sicherung-${tagKey()}.lcc`, await dateiPacken(k, paket(S))); lokal.set('sicherDrive', tagKey()); const tag = (f) => SICH.exec(f.name)[1], b = behalte([tagKey(), ...da.map(tag)]); for (const f of da) if (!b.has(tag(f))) await G.entfernen(f.id);
}
export const sicherungen = async () => nachDatum(await dateien()).map((f) => ({ id: f.id, tag: SICH.exec(f.name)[1] }));
export async function sicherungHolen(S, id) { const k = await schluesselHolen(); if (!k) throw new Error('Koppel dieses Gerät zuerst mit dem anderen.'); const j = await dateiLesen(k, await G.holen(id)); if (!j || j.v !== 1 || !j.data) throw new Error('Diese Sicherung stammt aus einer neueren Version. Bitte die App neu laden.'); return zurueckholen(S, j.data); }
/* Dokumente am Kunden: jedes eine eigene verschlüsselte Datei. Gemerkt wird, was hochgeladen ist. */
/* Größere Videos bleiben auf dem Gerät oder gehen über Supabase */
export const DRIVE_MAX = 6e7;
async function dokumente(S, k, liste) {
  const hoch = lokal.get('dokHoch', {}); for (const m of dateienVon(S)) {
    const id = m.id, name = `crm-dok-${id}.lcc`, da = liste.find((f) => f.name === name);
    if (m.korb) continue; /* liegt noch im Papierkorb */ if (m.weg) { if (hoch[id] !== 'weg') { if (da) await G.entfernen(da.id); await dokWeg(id); hoch[id] = 'weg'; lokal.set('dokHoch', hoch); } continue; }
    if (da || m.g > DRIVE_MAX) continue; const f = await dokLesen(id); if (!f) continue; await G.ablegen(name, await dateiPacken(k, { n: f.name, typ: f.type, d: b64(new Uint8Array(await f.arrayBuffer())) })); hoch[id] = 'ja'; lokal.set('dokHoch', hoch);
  }
}
export async function dokHolen(id) {
  const f = (await dateien()).find((x) => x.name === `crm-dok-${id}.lcc`), k = await schluesselHolen(); if (!f || !k) throw new Error('Die Datei ist noch nicht da. Öffne die App auf dem anderen Gerät und gleich dort ab.');
  const j = await dateiLesen(k, await G.holen(f.id)); return new File([ausB64(j.d)], String(j.n), { type: String(j.typ || '') });
}
let laeuft = null;
/* Rückgabe: { neu } Zahl der übernommenen Änderungen. geaendert = es gibt eigene Änderungen seit dem letzten Hochladen */
export function drive(S, geaendert, sichern = true) {
  if (laeuft) return laeuft;
  laeuft = (async () => {
    const g = geraet(); let k = await schluesselHolen(); if (!k && g.art === 'handy') throw new Error('Verbinde das Handy zuerst: am Computer auf „Handy verbinden“ klicken und den Code scannen.'); if (!k) k = await schluesselNeu();
    const meine = `crm-geraet-${g.id}.lcc`, liste = await dateien(), stand = lokal.get('stand') || {}; let neu = 0, fremd = 0;
    /* liegen gebliebene Einmal-Codes, etwa wenn der Browser beim Koppeln geschlossen wurde */
    for (const f of liste) if (KOPPEL.test(f.name) && Date.now() - Date.parse(f.modifiedTime) > 2 * KOPPEL_MS) await G.entfernen(f.id).catch(() => {});
    for (const f of liste) if (/^crm-geraet-.+\.lcc$/.test(f.name) && f.name !== meine) {
      if (stand[f.id] === f.modifiedTime) continue;
      try { neu += einlesen(S, await dateiLesen(k, await G.holen(f.id))); stand[f.id] = f.modifiedTime; } catch (e) { if (/Schlüssel passt nicht/.test(e.message)) fremd++; else throw e; }
    }
    const da = liste.filter((f) => f.name === meine);
    if (geaendert || !da.length || neu) await G.ablegen(meine, await dateiPacken(k, paket(S)), da[0] && da[0].id);
    let gesichert = true; if (sichern) try { await tagesSicherung(S, k, liste); } catch { gesichert = false; /* beim nächsten Mal */ }
    try { await dokumente(S, k, liste); } catch (e) { if (e.code === 'login') throw e; /* beim nächsten Mal */ }
    lokal.set('stand', stand); lokal.set('driveTs', Date.now()); return { neu, fremd, gesichert };
  })().finally(() => { laeuft = null; });
  return laeuft;
}
export async function driveLeeren() { for (const f of await dateien()) await G.entfernen(f.id); lokal.set('stand', null); }
