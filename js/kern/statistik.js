import { TAG, tagStart, plusTage, wocheStart, istFrei } from './zeit.js';
import { KONTAKT, STUFEN, mindestens, stufeAus, zu, fern } from './modell.js';
const eigen = (S, von, bis) => Object.values(S.eintraege).filter((e) => !e.x && e.ts >= von && e.ts < bis);
export function zahlen(S, von, bis = 9e15) {
  const E = eigen(S, +von, +bis), a = E.filter((e) => e.typ === 'anruf');
  return { anrufe: a.length, erreicht: a.filter((e) => KONTAKT.includes(e.r)).length, termine: E.filter((e) => e.typ === 'termin' || (e.typ === 'anruf' && e.r === 'te')).length, nachrichten: E.filter((e) => e.typ === 'wa' || e.typ === 'mail').length, absagen: a.filter((e) => e.r === 'ki').length };
}
export const heute = (S, now = new Date()) => zahlen(S, tagStart(now), plusTage(tagStart(now), 1));
/* Wie viel vom Tagesziel ist geschafft? Jedes Ziel zählt gleich viel und höchstens ganz. */
export const quote = (z, s) => { const T = [[z.anrufe, s.zielAnrufe], [z.erreicht, s.zielErreicht], [z.nachrichten, s.zielNachrichten], [z.termine, s.zielTermine]].filter((x) => +x[1] > 0); return T.length ? Math.floor((T.reduce((p, [n, w]) => p + Math.min(1, n / w), 0) / T.length) * 100) : 0; };
export const woche = (S, s, now = new Date()) => Array.from({ length: 5 }, (_, i) => { const d = plusTage(wocheStart(now), i), z = zahlen(S, d, plusTage(d, 1)); return { d: +d, ...z, q: quote(z, s) }; });
export const proTag = (S, tage, now = new Date()) => Array.from({ length: tage }, (_, i) => { const d = plusTage(tagStart(now), i - tage + 1); return { d: +d, ...zahlen(S, d, plusTage(d, 1)) }; });
export function serie(S, ziel, now = new Date()) { let n = zahlen(S, tagStart(now), plusTage(tagStart(now), 1)).anrufe >= ziel ? 1 : 0; for (let i = 1; i < 120; i++) { const d = plusTage(tagStart(now), -i); if (istFrei(d)) continue; if (zahlen(S, d, plusTage(d, 1)).anrufe >= ziel) n++; else break; } return n; }
export function nachStunde(S) { const r = Array.from({ length: 24 }, (_, h) => ({ h, n: 0, ok: 0 })); for (const e of Object.values(S.eintraege)) if (!e.x && e.typ === 'anruf') { const x = r[new Date(e.ts).getHours()]; x.n++; if (KONTAKT.includes(e.r)) x.ok++; } return r; }
export function nachWochentag(S) { const r = Array.from({ length: 7 }, (_, w) => ({ w, n: 0, ok: 0, te: 0 })); for (const e of Object.values(S.eintraege)) if (!e.x && e.typ === 'anruf') { const x = r[(new Date(e.ts).getDay() + 6) % 7]; x.n++; if (KONTAKT.includes(e.r)) x.ok++; if (e.r === 'te') x.te++; } return r; }
export function gruende(S) { const c = {}; for (const e of Object.values(S.eintraege)) if (!e.x && (e.r === 'ki' || (e.typ === 'antwort' && e.art === 'nein'))) { const g = e.grund || 'Ohne Grund'; c[g] = (c[g] || 0) + 1; } return Object.entries(c).sort((a, b) => b[1] - a[1]); }
export function nachQuelle(L, kosten = {}) {
  const r = {}; for (const l of L) { if (fern(l)) continue; const q = l.quelle || 'Ohne Quelle', x = (r[q] = r[q] || { q, n: 0, erreicht: 0, termin: 0, fertig: 0 }); x.n++; if (l.erreicht) x.erreicht++; if (mindestens(l.stufe, 'termin') || l.anrufe.some((c) => c.r === 'te')) x.termin++; if (l.stufe === 'fertig') x.fertig++; }
  return Object.values(r).map((x) => { const k = +kosten[x.q] || 0; return { ...x, kosten: k * x.n, jeTermin: x.termin ? (k * x.n) / x.termin : 0 }; }).sort((a, b) => b.n - a.n);
}
/* Vorlagen: wie oft gesendet, danach geantwortet oder Termin */
export function vorlagenStat(L) { const r = {}; for (const l of L) for (const e of l.nachrichten) { const x = (r[e.vorlage || '?'] = r[e.vorlage || '?'] || { n: 0, ant: 0, te: 0 }); x.n++; if (l.geantwortet > e.ts) x.ant++; if (l.eintraege.some((c) => c.ts > e.ts && (c.r === 'te' || c.typ === 'termin'))) x.te++; } return r; }
export function besteSendezeit(L) {
  const h = {}; let n = 0, a = 0; for (const l of L) for (const e of l.nachrichten) { const x = (h[new Date(e.ts).getHours()] = h[new Date(e.ts).getHours()] || { n: 0, a: 0 }); x.n++; n++; if (l.geantwortet > e.ts && l.geantwortet - e.ts < 7 * TAG) { x.a++; a++; } }
  if (n < 10 || a < 3) return { ok: false, n, a };
  const b = Object.entries(h).filter(([, x]) => x.n >= 3).sort((x, y) => y[1].a / y[1].n - x[1].a / x[1].n)[0]; return b ? { ok: true, n, a, h: +b[0] } : { ok: false, n, a };
}
/* erwarteter Umsatz: Deal-Wert mal Chance. Ohne eigenen Wert zählt der übliche Wert aus den Einstellungen. */
export const erwartet = (L, ueblich = 0) => STUFEN.map(([k, name, ch]) => { const x = L.filter((l) => l.stufe === k && !fern(l)); return { k, name, n: x.length, wert: x.reduce((s, l) => s + (l.wert || ueblich) * ch, 0) }; });
export function wochenziel(S, ziel, now = new Date()) {
  const z = zahlen(S, +tagStart(now) - 28 * TAG), w = zahlen(S, wocheStart(now)), quote = z.anrufe >= 20 && z.termine ? z.termine / z.anrufe : 0.05;
  let tage = 0; for (let d = tagStart(now); d < plusTage(wocheStart(now), 7); d = plusTage(d, 1)) if (!istFrei(d)) tage++;
  const fehlt = Math.max(0, ziel - w.termine); return { fehlt, quote, geschaetzt: !(z.anrufe >= 20 && z.termine), tage, anrufeProTag: tage ? Math.ceil(fehlt / quote / tage) : 0, woche: w };
}
export const ohneKontakt = (L, tage, now = Date.now()) => L.filter((l) => !zu(l) && !fern(l) && !l.pauseBis && !l.rueckruf && !l.termin && (l.versuche || l.letzterKontakt) && now - l.letzterKontakt > tage * TAG);
export const ohneSchritt = (L) => L.filter((l) => !zu(l) && !fern(l) && !l.pauseBis && l.ampel[0] === 'grau');
export const gesendetHeute = (S, now = new Date()) => zahlen(S, tagStart(now)).nachrichten;
/* Stand einer Vorlage bei einem Kunden: offen, geschickt, geantwortet, Termin */
export const kampagneStatus = (l, vorlage, seit = 0) => { const e = l.nachrichten.find((x) => (seit ? x.ts >= seit : x.vorlage === vorlage)); if (!e) return 'offen'; if (l.eintraege.some((c) => c.ts > e.ts && (c.r === 'te' || c.typ === 'termin'))) return 'termin'; return l.geantwortet > e.ts ? 'geantwortet' : 'gesendet'; };
/* Angeschrieben, aber seit Tagen keine Antwort und nichts Neues geplant */
export const ohneAntwort = (L, tage, now = Date.now()) => L.filter((l) => { const e = l.nachrichten[0]; return e && !zu(l) && !fern(l) && !l.pauseBis && !l.rueckruf && !l.termin && !l.seq && now - e.ts > tage * TAG && !(l.geantwortet > e.ts) && !(l.letzterKontakt > e.ts) && !(l.letzterAnruf > e.ts); }).sort((a, b) => a.nachrichten[0].ts - b.nachrichten[0].ts);
/* Tagesliste: die besten neuen Leads mit Nummer. Heute schon angerufene bleiben als erledigt stehen, damit die Liste über den Tag gleich bleibt. */
export const tagesliste = (L, n, punkte) => L.filter((l) => l.tel && !fern(l) && !l.falsch && !l.sperre && !l.pauseBis && ((l.stufe === 'neu' && !l.versuche) || (l.heuteAngerufen && l.versuche === 1))).map((l) => [punkte(l), l]).sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name, 'de')).slice(0, n).map((x) => x[1]);
/* Antworten nach Branche, Ort oder anderem Merkmal */
export function antwortNach(L, was) { const r = {}; for (const l of L) { const e = l.nachrichten.at(-1), k = was(l); if (!e || !k) continue; const x = (r[k] = r[k] || { k, n: 0, ant: 0, te: 0 }); x.n++; if (l.geantwortet > e.ts) x.ant++; if (l.eintraege.some((c) => c.ts > e.ts && (c.r === 'te' || c.typ === 'termin'))) x.te++; } return Object.values(r).sort((a, b) => b.ant / b.n - a.ant / a.n || b.n - a.n); }
/* Kampagne: eine gespeicherte Gruppe mit Vorlage. Gezählt wird ab dem Start. */
export function kampagneZahlen(liste, je) { const r = { n: 0, raus: 0, ant: 0, te: 0, gew: 0 }; for (const id of liste.ids || []) { const l = je[id]; if (!l) continue; r.n++; const e = [...l.nachrichten].reverse().find((x) => x.ts >= (liste.ts || 0)); if (!e) continue; r.raus++; if (l.geantwortet > e.ts) r.ant++; if (l.eintraege.some((c) => c.ts > e.ts && (c.r === 'te' || c.typ === 'termin'))) r.te++; if (l.stufe === 'fertig') r.gew++; } return r; }
/* Prognose je Monat: geplanter Abschluss mal Chance. Ohne Datum oder mit einem Datum in der Vergangenheit steht der Kunde unter „ohne Monat“. */
export function prognose(L, ueblich = 0, n = 6, now = new Date()) {
  const M = Array.from({ length: n }, (_, i) => ({ von: +new Date(now.getFullYear(), now.getMonth() + i, 1), n: 0, voll: 0, wert: 0 })), ohne = { n: 0, voll: 0, wert: 0 }, spaeter = { n: 0, voll: 0, wert: 0 }, ende = +new Date(now.getFullYear(), now.getMonth() + n, 1), ch = Object.fromEntries(STUFEN.map((s) => [s[0], s[2]]));
  for (const l of L) { if (zu(l) || fern(l)) continue; const w = l.wert || ueblich; if (!w) continue; const t = l.f.abschluss ? +new Date(l.f.abschluss + 'T12:00') : 0, x = !t || t < M[0].von ? ohne : t >= ende ? spaeter : M.find((m, i) => t >= m.von && (i === n - 1 || t < M[i + 1].von)); x.n++; x.voll += w; x.wert += w * (ch[l.stufe] || 0); }
  return { monate: M, ohne, spaeter };
}
/* Wie oft wurde aus einer Stufe wirklich ein Auftrag? Gezählt werden abgeschlossene Kunden, die in der Stufe waren oder schon weiter. */
export function echteQuote(L) {
  const r = Object.fromEntries(STUFEN.map(([k]) => [k, { n: 0, gew: 0 }])), rang = (k) => STUFEN.findIndex((s) => s[0] === k);
  for (const l of L) { const st = l.eigeneStufe || l.stufe; if (st !== 'fertig' && st !== 'kein') continue; let max = 0; const E = [...l.eintraege].sort((a, b) => a.ts - b.ts); for (let i = 1; i <= E.length; i++) { const s = stufeAus(E.slice(0, i)).stufe; if (s !== 'fertig' && s !== 'kein') max = Math.max(max, rang(s)); } for (const [i, [k]] of STUFEN.entries()) if (i <= max && k !== 'fertig' && k !== 'kein') { r[k].n++; if (st === 'fertig') r[k].gew++; } }
  return r;
}
/* Anrufe auswerten: Ergebnisse, Wochentag mal Stunde, der wievielte Versuch, Dauer */
export function anrufe(L, von = 0, branche = '') {
  const erg = {}, zeit = {}, vers = {}, br = {}; let n = 0; const ok = (e) => KONTAKT.includes(e.r), plus = (o, k, e) => { const x = (o[k] = o[k] || { n: 0, ok: 0, te: 0 }); x.n++; if (ok(e)) x.ok++; if (e.r === 'te') x.te++; };
  for (const l of L) { if (branche && l.branche !== branche) continue; const R = [...l.anrufe].reverse(); let v = 0; for (const e of R) { v++; if (e.ts >= von) { n++; const d = new Date(e.ts), x = (erg[e.r] = erg[e.r] || { n: 0, d: 0, dn: 0 }); x.n++; if (+e.dauer > 0) { x.d += +e.dauer; x.dn++; } plus(zeit, `${(d.getDay() + 6) % 7}|${d.getHours()}`, e); plus(vers, Math.min(v, 6), e); if (l.branche) plus(br, l.branche, e); } if (ok(e)) v = 0; } }
  const Z = Object.entries(zeit).map(([k, x]) => ({ w: +k.split('|')[0], h: +k.split('|')[1], ...x })), gut = Z.filter((x) => x.n >= 5).sort((a, b) => b.ok / b.n - a.ok / a.n || b.n - a.n);
  return { n, erg, zeit: Z, beste: gut.filter((x) => x.ok).slice(0, 3), vers: Object.entries(vers).map(([k, x]) => ({ v: +k, ...x })), br: Object.entries(br).map(([k, x]) => ({ k, ...x })).sort((a, b) => b.n - a.n) };
}
/* Mehrere Kampagnen zusammen */
export const kampagnenSumme = (X, je) => X.map((x) => kampagneZahlen(x, je)).reduce((s, z) => { for (const k of Object.keys(s)) s[k] += z[k]; return s; }, { n: 0, raus: 0, ant: 0, te: 0, gew: 0 });
