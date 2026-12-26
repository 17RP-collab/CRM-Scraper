/* Angebote und Rechnungen: Nummern, Summen, Pflichtangaben, PDF. Beträge werden in Cent gerechnet. */
import { Pdf, umbruch } from './pdf.js';
export const ARTEN = { angebot: 'Angebot', rechnung: 'Rechnung', storno: 'Stornorechnung' };
export const STAND = { offen: 'Offen', angenommen: 'Angenommen', abgelehnt: 'Abgelehnt', bezahlt: 'Bezahlt', storniert: 'Storniert' };
const BELEG0 = { name: '', str: '', plz: '', ort: '', steuernr: '', ustid: '', klein: true, satz: 19, iban: '', bank: '', ziel: 14, gueltig: 14, startRe: 1, startAn: 1, schluss: '', mail: '' };
export const ich = (s) => ({ ...BELEG0, name: [s.firma, s.name].filter(Boolean)[0] || '', ...(s.beleg || {}) });
const cent = (n) => Math.round((+n || 0) * 100);
export function summe(b) { const netto = b.pos.reduce((s, p) => s + Math.round((+p.n || 0) * cent(p.e)), 0), steuer = b.klein ? 0 : Math.round((netto * (+b.satz || 0)) / 100); return { netto: netto / 100, steuer: steuer / 100, brutto: (netto + steuer) / 100 }; }
const alle = (S) => Object.values(S.belege).filter((b) => !b.x);
/* Rechnung und Storno teilen sich einen Nummernkreis, Angebote haben einen eigenen. Jedes Jahr beginnt neu. */
const KREIS = (art) => (art === 'angebot' ? 'AN' : 'RE');
export function naechsteNr(S, art, tag, s) { const j = String(tag).slice(0, 4), k = KREIS(art), p = `${k}-${j}-`, da = alle(S).filter((b) => String(b.nr).startsWith(p)).map((b) => +b.nr.slice(p.length) || 0), i = ich(s), start = Math.max(1, +(k === 'RE' ? i.startRe : i.startAn) || 1); return p + String(Math.max(start - 1, ...da) + 1).padStart(3, '0'); }
/* Zwei Geräte ohne Abgleich können dieselbe Nummer vergeben */
export const doppelteNr = (S) => { const z = {}; for (const b of alle(S)) z[b.nr] = (z[b.nr] || 0) + 1; return Object.keys(z).filter((k) => z[k] > 1); };
export const liste = (S) => alle(S).sort((a, b) => String(b.datum).localeCompare(String(a.datum)) || b.ts - a.ts);
export const ueberfaellig = (b, heute) => b.art === 'rechnung' && b.stand === 'offen' && b.bis && b.bis < heute;
/* Mahnstufen stehen in der Rechnung: mahn = [{ s: Stufe 1 bis 3, am, bis, geb }] */
export const MAHN = { 1: 'Zahlungserinnerung', 2: '1. Mahnung', 3: 'Letzte Mahnung' };
export const mahnungen = (b) => (Array.isArray(b.mahn) ? b.mahn : []).filter((m) => m && MAHN[m.s] && /^\d{4}-\d\d-\d\d$/.test(m.am) && /^\d{4}-\d\d-\d\d$/.test(m.bis)).map((m) => ({ s: +m.s, am: m.am, bis: m.bis, geb: Math.min(500, Math.max(0, +m.geb || 0)) }));
export const letzteMahnung = (b) => mahnungen(b).at(-1) || null;
/* Bis wann läuft die Frist gerade, und ist wieder etwas zu tun? */
export const fristBis = (b) => (letzteMahnung(b) || b).bis;
export const mahnDran = (b, heute) => ueberfaellig(b, heute) && fristBis(b) < heute;
export const naechsteStufe = (b) => { const m = letzteMahnung(b); return !m ? 1 : m.s < 3 ? m.s + 1 : 0; };
export const offenerBetrag = (b) => (Math.round(summe(b).brutto * 100) + mahnungen(b).reduce((s, m) => s + Math.round(m.geb * 100), 0)) / 100;
export const mahnName = (b, m) => `${MAHN[m.s]}-${b.nr}.pdf`.replace(/[^\w.-]+/g, '-').replace(/^-+/, '');
export const abgelaufen = (b, heute) => b.art === 'angebot' && b.stand === 'offen' && b.bis && b.bis < heute;
export const plusTag = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + (+n || 0)); return d.toISOString().slice(0, 10); };
/* IBAN mit Prüfziffer */
export function ibanOk(t) { const x = String(t || '').replace(/\s/g, '').toUpperCase(); if (!/^[A-Z]{2}\d{2}[A-Z\d]{11,30}$/.test(x)) return false; let r = 0; for (const c of x.slice(4) + x.slice(0, 4)) for (const z of /\d/.test(c) ? c : String(c.charCodeAt(0) - 55)) r = (r * 10 + +z) % 97; return r === 1; }
/* Was fehlt noch? Für Rechnungen gelten die Pflichtangaben aus § 14 UStG und § 34a UStDV. */
export function fehlt(b, s) {
  const i = ich(s), F = [], re = b.art !== 'angebot'; if (!i.name) F.push('dein Name'); if (!i.str || !i.plz || !i.ort) F.push('deine Anschrift'); if (re && !i.steuernr && !i.ustid) F.push('deine Steuernummer oder USt-IdNr.');
  if (!b.an.firma && !b.an.person) F.push('der Name des Kunden'); if (re && (!b.an.str || !b.an.plz || !b.an.ort)) F.push('die Anschrift des Kunden'); if (re && !b.leistung) F.push('der Zeitraum der Leistung'); if (!b.pos.length || b.pos.some((p) => !p.t)) F.push('eine Bezeichnung für jede Position'); return F;
}
/* Auf dem Beleg selbst immer deutsch, in englischen Mails und der englischen Oberfläche mit en */
export const eur = (n, en) => { const z = (+n || 0).toLocaleString(en ? 'en-GB' : 'de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); return en ? `€${z}` : `${z} €`; };
export const dat = (iso, en) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ''); return m ? [m[3], m[2], m[1]].join(en ? '/' : '.') : ''; };
export const dateiname = (b) => `${ARTEN[b.art]}-${b.nr}.pdf`.replace(/[^\w.-]+/g, '-');
/* Absender steht im Beleg selbst, damit eine alte Rechnung sich nicht mit den Einstellungen ändert */
export const absender = (s) => { const { name, str, plz, ort, steuernr, ustid, iban, bank } = ich(s); return { name, str, plz, ort, steuernr, ustid, iban, bank, mail: ich(s).mail || '', tel: s.telefon || '' }; };
const L = 57, R = 538, GRAU = [0.4, 0.45, 0.43], GRUEN = [0.043, 0.37, 0.33];
export function pdf(b) {
  const v = b.von, P = new Pdf(`${ARTEN[b.art]} ${b.nr}`), T = summe(b), a = b.an; let y;
  P.text(L, 60, v.name, { g: 15, fett: true, f: GRUEN }); [v.str, [v.plz, v.ort].filter(Boolean).join(' '), v.tel, v.mail].filter(Boolean).forEach((t, i) => P.text(R, 54 + i * 12, t, { g: 8.5, f: GRAU, rechts: true }));
  P.text(L, 128, [v.name, v.str, [v.plz, v.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ').slice(0, 95), { g: 7, f: GRAU }); y = 146;
  for (const t of [a.firma, a.person, a.str, [a.plz, a.ort].filter(Boolean).join(' ')].filter(Boolean)) for (const z of umbruch(t, 250, 10.5).slice(0, 2)) { P.text(L, y, z, { g: 10.5 }); y += 14; }
  let ry = 146; for (const [k, w] of [['Nummer', b.nr], ['Datum', dat(b.datum)], b.art === 'angebot' ? ['Gültig bis', dat(b.bis)] : ['Leistung', b.leistung], b.art === 'rechnung' && b.bis ? ['Zahlbar bis', dat(b.bis)] : null, v.steuernr && ['Steuernummer', v.steuernr], v.ustid && ['USt-IdNr.', v.ustid]].filter((x) => x && x[1])) { P.text(350, ry, k, { g: 9, f: GRAU }); for (const z of umbruch(w, 115, 9)) { P.text(425, ry, z, { g: 9 }); ry += 13; } }
  y = Math.max(y, ry, 215) + 28; P.text(L, y, `${ARTEN[b.art]} ${b.nr}`, { g: 17, fett: true }); y += 24;
  const absatz = (t, o = {}) => { for (const z of umbruch(t, R - L, 10)) { platz(14); P.text(L, y, z, { g: 10, ...o }); y += 14; } }, kopfzeile = () => { P.flaeche(L - 6, y - 11, R - L + 12, 18, [0.94, 0.96, 0.955]); P.text(L, y + 1.5, 'Leistung', { g: 8.5, fett: true }); P.text(372, y + 1.5, 'Menge', { g: 8.5, fett: true, rechts: true }); P.text(455, y + 1.5, 'Einzelpreis', { g: 8.5, fett: true, rechts: true }); P.text(R, y + 1.5, 'Summe', { g: 8.5, fett: true, rechts: true }); y += 22; };
  let tab = false; function platz(h) { if (y + h <= 755) return; P.seite(); y = 70; if (tab) kopfzeile(); }
  if (b.art === 'storno') absatz(`Diese Rechnung storniert die Rechnung ${b.zuNr} vom ${dat(b.zuDatum)} vollständig.`); if (b.text) absatz(b.text); y += 10; kopfzeile(); tab = true;
  for (const p of b.pos) { const t = umbruch(p.t, 265, 10, true), u = p.d ? umbruch(p.d, 265, 8.5) : [], h = t.length * 13 + u.length * 11 + 9; platz(Math.min(h, 200)); P.text(372, y, (+p.n || 0).toLocaleString('de-DE', { maximumFractionDigits: 2 }), { rechts: true }); P.text(455, y, eur(p.e), { rechts: true }); P.text(R, y, eur(Math.round((+p.n || 0) * cent(p.e)) / 100), { rechts: true }); for (const z of t) { platz(13); P.text(L, y, z, { fett: true }); y += 13; } for (const z of u) { platz(11); P.text(L, y, z, { g: 8.5, f: GRAU }); y += 11; } P.linie(L - 6, y - 3, R + 6); y += 12; }
  tab = false; platz(70); y += 4; const zeile = (k, w, fett) => { P.text(455, y, k, { g: fett ? 11.5 : 10, fett, rechts: true }); P.text(R, y, w, { g: fett ? 11.5 : 10, fett, rechts: true }); y += fett ? 20 : 15; };
  if (!b.klein) { zeile('Summe netto', eur(T.netto)); zeile(`Umsatzsteuer ${b.satz} %`, eur(T.steuer)); } y += 2; zeile(b.art === 'storno' ? 'Stornobetrag' : 'Gesamtbetrag', eur(T.brutto), true); y += 8;
  if (b.klein) absatz('Kein Steuerausweis aufgrund der Anwendung der Kleinunternehmerregelung (§ 19 UStG).');
  if (b.art === 'rechnung') { y += 4; absatz(`Bitte überweisen Sie ${eur(T.brutto)} bis zum ${dat(b.bis)}${v.iban ? ` auf das unten genannte Konto. Verwendungszweck: ${b.nr}` : ''}.`); } if (b.schluss) { y += 4; absatz(b.schluss); }
  const n = P.S.length, fuss = [v.name, v.iban && `IBAN ${v.iban.replace(/\s/g, '').replace(/.{4}(?=.)/g, '$& ')}`, v.bank, v.ustid ? `USt-IdNr. ${v.ustid}` : v.steuernr && `Steuernummer ${v.steuernr}`].filter(Boolean).join('   ·   ');
  P.S.forEach((o, i) => { P.o = o; P.linie(L, 782, R); umbruch(fuss, n > 1 ? 400 : R - L, 8).slice(0, 2).forEach((z, j) => P.text(L, 796 + j * 11, z, { g: 8, f: GRAU })); if (n > 1) P.text(R, 796, `Seite ${i + 1} von ${n}`, { g: 8, f: GRAU, rechts: true }); });
  return P.bytes();
}
/* Mahnschreiben auf einer Seite, immer deutsch wie die Rechnung */
export function mahnPdf(b, m) {
  const v = b.von, a = b.an, P = new Pdf(`${MAHN[m.s]} ${b.nr}`), M_ = mahnungen(b).filter((x) => x.s <= m.s && x.am <= m.am), offen = (Math.round(summe(b).brutto * 100) + M_.reduce((s, x) => s + Math.round(x.geb * 100), 0)) / 100; let y = 146;
  P.text(L, 60, v.name, { g: 15, fett: true, f: GRUEN }); [v.str, [v.plz, v.ort].filter(Boolean).join(' '), v.tel, v.mail].filter(Boolean).forEach((t, i) => P.text(R, 54 + i * 12, t, { g: 8.5, f: GRAU, rechts: true })); P.text(L, 128, [v.name, v.str, [v.plz, v.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ').slice(0, 95), { g: 7, f: GRAU });
  for (const t of [a.firma, a.person, a.str, [a.plz, a.ort].filter(Boolean).join(' ')].filter(Boolean)) for (const z of umbruch(t, 250, 10.5).slice(0, 2)) { P.text(L, y, z, { g: 10.5 }); y += 14; }
  P.text(350, 146, 'Datum', { g: 9, f: GRAU }); P.text(425, 146, dat(m.am), { g: 9 }); P.text(350, 159, 'Rechnung', { g: 9, f: GRAU }); P.text(425, 159, b.nr, { g: 9 }); y = 243; P.text(L, y, `${MAHN[m.s]} zur Rechnung ${b.nr}`, { g: 17, fett: true }); y += 28;
  const absatz = (t) => { for (const z of umbruch(t, R - L, 10)) { P.text(L, y, z, { g: 10 }); y += 14; } y += 8; }, zeile = (k, w, fett) => { P.text(L, y, k, { g: 10, fett }); P.text(R, y, w, { g: 10, fett, rechts: true }); y += 8; P.linie(L, y - 3, R); y += 12; };
  absatz(m.s === 1 ? `für die Rechnung ${b.nr} vom ${dat(b.datum)} habe ich noch keinen Zahlungseingang gefunden. Sicher ist es nur untergegangen.` : m.s === 2 ? `trotz meiner Erinnerung ist die Rechnung ${b.nr} vom ${dat(b.datum)} noch offen. Sie war am ${dat(b.bis)} fällig.` : `die Rechnung ${b.nr} vom ${dat(b.datum)} ist trotz mehrerer Schreiben noch immer offen. Dies ist meine letzte Mahnung.`);
  zeile(`Rechnung ${b.nr}, fällig am ${dat(b.bis)}`, eur(summe(b).brutto)); for (const x of M_) if (x.geb) zeile(`Mahngebühr vom ${dat(x.am)}`, eur(x.geb)); zeile('Offener Betrag', eur(offen), true); y += 10;
  absatz(`Bitte überweisen Sie ${eur(offen)} bis zum ${dat(m.bis)}${v.iban ? ` auf das unten genannte Konto. Verwendungszweck: ${b.nr}` : ''}.`); if (m.s === 3) absatz('Geht der Betrag bis dahin nicht ein, behalte ich mir ein gerichtliches Mahnverfahren vor.'); absatz('Haben Sie inzwischen bezahlt? Dann ist dieses Schreiben erledigt.'); absatz('Mit freundlichen Grüßen'); absatz(v.name);
  P.linie(L, 782, R); umbruch([v.name, v.iban && `IBAN ${v.iban.replace(/\s/g, '').replace(/.{4}(?=.)/g, '$& ')}`, v.bank].filter(Boolean).join('   ·   '), R - L, 8).slice(0, 2).forEach((z, j) => P.text(L, 796 + j * 11, z, { g: 8, f: GRAU })); return P.bytes();
}
/* Ein Beleg aus einer Datei oder vom anderen Gerät: nur bekannte Felder in erwarteter Form */
export const gueltig = (b) => !!(b && ARTEN[b.art] && Array.isArray(b.pos) && b.an && b.von && b.nr);
/* Umsatz je Monat: neue Leads, Angeschriebene, Antworten, Abschlüsse, Einnahmen */
export function monate(S, Ls, anzahl, now = new Date()) {
  const M = Array.from({ length: anzahl }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - anzahl + 1 + i, 1); return { von: +d, bis: +new Date(d.getFullYear(), d.getMonth() + 1, 1), leads: 0, raus: 0, ant: 0, gew: 0, ein: 0, gestellt: 0 }; }), im = (ts, k, n = 1) => { const m = ts && M.find((x) => ts >= x.von && ts < x.bis); if (m) m[k] += n; }, mittag = (iso) => +new Date(iso + 'T12:00');
  for (const l of Ls) { im(l.neuSeit, 'leads'); im(l.geantwortet, 'ant'); const e = l.nachrichten.at(-1); if (e) im(e.ts, 'raus'); const g = l.eintraege.filter((x) => x.typ === 'status' && x.stufe === 'fertig').at(-1); if (g && l.stufe === 'fertig') im(g.ts, 'gew'); }
  for (const b of alle(S)) { if (!gueltig(b) || b.art === 'angebot') continue; const n = summe(b).netto; if (b.art === 'rechnung' && b.stand === 'bezahlt') im(mittag(b.bezahlt || b.datum), 'ein', n); if (b.art === 'rechnung' && b.stand !== 'storniert') im(mittag(b.datum), 'gestellt', n); } return M;
}
