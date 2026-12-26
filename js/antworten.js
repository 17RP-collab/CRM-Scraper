/* Antworten per Mail erkennen: Absender neuer Mails im Gmail-Posteingang mit den Kunden vergleichen. Gelesen werden nur Absender, Betreff und Datum, nichts davon verlässt das Gerät. Nur wenn eingeschaltet. */
import * as G from './google.js';
import { lokal } from './speicher.js';
import { zuordnen } from './kern/antwort.js';
import { A, akt, setzeMeta, neu, toast, geh, mehrz } from './ui/app.js';
import { neuerEintrag } from './ui/aktionen.js';
import { antwortMelden } from './ui/s-kalender.js';
let lauf = false;
export async function antwortenHolen() {
  if (lauf || A.uebung || !A.S || !navigator.onLine || !G.an('antwort') || !G.bereit('antwort')) return; lauf = true;
  try {
    const alt = lokal.get('mailGesehen', []), M = await G.posteingang(new Set(alt)); if (!A.S || A.uebung) return; const T = [];
    for (const m of M.sort((a, b) => a.ts - b.ts)) { const l = zuordnen(m, A.L); if (!l || T.includes(l) || (A.S.eintraege['gm_' + m.id] || {}).id) continue; T.push(l); setzeMeta(l.id, 'antwort', m.ts); neuerEintrag(l.id, { id: 'gm_' + m.id, typ: 'antwort', ts: m.ts, t: `Hat per E-Mail geantwortet: ${m.betreff || 'ohne Betreff'}` }); }
    if (M.length) lokal.set('mailGesehen', [...M.map((m) => m.id), ...alt].slice(0, 400)); if (T.length) { neu(); toast(T.length === 1 ? `${T[0].name} hat geantwortet` : mehrz(T.length, 'Antwort', 'neue Antworten'), T.length === 1 ? [['Einordnen', () => akt.antwort({ id: T[0].id })]] : [['Ansehen', () => geh('heute')]], 8000); antwortMelden(T); }
  } catch (e) { if (e.code !== 'netz' && e.code !== 'login') toast(`Antworten: ${e.message}`); } finally { lauf = false; }
}
