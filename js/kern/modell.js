/* Datenmodell: Sammlungen, Zusammenführen, Leads mit Score, Nachfass-Reihe und Triage */
import { alteAds } from './ads.js';
import { ANTWORT } from './antwort.js';
import { TAG, tagStart, plusTage, tagDiff, abWerktag, fmt, wann, vor, gleicherTag, sprache } from './zeit.js';
import { normTel, telOk, waNr, mailOk, nameOk } from './kontakt.js';
import { webOk } from './text.js';
import { ergName } from './texte.js';
import { werte } from './formular.js';
import { teamIndex, lage, weiter, zurueckgeholt } from './team.js';

/* Dateien aus Versionen vor 2.1.1 tragen noch den alten Namen und bleiben lesbar */
export const VON_UNS = ['CRM Scraper', 'Lead-Cockpit CRM'];
export const SAMMLUNGEN = ['kunden', 'eintraege', 'aufgaben', 'meta', 'listen', 'vorlagen', 'skripte', 'einwaende', 'ansichten', 'einst', 'team', 'belege', 'abos', 'projekte', 'pteile', 'rechte'];
export const leer = () => Object.fromEntries(SAMMLUNGEN.map((k) => [k, {}]));
export const neueId = () => Date.now().toString(36) + '-' + [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');

export const STANDARD = {
  name: '', firma: '', angebot: '', signatur: '', sigBild: null, website: '', telefon: '', buchungslink: '', zielAnrufe: 20, zielErreicht: 8, zielTermine: 2, zielWoche: 5,
  anrufVon: '08:00', anrufBis: '20:00', arbeitVon: '09:00', arbeitBis: '18:00', morgenUm: '08:30', kalRueckruf: false, terminDauer: 30, puffer: 0,
  rueckgaengig: 5, waAb: 3, ruheTage: 30, kontaktTage: 7, nachrichtenLimit: 50, blockMin: 25, pauseMin: 5, hinweisUm: '15:00',
  team: [], portfolio: '', pakete: [], sprache: 'de', kontakteTeam: true, beleg: {},
  dealWert: 0, kosten: {}, bausteine: {}, aus: {}, scrape: null, beruf: '', stufen: null, suchen: [], laeufe: [], tagesliste: 10, antwortTage: 5, zielNachrichten: 10, scoreG: {}, belegVorlagen: [], signaturen: [], sigStd: '', sigName: '', eigeneFelder: [], bewertungslink: '', pIch: '',
  /* Sequenzen: Schritte als [Tag nach dem Start, Art, Vorlage] */
  sequenzen: [{ id: 'standard', name: 'Mail, Erinnerung, Anruf', schritte: [[0, 'mail', 'erst'], [3, 'mail', 'nachfass'], [7, 'anruf', '']] }, { id: 'bewertung', name: 'Bewertungen als Aufhänger', schritte: [[0, 'mail', 'erst_bew'], [3, 'mail', 'nachfass'], [7, 'anruf', ''], [14, 'mail', 'nachfass2']] }],
  reihe: [[1, 'anruf'], [2, 'anruf'], [4, 'wa'], [7, 'anruf'], [14, 'mail']],
};
/* Eine Zahl bleibt eine Zahl und eine Liste eine Liste, auch wenn eine fremde Sicherung etwas anderes mitbringt */
const passt = (st, v) => (typeof st === 'number' ? typeof v !== 'object' && Number.isFinite(+v) : !Array.isArray(st) || Array.isArray(v));
export function einstellungen(S) { const s = structuredClone(STANDARD); for (const r of Object.values(S.einst)) if (!r.x && Object.hasOwn(STANDARD, r.id) && passt(STANDARD[r.id], r.v)) s[r.id] = r.v; return s; }

/* Neuester Stand gewinnt. Bei gleicher Zeit entscheidet der Inhalt, damit beide Geräte dasselbe Ergebnis haben. */
const spaeter = (a, b) => (a.u !== b.u ? a.u > b.u : JSON.stringify(a) > JSON.stringify(b));
export function zusammen(ziel, quelle) {
  let n = 0;
  for (const s of SAMMLUNGEN) for (const [id, r] of Object.entries((quelle && quelle[s]) || {})) {
    if (!r || typeof r !== 'object' || r.id !== id || !Number.isFinite(r.u) || ['__proto__', 'constructor', 'prototype'].includes(id)) continue;
    const alt = ziel[s][id];
    if (!alt || (spaeter(r, alt) && JSON.stringify(r) !== JSON.stringify(alt))) { ziel[s][id] = r; n++; }
  }
  return n;
}
/* Sicherung zurückholen: Gelöschtes kommt wieder, neuere Einträge bleiben */
export function zurueckholen(ziel, quelle, now = Date.now()) {
  let n = 0; const rest = {};
  for (const s of SAMMLUNGEN) { rest[s] = {}; for (const [id, r] of Object.entries((quelle && quelle[s]) || {})) { if (!r || r.id !== id || r.x || ['__proto__', 'constructor', 'prototype'].includes(id)) continue; const a = ziel[s][id]; if (a && a.x) { setze(ziel, s, r, now); n++; } else rest[s][id] = r; } }
  return n + zusammen(ziel, rest);
}
/* Schreiben mit laufender Uhr: nie älter als der vorhandene Stand */
export function setze(S, samm, r, now = Date.now()) { const alt = S[samm][r.id]; const n = { ...r, u: Math.max(now, alt ? alt.u + 1 : 0) }; S[samm][r.id] = n; return n; }
export const metaId = (k, feld) => `${k}|${feld}`;
export const meta = (S, k, feld) => { const r = S.meta[metaId(k, feld)]; return r && !r.x ? r.v : undefined; };
export const setzeMeta = (S, k, feld, v, now) => setze(S, 'meta', { id: metaId(k, feld), k, f: feld, v }, now);

/* ---------- Stufen ---------- */
/* Schlüssel, Name, Chance auf den Abschluss, nach so vielen Tagen nachfassen (0: nie). Reihenfolge, Namen und eigene Stufen stehen in der Einstellung „stufen“. */
export const STUFEN0 = [['neu', 'Neu', 0.05, 0], ['kontakt', 'Kontakt', 0.1, 0], ['termin', 'Termin', 0.3, 0], ['angebot', 'Angebot', 0.6, 3], ['verhandlung', 'Verhandlung', 0.8, 5], ['fertig', 'Gewonnen', 1, 0], ['kein', 'Kein Interesse', 0, 0]];
/* Diese drei braucht die App: Anfang, gewonnen, verloren. Umbenennen und verschieben geht, löschen nicht. */
export const FEST = ['neu', 'fertig', 'kein'], STUFEN_MAX = 20;
export let STUFEN = STUFEN0; let FRUEHER = [];
/* Gespeichert wird { k, n, c, t } je Stufe, gelöschte mit weg: 1, damit der Verlauf ihren Namen noch kennt */
export function stufenLesen(v) {
  const gut = new Map(), weg = new Map(), std = Object.fromEntries(STUFEN0.map((x) => [x[0], x])), z = (x, a, b, sonst) => (Number.isFinite(+x) ? Math.max(a, Math.min(b, +x)) : sonst);
  for (const r of Array.isArray(v) ? v : []) {
    if (!r || typeof r.k !== 'string' || !/^(?!__)[\w-]{1,40}$/.test(r.k) || gut.has(r.k) || weg.has(r.k)) continue; const n = String(r.n || '').replace(/\s+/g, ' ').trim().slice(0, 30) || (std[r.k] || [])[1] || 'Ohne Namen';
    if (r.weg && !FEST.includes(r.k)) { if (weg.size < 60) weg.set(r.k, n); } else if (gut.size < STUFEN_MAX || FEST.includes(r.k)) gut.set(r.k, [r.k, n, r.k === 'fertig' ? 1 : r.k === 'kein' ? 0 : z(r.c, 0, 1, 0.1), FEST.includes(r.k) ? 0 : Math.round(z(r.t, 0, 365, 0))]);
  }
  if (!gut.size) return { da: STUFEN0, weg: [] }; if (!gut.has('neu')) { const x = [...gut]; gut.clear(); gut.set('neu', std.neu); for (const [k, y] of x) gut.set(k, y); } for (const k of ['fertig', 'kein']) if (!gut.has(k)) gut.set(k, std[k]);
  return { da: [...gut.values()], weg: [...weg] };
}
export function stufenSetzen(v) { const x = stufenLesen(v); STUFEN = x.da; FRUEHER = x.weg; return STUFEN; }
export const stufeName = (k) => (STUFEN.find((s) => s[0] === k) || FRUEHER.find((s) => s[0] === k) || STUFEN0.find((s) => s[0] === k) || [])[1] || 'Frühere Stufe';
const rang = (k) => STUFEN.findIndex((s) => s[0] === k);
/* Hat ein Lead diese Stufe erreicht oder ist er schon weiter? */
export const mindestens = (stufe, ab) => stufe === 'fertig' || stufe === ab || (stufe !== 'kein' && stufe !== 'neu' && rang(ab) >= 0 && rang(stufe) > rang(ab));
/* Stufen vom Partner: Er kennt nur die üblichen. Eigene werden zur nächsten üblichen davor, unbekannte zur nächsten, die es hier gibt. */
export const stufeUeblich = (k) => { if (STUFEN0.some((s) => s[0] === k)) return k; for (let i = rang(k); i >= 0; i--) if (STUFEN0.some((s) => s[0] === STUFEN[i][0]) && !['fertig', 'kein'].includes(STUFEN[i][0])) return STUFEN[i][0] === 'neu' ? 'kontakt' : STUFEN[i][0]; return 'kontakt'; };
export const stufeHier = (k) => { if (rang(k) >= 0) return k; for (let i = STUFEN0.findIndex((s) => s[0] === k); i >= 0; i--) if (rang(STUFEN0[i][0]) >= 0) return STUFEN0[i][0]; return 'neu'; };
/* Die Stufe folgt aus den Einträgen, der Reihe nach. Eine von Hand gewählte Stufe gilt ab diesem Zeitpunkt. */
export function stufeAus(eintr) {
  let st = 'neu', seit = 0; const hoch = (k, ts) => { if (rang(k) >= 0 && st !== 'fertig' && (st === 'kein' ? k === 'termin' : st === 'neu' || rang(k) > rang(st))) { st = k; seit = ts; } };
  for (const e of [...eintr].sort((a, b) => a.ts - b.ts)) {
    if (e.typ === 'status' && rang(e.stufe) >= 0) { st = e.stufe; seit = e.seit || e.ts; } else if (e.typ === 'termin' || (e.typ === 'anruf' && e.r === 'te')) hoch('termin', e.ts); else if ((e.typ === 'anruf' && ['er', 'rr'].includes(e.r)) || e.typ === 'antwort') hoch('kontakt', e.ts); else if (e.typ === 'anruf' && e.r === 'ki') { st = 'kein'; seit = e.ts; }
  }
  return { stufe: st, seit };
}
/* Pipeline umbauen: Kein Lead darf dadurch von selbst die Stufe wechseln. Wer mit der neuen Reihenfolge woanders landen würde oder in einer gelöschten Stufe steht, bekommt einen Eintrag, der seine Stufe festhält. */
export function stufenUmstellen(L, neu, ziel = {}) {
  stufenSetzen(neu); const E = []; for (const l of L) { const alt = l.eigeneStufe || l.stufe, w = Object.hasOwn(ziel, alt) ? ziel[alt] : alt, soll = rang(w) >= 0 ? w : 'neu'; if (stufeAus(l.eintraege).stufe !== soll) E.push({ k: l.id, typ: 'status', stufe: soll, ts: Math.max(l.stufeSeit || 0, ...l.eintraege.map((e) => e.ts)) + 1, seit: l.stufeSeit || 1, auto: 1 }); }
  return E;
}
/* Gerade nicht hier dran: weitergeleitet oder vom Partner zurückgeholt */
export const fern = (l) => weiter(l) || zurueckgeholt(l);
export const zu = (l) => l.stufe === 'kein' || l.stufe === 'fertig' || l.sperre;
export const KONTAKT = ['er', 'te', 'rr', 'ki'];

/* ---------- Leads ---------- */
export function baueLeads(S, s, now = Date.now()) {
  const je = {}, auf = {};
  for (const e of Object.values(S.eintraege)) if (!e.x) (je[e.k] = je[e.k] || []).push(e);
  for (const a of Object.values(S.aufgaben)) if (!a.x && !a.fertig && a.k) (auf[a.k] = auf[a.k] || []).push(a);
  const M = {}; for (const m of Object.values(S.meta)) if (!m.x) (M[m.k] = M[m.k] || {})[m.f] = m.v;
  const ix = teamIndex(S, s); return Object.values(S.kunden).filter((k) => !k.x).map((k) => baueLead(k, (je[k.id] || []).sort((a, b) => b.ts - a.ts), auf[k.id] || [], M[k.id] || {}, s, now, ix));
}
function baueLead(k, eintr, aufgaben, m, s, now, ix) {
  const f = werte(k, m), mail = [f.mail, ...(m.d_mail ? [] : k.mail || [])].map((x) => String(x || '').trim()).filter(mailOk);
  const tel = [...new Set([m.d_handy && f.handy, f.tel, f.handy, ...(m.d_tel || m.d_handy ? [] : k.tel || [])].map(normTel).filter(Boolean))];
  const vor_ = nameOk(f.vor), nach = nameOk(f.nach), person = [vor_, nach].filter(Boolean).join(' '), name = f.firma || person || mail[0] || tel[0] || 'Ohne Namen', haupt = tel.find(telOk) || tel[0] || '';
  const l = {
    id: k.id, k, m, vor: vor_, nach, person, firma: f.firma, name, nameSicher: !!person, geschlecht: f.anrede === 'Herr' ? 'm' : f.anrede === 'Frau' ? 'w' : '', anrede: f.anrede,
    tel: haupt, tel2: tel.find((t) => t !== haupt) || '', mail: mail[0] || '', web: webOk(f.web), branche: f.branche, ort: f.ort, wert: +f.wert || 0, leistung: f.leistung, f,
    adresse: f.str || f.plz || f.ort ? { str: f.str, plz: f.plz, ort: f.ort } : null, lat: k.lat, lng: k.lng, sterne: +k.sterne || 0, bewertungen: +k.bewertungen || 0, vonMaps: k.quelle === 'Google Maps', ads: m.ads && typeof m.ads === 'object' && !alteAds(m.ads) ? m.ads : null, gads: m.gads && typeof m.gads === 'object' ? m.gads : null, pruef: [m.pruef, k.pruef].filter(Boolean).sort((a, b) => b.ts - a.ts)[0] || null, profil: Array.isArray(k.profil) ? k.profil : null, zeiten: Array.isArray(k.zeiten) ? k.zeiten : [], sperre: !!m.sperre,
    kommentar: f.hinter, neuSeit: k.zuerst || 0, gelesen: k.gelesen || 0,
    hot: !!m.hot, stern: !!m.stern, tags: Array.isArray(m.tags) ? m.tags : [], pin: m.pin || '', stimmung: m.stimmung || '', entscheider: m.entscheider || '', quelle: m.quelle || k.quelle || '',
    falsch: !!m.falsch, pauseBis: m.pause > now ? m.pause : 0, eintraege: eintr, aufgaben: aufgaben.sort((a, b) => (a.am || 9e15) - (b.am || 9e15)),
  };
  l.telOk = telOk(l.tel) && !l.falsch; l.wa = waNr(l.tel) || waNr(l.tel2);
  l.anrufe = eintr.filter((e) => e.typ === 'anruf');
  let serie = 0; for (const c of l.anrufe) { if (KONTAKT.includes(c.r)) break; serie++; }
  l.fehl = serie; l.versuche = l.anrufe.length;
  l.erreicht = (l.anrufe.find((c) => KONTAKT.includes(c.r)) || {}).ts || 0;
  l.letzterAnruf = l.anrufe[0] ? l.anrufe[0].ts : 0;
  l.heuteAngerufen = !!l.letzterAnruf && gleicherTag(l.letzterAnruf, now);
  l.nachrichten = eintr.filter((e) => e.typ === 'wa' || e.typ === 'mail');
  l.geantwortet = m.antwort || 0;
  l.letzterKontakt = Math.max(l.letzterAnruf, ...l.nachrichten.map((e) => e.ts), 0);
  const st = stufeAus(eintr); l.stufe = st.stufe; l.stufeSeit = st.seit; l.status = l.sperre ? 'Gesperrt' : stufeName(l.stufe);
  const te = eintr.find((e) => (e.typ === 'termin' || (e.typ === 'anruf' && e.r === 'te')) && e.am);
  l.termin = te && !te.fertig ? te.am : 0;
  if (l.termin && l.termin < now && l.anrufe.some((c) => c.ts > l.termin)) l.termin = 0; // danach gab es schon ein Ergebnis
  /* Wiedervorlage oder Rückruf: offen, bis danach angerufen wurde */
  const wv = eintr.find((e) => (e.typ === 'wv' || (e.typ === 'anruf' && e.r === 'rr')) && e.am);
  l.rueckruf = wv && !wv.fertig && !l.anrufe.some((c) => c.ts > wv.ts) ? wv.am : 0; l.rueckrufId = l.rueckruf ? wv.id : '';
  /* Beim Partner in Arbeit: seine Stufe zeigen, hier nichts anstoßen */
  l.team = lage(ix, m); l.eigeneStufe = l.stufe; if (weiter(l) && l.team.stand && l.team.stand.stufe !== 'neu') { l.stufe = stufeHier(l.team.stand.stufe); l.status = stufeName(l.stufe); }
  if (fern(l)) { Object.assign(l, { score: 0, reihe: null, seq: null, ampel: ['aus', weiter(l) ? `bei ${l.team.name}` : 'zurückgeholt'], triage: { p: 'pause', a: '', gruende: [weiter(l) ? `An ${l.team.name} weitergeleitet` : `${l.team.name} hat den Lead zurückgeholt`], hand: false } }); return l; }
  l.score = score(l, s, now); l.reihe = reihe(l, s, now); l.seq = sequenz(l, s, now); l.ampel = ampel(l, now); l.triage = triage(l, s, now);
  return l;
}
export function score(l, s, now) {
  if (zu(l) || l.falsch) return 0;
  let x = 40; const alt = l.neuSeit ? (now - l.neuSeit) / TAG : 99;
  if (l.rueckruf && tagDiff(l.rueckruf, now) < 0) x += 45; else if (l.rueckruf && tagDiff(l.rueckruf, now) === 0) x += 40;
  if (l.hot) x += 25;
  x += l.wert >= 5000 ? 15 : l.wert >= 1000 ? 8 : 0;
  if (!l.versuche) x += alt < 3 ? 25 : alt < 14 ? 15 : 6;
  if (l.erreicht && now - l.erreicht < 30 * TAG) x += 10;
  if (l.fehl > 2) x -= (l.fehl - 2) * 5;
  if (l.heuteAngerufen) x -= 35;
  if (l.rueckruf && tagDiff(l.rueckruf, now) > 0) x -= 30;
  if (l.stufe !== 'neu') x += 5;
  return Math.max(1, Math.min(99, Math.round(x)));
}
/* Nachfass-Reihe: ab dem ersten vergeblichen Anruf der laufenden Serie. Wochenende und Feiertage werden übersprungen. */
export function reihe(l, s, now) {
  if (zu(l) || l.falsch || !l.fehl || l.termin || l.pauseBis) return null;
  const start = l.anrufe[l.fehl - 1].ts, plan = s.reihe || [];
  const getan = l.anrufe.slice(0, l.fehl - 1).map((c) => c.ts).reverse(); // Anrufe nach dem ersten
  let na = 0;
  for (let i = 0; i < plan.length; i++) {
    const [d, art] = plan[i];
    if (art === 'anruf') { if (na < getan.length) { na++; continue; } }
    else if ((art === 'wa' && !l.wa) || (art === 'mail' && !l.mail) || l.nachrichten.some((e) => e.typ === art && e.ts >= start)) continue;
    let am = +abWerktag(plusTage(tagStart(start), d));
    if (art === 'anruf' && l.letzterAnruf && gleicherTag(am, l.letzterAnruf)) am = +abWerktag(plusTage(am, 1));
    return { art, am, schritt: i + 1, von: plan.length, dran: am <= now };
  }
  return null;
}
/* Laufende Sequenz: stoppt bei Antwort, Gespräch, Termin oder Absage. m.seq = { id, ts, n: erledigte Schritte } */
export function sequenz(l, s, now) {
  const q = l.m.seq, plan = q && (s.sequenzen || []).find((x) => x.id === q.id); if (!plan || zu(l) || l.termin || l.geantwortet > q.ts || l.erreicht > q.ts) return null;
  const n = +q.n || 0, z = plan.schritte[n]; if (!z) return null; const am = +abWerktag(plusTage(tagStart(q.ts), z[0]));
  return { id: q.id, name: plan.name, art: z[1], vorlage: z[2], am, schritt: n + 1, von: plan.schritte.length, dran: am <= now };
}
export function ampel(l, now) {
  const n = l.rueckruf || l.termin || (l.reihe && l.reihe.am) || (l.seq && l.seq.am) || (l.aufgaben[0] && l.aufgaben[0].am) || 0;
  if (zu(l)) return ['aus', l.stufe === 'fertig' ? 'gewonnen' : 'beendet'];
  if (!n) return ['grau', 'kein nächster Schritt'];
  const d = tagDiff(n, now); return d < 0 || (l.rueckruf && n < now) ? ['rot', 'überfällig'] : d === 0 ? ['gelb', 'heute'] : ['gruen', 'geplant'];
}
export function besteZeit(l) {
  const h = l.anrufe.filter((c) => KONTAKT.includes(c.r)).map((c) => new Date(c.ts).getHours());
  if (h.length) { const c = {}; h.forEach((x) => (c[x] = (c[x] || 0) + 1)); return { h: +Object.entries(c).sort((a, b) => b[1] - a[1])[0][0], quelle: 'so erreicht' }; }
  const t = `${l.eintraege.map((e) => e.t || '').join(' ')} ${l.pin} ${l.kommentar}`.toLowerCase();
  const m = t.match(/(?:ab|nach) (\d{1,2})(?:[:.]\d\d)? ?uhr/); if (m && +m[1] >= 7 && +m[1] <= 20) return { h: +m[1], quelle: 'aus Notiz' };
  if (/abends|feierabend/.test(t)) return { h: 18, quelle: 'aus Notiz' };
  if (/vormittag|morgens/.test(t)) return { h: 9, quelle: 'aus Notiz' };
  if (/nachmittag/.test(t)) return { h: 15, quelle: 'aus Notiz' };
  return null;
}
export const PRIO = { jetzt: 'Heute', woche: 'Diese Woche', spaeter: 'Später', pause: 'Pause' };
export const AKTION = { anruf: 'Anrufen', wa: 'WhatsApp', mail: 'Mail', termin: 'Termin', nachfassen: 'Nachfassen', ergebnis: 'Ergebnis eintragen' };
/* Erste passende Regel bestimmt die Priorität, die anderen liefern nur Gründe */
export function triage(l, s, now) {
  const w = []; let p = '', a = '';
  const r = (np, text, na) => { if (!p) { p = np; a = na || ''; } if (text) w.push(text); };
  const seit = l.letzterKontakt ? -tagDiff(l.letzterKontakt, now) : null, stand = l.stufeSeit ? -tagDiff(l.stufeSeit, now) : null;
  if (zu(l)) return { p: 'pause', a: '', gruende: [l.sperre ? 'Möchte keinen Kontakt' : l.stufe === 'fertig' ? 'Gewonnen' : 'Kein Interesse'], hand: false };
  if (l.pauseBis) r('pause', `Pausiert bis ${fmt.dj(l.pauseBis)}`);
  if (l.falsch && !l.mail) r('pause', 'Falsche Nummer und keine E-Mail');
  if (l.termin) {
    const d = tagDiff(l.termin, now);
    if (l.termin < now) r('jetzt', d === 0 ? `Termin war um ${fmt.t(l.termin)}, Ergebnis fehlt` : `Termin vom ${fmt.d(l.termin)} ohne Ergebnis`, 'ergebnis');
    else if (d === 0) r('jetzt', `Termin heute ${fmt.t(l.termin)}`, 'termin');
  }
  if (l.geantwortet && l.geantwortet > l.letzterAnruf && !(l.rueckruf > now && (l.m.einord || 0) >= l.geantwortet)) r('jetzt', 'Hat geantwortet', 'nachfassen');
  if (l.rueckruf && tagDiff(l.rueckruf, now) <= 0) r('jetzt', tagDiff(l.rueckruf, now) < 0 ? `Rückruf seit ${fmt.d(l.rueckruf)} offen` : `Rückruf heute ${fmt.t(l.rueckruf)} vereinbart`, 'anruf');
  const af = l.aufgaben.find((x) => x.am && tagDiff(x.am, now) <= 0); if (af) r('jetzt', `Aufgabe: ${af.t}`, 'nachfassen');
  if (l.termin && tagDiff(l.termin, now) > 0) r(tagDiff(l.termin, now) <= 7 ? 'woche' : 'spaeter', `Termin ${wann(l.termin, now)}`, 'termin');
  if (l.rueckruf && tagDiff(l.rueckruf, now) > 0) r(tagDiff(l.rueckruf, now) <= 7 ? 'woche' : 'spaeter', `Rückruf ${wann(l.rueckruf, now)}`, 'anruf');
  if (l.seq) r(l.seq.dran ? 'jetzt' : tagDiff(l.seq.am, now) <= 7 ? 'woche' : 'spaeter', `Sequenz, Schritt ${l.seq.schritt} von ${l.seq.von}: ${AKTION[l.seq.art]} ${l.seq.dran ? 'jetzt' : 'am ' + fmt.d(l.seq.am)}`, l.seq.art);
  if (l.heuteAngerufen) r('woche', 'Heute schon angerufen');
  if (l.reihe && l.reihe.dran) r('jetzt', `${l.fehl} Mal nicht erreicht, ${l.reihe.art === 'wa' ? 'jetzt WhatsApp' : l.reihe.art === 'mail' ? 'jetzt eine Mail' : 'wieder versuchen'}`, l.reihe.art);
  else if (l.reihe) r(tagDiff(l.reihe.am, now) <= 7 ? 'woche' : 'spaeter', `${l.fehl} Mal nicht erreicht, wieder am ${fmt.d(l.reihe.am)}`, l.reihe.art);
  if (l.hot) r('jetzt', 'Heißer Lead');
  const [, sn, , st] = STUFEN.find((x) => x[0] === l.stufe) || []; if (st) r(stand == null || stand >= st ? 'jetzt' : 'woche', l.stufe === 'verhandlung' && !stand && sn === 'Verhandlung' ? 'Verhandlung läuft' : stand ? `${sn} seit ${stand} ${stand === 1 ? 'Tag' : 'Tagen'}${l.stufe === 'angebot' ? ' offen' : ''}` : `${sn} nachfassen`, 'nachfassen');
  if (!l.versuche && l.stufe === 'neu') r('jetzt', 'Neu, noch kein Anruf', 'anruf');
  if (l.fehl > 0 && !l.reihe && !l.heuteAngerufen) r('spaeter', `${l.fehl} Mal nicht erreicht, Reihe ist durch`, l.mail ? 'mail' : 'anruf');
  if (!p) r(seit == null || seit >= s.kontaktTage ? 'woche' : 'spaeter', seit == null ? 'Noch kein Kontakt' : `Letzter Kontakt ${vor(l.letzterKontakt, now)}`, 'nachfassen');
  if (l.wert >= 1000) w.push(`Deal-Wert: ${Math.round(l.wert).toLocaleString(sprache.ort)} €`);
  const bz = besteZeit(l); if (bz) w.push(Math.abs(bz.h - new Date(now).getHours()) <= 1 ? 'Jetzt gut erreichbar' : `Gut erreichbar gegen ${bz.h} Uhr`);
  if (a === 'anruf' && l.fehl >= s.waAb && l.wa && !l.rueckruf) a = 'wa';
  if (a === 'wa' && !l.wa) a = 'anruf';
  if (a === 'mail' && !l.mail) a = 'anruf';
  if (['anruf', 'nachfassen', ''].includes(a) && !l.telOk && l.mail) a = 'mail';
  const h = l.m.prio, hand = !!(h && h.am > now - 7 * TAG && PRIO[h.p]);
  if (hand && !l.pauseBis) { p = h.p; w.unshift('Von dir gesetzt'); }
  return { p, a: a || 'anruf', gruende: w, hand };
}
const RANG = { jetzt: 3, woche: 2, spaeter: 1, pause: 0 };
export const nachPrio = (a, b) => RANG[b.triage.p] - RANG[a.triage.p] || b.hot - a.hot || dring(b) - dring(a) || b.score - a.score || a.name.localeCompare(b.name, 'de');
const dring = (l) => (l.rueckruf && tagDiff(l.rueckruf) <= 0 ? 1 : 0);
/* Wer ist jetzt dran? Nur Leads, die man anrufen kann und die heute noch nicht dran waren */
export const anrufListe = (L) => L.filter((l) => !zu(l) && !fern(l) && !l.pauseBis && l.tel && !l.falsch && l.triage.p === 'jetzt' && !['termin', 'ergebnis'].includes(l.triage.a) && !(l.seq && l.seq.dran && l.seq.art !== 'anruf' && l.triage.a === l.seq.art) && (!l.heuteAngerufen || (l.rueckruf && tagDiff(l.rueckruf) <= 0))).sort(nachPrio);

/* ---------- Einträge als Text ---------- */
export function eintragText(e) {
  const t = String(e.t || '').trim(), punkt = (x) => (x && !/[.!?]$/.test(x) ? x + '.' : x), wt = (am) => `${fmt.w(am)}, ${fmt.dj(am)}, ${fmt.t(am)} Uhr`;
  if (e.typ === 'anruf') {
    const kopf = e.r === 'te' && e.am ? `Termin vereinbart: ${wt(e.am)}.` : e.r === 'rr' && e.am ? `Rückruf vereinbart: ${wt(e.am)}.` : e.r === 'ki' && e.grund ? `Kein Interesse. Grund: ${e.grund}.` : `${ergName(e.r)}.`;
    return [kopf, punkt(t)].filter(Boolean).join(' ');
  }
  if (e.typ === 'termin') return [`Termin: ${wt(e.am)}.`, punkt(t)].filter(Boolean).join(' ');
  if (e.typ === 'wv') return [`Wiedervorlage: ${wt(e.am)}.`, punkt(t)].filter(Boolean).join(' ');
  if (e.typ === 'antwort' && ANTWORT[e.art]) return [`${ANTWORT[e.art]}.`, e.grund ? `Grund: ${e.grund}.` : '', t].filter(Boolean).join(' ');
  if (e.typ === 'status') return `Stufe: ${stufeName(e.stufe)}`;
  return t;
}
export const offeneAufgaben = (S) => Object.values(S.aufgaben).filter((a) => !a.x && !a.fertig).sort((a, b) => (a.am || 9e15) - (b.am || 9e15));
