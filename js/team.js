/* Team-Abgleich: zwei verschlüsselte Dateien. In die eine schreibt nur der eine, in die andere nur der andere. Über Google Drive oder von Hand als Datei. */
import * as T from './kern/team.js';
import { dateiPacken, dateiLesen, b64, ausB64, zufall } from './krypto.js';
import { lokal } from './speicher.js';
import * as G from './google.js';
const roh = (t) => { const k = ausB64(t.key); if (k.length !== 32) throw new Error('Der Team-Schlüssel ist beschädigt. Bitte neu einladen.'); return k; };
const stand = (id) => (lokal.get('teamStand', {}) || {})[id] || {}, merke = (id, o) => { const a = lokal.get('teamStand', {}) || {}; a[id] = { ...(a[id] || {}), ...o }; lokal.set('teamStand', a); };
export const zuletzt = (t) => stand(t.id).ts || 0;
export const neuesTeam = (name) => ({ id: 't0' + b64(zufall(12)).replace(/[-_]/g, 'x'), key: b64(zufall(32)), ich: 'a', name, meine: '', seine: '' });
export const code = (t, ich, client) => b64(new TextEncoder().encode(JSON.stringify({ v: 1, t: t.id, s: t.key, n: ich, a: t.meine, b: t.seine, c: client || '' })));
export function ausCode(c) { let j; try { j = T.einladungLesen(JSON.parse(new TextDecoder().decode(ausB64(String(c).trim().replace(/^.*#team=/s, ''))))); } catch { j = null; } if (!j) throw new Error('Die Einladung ist nicht vollständig. Bitte noch einmal ganz kopieren.'); const { client, ...t } = j; return { t: { ...t, ich: 'b' }, client }; }
/* Beide Dateien anlegen und freigeben: die eigene nur zum Lesen, die andere zum Schreiben */
export async function dateienAnlegen(t, mail) { const meine = t.meine || (await G.teamDatei(`Team ${t.id.slice(-4)} A.lcc`)), seine = t.seine || (await G.teamDatei(`Team ${t.id.slice(-4)} B.lcc`)); await G.freigeben(meine, mail, 'reader'); await G.freigeben(seine, mail, 'writer'); return { ...t, meine, seine }; }
export const alsDatei = (S, t, name) => dateiPacken(roh(t), T.paketFuer(S, t, name));
export async function ausDatei(S, s, t, u8, L) { let j; try { j = await dateiLesen(roh(t), u8); } catch (e) { throw /Schlüssel passt nicht/.test(e.message) ? new Error('Diese Datei gehört zu einem anderen Team.') : e; } return T.einlesen(S, s, t, j, L); }
/* Prüfsumme über die eigenen Datensätze, damit nur bei echten Änderungen hochgeladen wird */
const summe = (P) => { let n = 0; for (const r of P.data) n = (n + r.u) % 9007199254740881; return `${P.data.length}:${n}`; };
let laeuft = null;
/* Ein Durchgang für ein Team. hole = nach Neuem schauen. Rückgabe wie einlesen, dazu hoch = etwas hochgeladen */
export function abgleich(S, s, t, L, name) {
  if (laeuft) return laeuft;
  laeuft = (async () => {
    let erg = { n: 0, leads: [], notizen: [], zurueck: [] }; const st = stand(t.id), k = roh(t);
    const f = await G.stand(t.seine); if (f.zeit && f.groesse && f.zeit !== st.her) { erg = await ausDatei(S, s, t, await G.holen(t.seine), L); merke(t.id, { her: f.zeit }); }
    const P = T.paketFuer(S, t, name), q = summe(P); let hoch = false;
    if (q !== st.hoch) {
      /* Hat ein anderes eigenes Gerät inzwischen geschrieben? Dann dessen Datensätze zuerst übernehmen. */
      const m = await G.stand(t.meine); if (m.zeit && m.groesse && m.zeit !== st.mein) { const j = await dateiLesen(k, await G.holen(t.meine)).catch(() => null); if (j && j.team === t.id && j.w === t.ich) for (const r of j.data || []) { const p = r && T.teile(r.id), alt = p && S.team[r.id]; if (p && p.t === t.id && p.w === t.ich && Number.isFinite(r.u) && (!alt || alt.u < r.u)) { S.team[r.id] = r; erg.n++; } } }
      const P2 = T.paketFuer(S, t, name), r = await G.ablegen('', await dateiPacken(k, P2), t.meine); merke(t.id, { hoch: summe(P2), mein: r.modifiedTime }); hoch = true;
    }
    merke(t.id, { ts: Date.now(), fehler: '' }); return { ...erg, hoch };
  })().catch((e) => { merke(t.id, { fehler: e.code === 404 || e.code === 403 ? 'zugriff' : e.code || 'fehler' }); throw e; }).finally(() => { laeuft = null; });
  return laeuft;
}
export const fehler = (t) => stand(t.id).fehler || '';
export const vergessen = (id) => { const a = lokal.get('teamStand', {}) || {}; delete a[id]; lokal.set('teamStand', a); };
