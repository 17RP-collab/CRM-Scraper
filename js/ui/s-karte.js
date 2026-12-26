/* Karte der Kunden auf der Seite „Kunden“: gleiche Auswahl wie in der Liste, Farbe nach Stufe */
import * as M from '../kern/modell.js';
import { punktOk } from '../kern/umkreis.js';
import { telSchoen } from '../kern/kontakt.js';
import { ue } from '../sprache.js';
import { A, $, esc, knopf, akt, setzeMeta, neu, zeichne, geh, frage, toast, mehrz } from './app.js';
import { karteIn, umkreis, kundenPunkte, ausschnittNeu } from './karte.js';

/* Reihe der Stufen, gewonnen und verloren haben immer dieselbe Farbe */
const FARBEN = ['#2563eb', '#0891b2', '#7c3aed', '#d97706', '#db2777', '#4d7c0f', '#0f766e', '#9333ea'], farbe = (k) => (k === 'fertig' ? '#15803d' : k === 'kein' ? '#6b7280' : FARBEN[Math.max(0, M.STUFEN.filter((x) => !['fertig', 'kein'].includes(x[0])).findIndex((x) => x[0] === k)) % FARBEN.length]);
/* Aus Google Maps genau, sonst nur der Ort (nachgeschlagen) */
const punkt = (l) => { const g = l.m.geo; return punktOk({ lat: l.lat, lng: l.lng }) && (l.lat || l.lng) ? { lat: l.lat, lng: l.lng } : g && punktOk(g) ? { lat: g.lat, lng: g.lng, ort: true } : null; };
const ortText = (l) => [l.f.plz, l.ort].filter(Boolean).join(' ').trim(), MAX = 60;
let lauf = false, L = [];
export const karteHtml = (K) => {
  L = K; const da = K.filter(punkt), ohne = K.filter((l) => !punkt(l)), orte = new Set(ohne.map(ortText).filter(Boolean)), n = {}; for (const l of da) n[l.stufe] = (n[l.stufe] || 0) + 1;
  return `<section class="card karte-karte" id="kkarten"><div id="kkarte" role="region" aria-label="Karte deiner Kunden" style="height:min(62vh,560px);position:relative;isolation:isolate"></div><div class="pad col g8"><div class="row wrap g14">${M.STUFEN.filter(([k]) => n[k]).map(([k, t]) => `<span class="row g6 sm"><i class="kp" style="background:${farbe(k)}"></i><span translate="no">${esc(t)}</span><b class="num">${n[k]}</b></span>`).join('') || '<span class="mu">In dieser Auswahl hat noch niemand einen Punkt auf der Karte.</span>'}</div>${ohne.length ? `<div class="row sp wrap"><span class="mu sm">${mehrz(ohne.length, 'Kunde fehlt', 'Kunden fehlen')} auf der Karte.</span>${orte.size && !A.uebung ? knopf(lauf ? 'Orte werden gesucht …' : `${mehrz(orte.size, 'Ort', 'Orte')} nachschlagen`, 'karteOrte', { icon: 'map-pin', art: 'k', aus: lauf }) : ''}</div>` : ''}</div></section>`;
};
/* Hinweis am Punkt: nur Text, nie HTML aus den Daten */
function inhalt(l, p) {
  const e = document.createElement('div'), b = document.createElement('b'), t = document.createElement('div'), k = document.createElement('button'); b.textContent = l.name; b.translate = false; e.append(b); t.textContent = [l.status, l.tel && telSchoen(l.tel), l.ort, p.ort && ue('Punkt zeigt nur den Ort')].filter(Boolean).join(', '); e.append(t);
  k.type = 'button'; k.className = 'link'; k.textContent = ue('Akte öffnen'); k.addEventListener('click', () => geh('kunde', l.id)); e.append(k); return e;
}
export async function karteZeigen(K = L) {
  const h = $('#kkarte'); if (!h) return; L = K;
  try { await karteIn(h, () => {}); } catch { h.textContent = ue('Die Karte ließ sich nicht laden.'); return; } if (A.seite !== 'kunden' || !$('#kkarte')) return;
  umkreis([], 0); /* Mehrere Kunden nur mit Ort liegen sonst genau übereinander */ const da = {}; kundenPunkte(L.slice(0, 5000).map((l) => { const p = punkt(l); if (!p) return null; let { lat, lng } = p; if (p.ort) { const k = `${lat},${lng}`, n = (da[k] = (da[k] ?? -1) + 1), r = 0.0022 * Math.sqrt(n), w = n * 2.4; lat += r * Math.sin(w); lng += (r * Math.cos(w)) / Math.cos((lat * Math.PI) / 180); } return { id: l.id, lat, lng, farbe: farbe(l.stufe), name: l.name, inhalt: () => inhalt(l, p) }; }).filter(Boolean));
}
akt.karteUm = () => { A.kkarte = !A.kkarte; ausschnittNeu(); zeichne(); };
/* Ohne Koordinaten: Ort einmal bei OpenStreetMap nachschlagen, langsam und je Ort nur einmal */
akt.karteOrte = async () => {
  if (lauf || A.uebung) return; const O = new Map(); for (const l of L) if (!punkt(l)) { const o = ortText(l); if (o) O.set(o, [...(O.get(o) || []), l.id]); } const X = [...O].sort((a, b) => b[1].length - a[1].length).slice(0, MAX); if (!X.length) return;
  if (!(await frage('Orte nachschlagen?', `Die App fragt OpenStreetMap nach ${mehrz(X.length, 'Ort', 'Orten')}. Dorthin gehen nur Postleitzahl und Ort, keine Namen. Das dauert etwa ${Math.max(1, Math.round((X.length * 1.2) / 60))} Minuten, du kannst weiterarbeiten.`, 'Nachschlagen'))) return;
  lauf = true; zeichne(); let gut = 0, aus = 0;
  try {
    for (const [o, ids] of X) {
      if (A.uebung || !A.S) break; let p = null;
      try { const r = await fetch(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q: o, format: 'jsonv2', limit: '1', 'accept-language': 'de', ...(/^\d{5}\b/.test(o) ? { countrycodes: 'de' } : {}) })}`, { referrerPolicy: 'strict-origin', credentials: 'omit', signal: AbortSignal.timeout(15000) }); if (!r.ok) throw 0; const j = await r.json(); p = Array.isArray(j) && j[0] ? { lat: +(+j[0].lat).toFixed(5), lng: +(+j[0].lon).toFixed(5) } : null; aus = 0; } catch { if (++aus >= 3) throw new Error('Die Ortssuche antwortet nicht. Versuch es später noch einmal.'); }
      if (punktOk(p) && !A.uebung) { gut++; for (const id of ids) if (A.je[id]) setzeMeta(id, 'geo', p); }
      await new Promise((r) => setTimeout(r, 1200));
    }
    toast(`${gut} von ${mehrz(X.length, 'Ort', 'Orten')} gefunden`);
  } finally { lauf = false; ausschnittNeu(); if (!$('#dlg').open) neu(); }
};
