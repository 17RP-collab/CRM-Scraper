/* Angebote und Rechnungen: Nummern, Summen, Pflichtangaben, Zahlungen, PDF. Beträge werden in Cent gerechnet. */
import { Pdf, umbruch } from './pdf.js';
import { zugferd, zfFehlt, ZF_NAME, ZF_PROFIL } from './zugferd.js';
import { giro } from './giro.js';
export const ARTEN = { angebot: 'Angebot', rechnung: 'Rechnung', storno: 'Stornorechnung', gutschrift: 'Rechnungskorrektur' };
export const STAND = { entwurf: 'Entwurf', offen: 'Offen', angenommen: 'Angenommen', abgelehnt: 'Abgelehnt', bezahlt: 'Bezahlt', storniert: 'Storniert' };
/* Einheiten: Kennung, Name in der Auswahl, Kürzel auf dem PDF, amtlicher Code für die E-Rechnung */
export const EINHEITEN = [['', 'Stück oder ohne', '', 'C62'], ['std', 'Stunden', 'Std.', 'HUR'], ['tag', 'Tage', 'Tage', 'DAY'], ['monat', 'Monate', 'Mon.', 'MON'], ['pausch', 'Pauschal', 'pausch.', 'LS'], ['km', 'Kilometer', 'km', 'KMT']];
export const einheit = (p) => EINHEITEN.find((e) => e[0] === (p.eh || '')) || EINHEITEN[0];
/* Länder für Anschriften. Die EU-Länder zählen bei der Steuer anders als der Rest. */
export const LAENDER = [['DE', 'Deutschland'], ['AT', 'Österreich'], ['CH', 'Schweiz'], ['LI', 'Liechtenstein'], ['LU', 'Luxemburg'], ['BE', 'Belgien'], ['BG', 'Bulgarien'], ['DK', 'Dänemark'], ['EE', 'Estland'], ['FI', 'Finnland'], ['FR', 'Frankreich'], ['GR', 'Griechenland'], ['GB', 'Großbritannien'], ['IE', 'Irland'], ['IT', 'Italien'], ['HR', 'Kroatien'], ['LV', 'Lettland'], ['LT', 'Litauen'], ['MT', 'Malta'], ['NL', 'Niederlande'], ['NO', 'Norwegen'], ['PL', 'Polen'], ['PT', 'Portugal'], ['RO', 'Rumänien'], ['SE', 'Schweden'], ['SK', 'Slowakei'], ['SI', 'Slowenien'], ['ES', 'Spanien'], ['CZ', 'Tschechien'], ['TR', 'Türkei'], ['HU', 'Ungarn'], ['US', 'USA'], ['CY', 'Zypern']];
export const EU = new Set('AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK'.split(' '));
export const land = (a) => (LAENDER.some(([k]) => k === (a || {}).land) ? a.land : 'DE'), landName = (k) => (LAENDER.find((x) => x[0] === k) || [])[1] || '';
/* Eine Rechnung hat entweder normale Umsatzsteuer oder einen Grund, warum keine draufsteht */
export const STEUER = { normal: 'Mit Umsatzsteuer', klein: 'Kleinunternehmer, § 19 UStG', rc: 'Firma im EU-Ausland (Reverse Charge)', dritt: 'Firma außerhalb der EU (nicht steuerbar)' };
export const steuerart = (b) => (b.st === 'rc' || b.st === 'dritt' ? b.st : b.klein ? 'klein' : 'normal');
export const STEUERSATZ = [19, 7];
export const STEUERTEXT = { klein: 'Kein Steuerausweis aufgrund der Anwendung der Kleinunternehmerregelung (§ 19 UStG).', rc: 'Steuerschuldnerschaft des Leistungsempfängers (Reverse Charge, § 13b UStG, Art. 196 MwStSystRL).', dritt: 'Die Leistung ist in Deutschland nicht steuerbar (§ 3a Abs. 2 UStG).' };
const BELEG0 = { name: '', str: '', plz: '', ort: '', steuernr: '', ustid: '', klein: true, satz: 19, iban: '', bank: '', ziel: 14, gueltig: 14, startRe: 1, startAn: 1, schluss: '', mail: '', skP: 0, skT: 7, qr: true };
export const ich = (s) => ({ ...BELEG0, name: [s.firma, s.name].filter(Boolean)[0] || '', ...(s.beleg || {}) });

/* ---------- Summen ---------- */
/* Kaufmännisch runden, bei Minus genauso wie bei Plus. Sonst weicht ein Storno um einen Cent ab. */
export const rund = (x) => (Math.sign(x) * Math.round(Math.abs(x) + 1e-7)) || 0;
export const cent = (n) => rund((+n || 0) * 100);
export const satzVon = (b, p) => (steuerart(b) !== 'normal' ? 0 : Number.isFinite(+(p.s ?? NaN)) ? +p.s : +b.satz || 0);
export const zeileCent = (p) => rund((+p.n || 0) * cent(p.e));
/* Je Steuersatz eine Gruppe: { satz, netto, steuer } in Cent, der höchste Satz zuerst */
export function steuern(b) { const G = new Map(); for (const p of b.pos) { const s = satzVon(b, p); G.set(s, (G.get(s) || 0) + zeileCent(p)); } if (!G.size) G.set(steuerart(b) === 'normal' ? +b.satz || 0 : 0, 0); return [...G].sort((x, y) => y[0] - x[0]).map(([satz, netto]) => ({ satz, netto, steuer: rund((netto * satz) / 100) })); }
export function summe(b) { let netto = 0, steuer = 0; for (const g of steuern(b)) { netto += g.netto; steuer += g.steuer; } return { netto: netto / 100, steuer: steuer / 100, brutto: (netto + steuer) / 100 }; }
/* Schlussrechnung: Was mit Teilrechnungen schon bezahlt ist, geht ab */
export const abzuege = (b) => (Array.isArray(b.abzug) ? b.abzug : []).filter((x) => x && x.nr).map((x) => ({ nr: String(x.nr), datum: String(x.datum || ''), netto: +x.netto || 0, steuer: +x.steuer || 0, brutto: +x.brutto || 0 }));
export const zahlbar = (b) => (cent(summe(b).brutto) - abzuege(b).reduce((s, x) => s + cent(x.brutto), 0)) / 100;
export const korrekturen = (b) => (Array.isArray(b.korr) ? b.korr : []).filter((x) => x && x.nr).map((x) => ({ nr: String(x.nr), betrag: +x.betrag || 0, am: String(x.am || '') }));
/* Zahlungen: [{ am, b: Betrag }]. nach: was mit Skonto oder als Rest erlassen ist */
export const zahlungen = (b) => (Array.isArray(b.zahl) ? b.zahl : []).filter((z) => z && /^\d{4}-\d\d-\d\d$/.test(z.am) && Number.isFinite(+z.b)).map((z) => ({ am: z.am, b: +z.b }));
export const bezahltBisher = (b) => zahlungen(b).reduce((s, z) => s + cent(z.b), 0) / 100;
/* Noch offen, ohne Mahngebühren */
export const rest = (b) => (cent(zahlbar(b)) - korrekturen(b).reduce((s, x) => s + cent(x.betrag), 0) - cent(bezahltBisher(b)) - cent(b.nach)) / 100;

/* Was von einer Abschlagsrechnung angekommen ist, geht in der Schlussrechnung ab. Skonto oder eine Korrektur mindern es. */
export function vereinnahmt(b) { const T = summe(b), k = zahlungen(b).length && T.brutto ? Math.min(1, bezahltBisher(b) / T.brutto) : 1, br = rund(cent(T.brutto) * k), st = rund(cent(T.steuer) * k); return { nr: b.nr, datum: b.datum, netto: (br - st) / 100, steuer: st / 100, brutto: br / 100 }; }
/* Abschlagsrechnungen, die zusammengehören. key: Kennung des Angebots oder der ersten Abschlagsrechnung */
export const abschlaege = (S, key) => alle(S).filter((b) => gueltig(b) && b.art === 'rechnung' && b.teil === 'abschlag' && b.auf && b.auf.id === key && b.stand !== 'storniert' && !entwurf(b)).sort((a, b) => String(a.nr).localeCompare(String(b.nr)));
/* Die Schlussrechnung, in der diese Abschlagsrechnung schon abgezogen ist */
export const schlussZu = (S, b) => alle(S).find((x) => gueltig(x) && x.art === 'rechnung' && x.stand !== 'storniert' && abzuege(x).some((a) => a.nr === b.nr)) || null;

/* ---------- Nummern ---------- */
const alle = (S) => Object.values(S.belege).filter((b) => !b.x);
/* Rechnung, Korrektur und Storno teilen sich einen Nummernkreis, Angebote haben einen eigenen. Jedes Jahr beginnt neu. Entwürfe haben noch keine Nummer. */
const KREIS = (art) => (art === 'angebot' ? 'AN' : 'RE');
export function naechsteNr(S, art, tag, s) { const j = String(tag).slice(0, 4), k = KREIS(art), p = `${k}-${j}-`, da = alle(S).filter((b) => String(b.nr).startsWith(p)).map((b) => +b.nr.slice(p.length) || 0), i = ich(s), start = Math.max(1, +(k === 'RE' ? i.startRe : i.startAn) || 1); return p + String(Math.max(start - 1, ...da) + 1).padStart(3, '0'); }
/* Zwei Geräte ohne Abgleich können dieselbe Nummer vergeben */
export const doppelteNr = (S) => { const z = {}; for (const b of alle(S)) if (b.nr) z[b.nr] = (z[b.nr] || 0) + 1; return Object.keys(z).filter((k) => z[k] > 1); };
export const entwurf = (b) => b.stand === 'entwurf';
export const nrText = (b) => b.nr || 'Entwurf';
export const titel = (b) => (b.art === 'rechnung' && b.teil === 'abschlag' ? 'Abschlagsrechnung' : b.art === 'rechnung' && b.teil === 'schluss' ? 'Schlussrechnung' : ARTEN[b.art]);
/* Entwürfe zuerst, danach das Neueste */
export const liste = (S) => alle(S).sort((a, b) => entwurf(b) - entwurf(a) || String(b.datum).localeCompare(String(a.datum)) || b.ts - a.ts);

/* ---------- Stand ---------- */
export const ueberfaellig = (b, heute) => b.art === 'rechnung' && b.stand === 'offen' && b.bis && b.bis < heute;
/* Mahnstufen stehen in der Rechnung: mahn = [{ s: Stufe 1 bis 3, am, bis, geb }] */
export const MAHN = { 1: 'Zahlungserinnerung', 2: '1. Mahnung', 3: 'Letzte Mahnung' };
export const mahnungen = (b) => (Array.isArray(b.mahn) ? b.mahn : []).filter((m) => m && MAHN[m.s] && /^\d{4}-\d\d-\d\d$/.test(m.am) && /^\d{4}-\d\d-\d\d$/.test(m.bis)).map((m) => ({ s: +m.s, am: m.am, bis: m.bis, geb: Math.min(500, Math.max(0, +m.geb || 0)) }));
export const letzteMahnung = (b) => mahnungen(b).at(-1) || null;
/* Bis wann läuft die Frist gerade, und ist wieder etwas zu tun? */
export const fristBis = (b) => (letzteMahnung(b) || b).bis;
export const mahnDran = (b, heute) => ueberfaellig(b, heute) && fristBis(b) < heute;
export const naechsteStufe = (b) => { const m = letzteMahnung(b); return !m ? 1 : m.s < 3 ? m.s + 1 : 0; };
export const offenerBetrag = (b) => (cent(rest(b)) + mahnungen(b).reduce((s, m) => s + cent(m.geb), 0)) / 100;
export const mahnName = (b, m) => `${MAHN[m.s]}-${b.nr}.pdf`.replace(/[^\w.-]+/g, '-').replace(/^-+/, '');
export const abgelaufen = (b, heute) => b.art === 'angebot' && b.stand === 'offen' && b.bis && b.bis < heute;
/* Ein Wort für die Übersicht: entwurf, offen, versendet, teil, spaet, bezahlt, storniert, bei Angeboten auch angenommen, abgelehnt, ab */
export function lage(b, heute) {
  if (entwurf(b)) return 'entwurf'; if (b.art === 'storno' || b.art === 'gutschrift') return b.art; if (b.stand !== 'offen') return STAND[b.stand] ? b.stand : 'offen'; if (b.art === 'angebot') return abgelaufen(b, heute) ? 'ab' : b.gesendet ? 'versendet' : 'offen';
  return ueberfaellig(b, heute) ? 'spaet' : zahlungen(b).length ? 'teil' : b.gesendet ? 'versendet' : 'offen';
}
export const plusTag = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + (+n || 0)); return d.toISOString().slice(0, 10); };
/* Skonto: { p: Prozent, t: Tage } ergibt Frist und Betrag */
export function skonto(b) { const p = +((b.skonto || {}).p) || 0, t = Math.round(+((b.skonto || {}).t) || 0); if (b.art !== 'rechnung' || p <= 0 || p > 20 || t < 1 || !/^\d{4}-\d\d-\d\d$/.test(b.datum || '')) return null; const ab = rund((cent(zahlbar(b)) * p) / 100); return { p, t, bis: plusTag(b.datum, t), ab: ab / 100, betrag: (cent(zahlbar(b)) - ab) / 100 }; }
/* Zahlung eintragen. erlassen: Der Rest wird nicht mehr verlangt, zum Beispiel wegen Skonto. Ist nichts mehr offen, gilt die Rechnung als bezahlt. */
export function mitZahlung(b, am, betrag, erlassen) { const n = { ...b, zahl: [...zahlungen(b), { am, b: cent(betrag) / 100 }] }, r = rest(n); if (erlassen && r > 0) n.nach = (cent(n.nach) + cent(r)) / 100; return rest(n) <= 0 ? { ...n, stand: 'bezahlt', bezahlt: am } : { ...n, stand: 'offen', bezahlt: '' }; }

/* IBAN mit Prüfziffer */
export function ibanOk(t) { const x = String(t || '').replace(/\s/g, '').toUpperCase(); if (!/^[A-Z]{2}\d{2}[A-Z\d]{11,30}$/.test(x)) return false; let r = 0; for (const c of x.slice(4) + x.slice(0, 4)) for (const z of /\d/.test(c) ? c : String(c.charCodeAt(0) - 55)) r = (r * 10 + +z) % 97; return r === 1; }
export const ustidOk = (t) => /^[A-Z]{2}[A-Z\d+*]{2,13}$/.test(String(t || ''));
/* Was fehlt noch? Für Rechnungen gelten die Pflichtangaben aus §§ 14, 14a UStG und § 34a UStDV. */
export function fehlt(b, s) {
  const i = ich(s), F = [], re = b.art !== 'angebot', st = steuerart(b), L = land(b.an); if (!i.name) F.push('dein Name'); if (!i.str || !i.plz || !i.ort) F.push('deine Anschrift'); if (re && !i.steuernr && !i.ustid) F.push('deine Steuernummer oder USt-IdNr.'); else if (st === 'rc' && !i.ustid) F.push('deine USt-IdNr.');
  if (!b.an.firma && !b.an.person) F.push('der Name des Kunden'); if (re && (!b.an.str || !b.an.plz || !b.an.ort)) F.push('die Anschrift des Kunden'); if (st === 'rc' && !ustidOk(b.an.ustid)) F.push('die USt-IdNr. des Kunden'); if (st === 'rc' && (L === 'DE' || !EU.has(L))) F.push('ein Land in der EU außer Deutschland'); if (st === 'dritt' && EU.has(L)) F.push('ein Land außerhalb der EU'); if (re && !b.leistung) F.push('der Zeitraum der Leistung'); if (!b.pos.length || b.pos.some((p) => !p.t)) F.push('eine Bezeichnung für jede Position'); return F;
}
/* Auf dem Beleg selbst immer deutsch, in englischen Mails und der englischen Oberfläche mit en */
export const eur = (n, en) => { const z = (+n || 0).toLocaleString(en ? 'en-GB' : 'de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); return en ? `€${z}` : `${z} €`; };
export const dat = (iso, en) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ''); return m ? [m[3], m[2], m[1]].join(en ? '/' : '.') : ''; };
export const dateiname = (b) => `${titel(b)}-${nrText(b)}.pdf`.replace(/[^\w.-]+/g, '-');
/* Absender steht im Beleg selbst, damit eine alte Rechnung sich nicht mit den Einstellungen ändert */
export const absender = (s) => { const { name, str, plz, ort, steuernr, ustid, iban, bank } = ich(s); return { name, str, plz, ort, steuernr, ustid, iban, bank, mail: ich(s).mail || '', tel: s.telefon || '' }; };

/* ---------- PDF ---------- */
const L = 57, R = 538, GRAU = [0.4, 0.45, 0.43], GRUEN = [0.043, 0.37, 0.33];
const zeit = (iso) => Date.parse(`${iso}T12:00:00Z`) || 0, ibanSchoen = (t) => String(t).replace(/\s/g, '').replace(/.{4}(?=.)/g, '$& ');
const empfaenger = (a) => [a.firma, a.person, a.str, [a.plz, a.ort].filter(Boolean).join(' '), land(a) !== 'DE' && landName(land(a)).toUpperCase()].filter(Boolean);
/* Rechnungen tragen ihre Daten als ZUGFeRD-Datei in sich. Entwürfe und Angebote nicht. */
export const istZugferd = (b) => b.art !== 'angebot' && !entwurf(b) && !!b.nr && !zfFehlt(b).length;
export function pdf(b) {
  const v = b.von, zf = istZugferd(b), P = new Pdf(`${titel(b)} ${nrText(b)}`, { zeit: zeit(b.datum), xml: zf ? { name: ZF_NAME, profil: ZF_PROFIL, text: zugferd(b) } : null }), T = summe(b), a = b.an, st = steuerart(b), G = steuern(b), viele = st === 'normal' && G.length > 1, AB = abzuege(b), zahl = zahlbar(b), sk = skonto(b); let y;
  P.text(L, 60, v.name, { g: 15, fett: true, f: GRUEN }); [v.str, [v.plz, v.ort].filter(Boolean).join(' '), v.tel, v.mail].filter(Boolean).forEach((t, i) => P.text(R, 54 + i * 12, t, { g: 8.5, f: GRAU, rechts: true }));
  P.text(L, 128, [v.name, v.str, [v.plz, v.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ').slice(0, 95), { g: 7, f: GRAU }); y = 146;
  for (const t of empfaenger(a)) for (const z of umbruch(t, 250, 10.5).slice(0, 2)) { P.text(L, y, z, { g: 10.5 }); y += 14; }
  let ry = 146; for (const [k, w] of [['Nummer', nrText(b)], ['Datum', dat(b.datum)], b.art === 'angebot' ? ['Gültig bis', dat(b.bis)] : ['Leistung', b.leistung], b.art === 'rechnung' && b.bis ? ['Zahlbar bis', dat(b.bis)] : null, v.steuernr && ['Steuernummer', v.steuernr], v.ustid && ['USt-IdNr.', v.ustid], a.ustid && ['Ihre USt-IdNr.', a.ustid], b.ref && ['Ihre Referenz', b.ref]].filter((x) => x && x[1])) { P.text(350, ry, k, { g: 9, f: GRAU }); for (const z of umbruch(w, 113, 9)) { P.text(425, ry, z, { g: 9 }); ry += 13; } }
  y = Math.max(y, ry, 215) + 28; P.text(L, y, `${titel(b)} ${nrText(b)}`, { g: 17, fett: true }); y += 24;
  const absatz = (t, o = {}) => { for (const z of umbruch(t, R - L, 10)) { platz(14); P.text(L, y, z, { g: 10, ...o }); y += 14; } }, SP = viele ? { b: 235, m: 340, e: 420, s: 460 } : { b: 265, m: 372, e: 455 };
  const kopfzeile = () => { P.flaeche(L - 6, y - 11, R - L + 12, 18, [0.94, 0.96, 0.955]); const k = (x, t, r = true) => P.text(x, y + 1.5, t, { g: 8.5, fett: true, rechts: r }); k(L, 'Leistung', false); k(SP.m, 'Menge'); k(SP.e, 'Einzelpreis'); if (viele) k(SP.s, 'USt'); k(R, 'Summe'); y += 22; };
  let tab = false; function platz(h) { if (y + h <= 755) return; P.seite(); y = 70; if (tab) kopfzeile(); }
  if (b.art === 'storno') absatz(`Diese Rechnung storniert die Rechnung ${b.zuNr} vom ${dat(b.zuDatum)} vollständig.`); if (b.art === 'gutschrift') absatz(`Diese Rechnungskorrektur ändert die Rechnung ${b.zuNr} vom ${dat(b.zuDatum)} um den unten genannten Betrag.`); if (b.text) absatz(b.text); y += 10; kopfzeile(); tab = true;
  for (const p of b.pos) { const t = umbruch(p.t, SP.b, 10, true), u = p.d ? umbruch(p.d, SP.b, 8.5) : [], h = t.length * 13 + u.length * 11 + 9, eh = einheit(p)[2]; platz(Math.min(h, 200)); P.text(SP.m, y, `${(+p.n || 0).toLocaleString('de-DE', { maximumFractionDigits: 2 })}${eh ? ` ${eh}` : ''}`, { rechts: true }); P.text(SP.e, y, eur(p.e), { rechts: true }); if (viele) P.text(SP.s, y, `${satzVon(b, p)} %`, { rechts: true }); P.text(R, y, eur(zeileCent(p) / 100), { rechts: true }); for (const z of t) { platz(13); P.text(L, y, z, { fett: true }); y += 13; } for (const z of u) { platz(11); P.text(L, y, z, { g: 8.5, f: GRAU }); y += 11; } P.linie(L - 6, y - 3, R + 6); y += 12; }
  tab = false; platz(70 + G.length * 15); y += 4; const zeile = (k, w, fett) => { platz(20); P.text(455, y, k, { g: fett ? 11.5 : 10, fett, rechts: true }); P.text(R, y, w, { g: fett ? 11.5 : 10, fett, rechts: true }); y += fett ? 20 : 15; };
  if (st !== 'klein') { zeile('Summe netto', eur(T.netto)); if (st === 'normal') for (const g of G) zeile(viele ? `Umsatzsteuer ${g.satz} % auf ${eur(g.netto / 100)}` : `Umsatzsteuer ${g.satz} %`, eur(g.steuer / 100)); } y += 2; zeile(b.art === 'storno' ? 'Stornobetrag' : b.art === 'gutschrift' ? 'Korrekturbetrag' : AB.length ? 'Gesamtleistung' : 'Gesamtbetrag', eur(T.brutto), !AB.length);
  if (AB.length) { for (const x of AB) { zeile(`Bezahlt mit Rechnung ${x.nr} vom ${dat(x.datum)}`, eur(-x.brutto)); if (x.steuer) { P.text(455, y - 3, `darin netto ${eur(x.netto)} und Umsatzsteuer ${eur(x.steuer)}`, { g: 8.5, f: GRAU, rechts: true }); y += 11; } } y += 2; zeile('Noch zu zahlen', eur(zahl), true); } y += 8;
  if (STEUERTEXT[st]) absatz(STEUERTEXT[st]);
  if (b.art === 'rechnung' && zahl > 0) { y += 4; absatz(`Bitte überweisen Sie ${eur(zahl)} bis zum ${dat(b.bis)}${v.iban ? ` auf das unten genannte Konto. Verwendungszweck: ${nrText(b)}` : ''}.`); if (sk) absatz(`Bei Zahlung bis zum ${dat(sk.bis)} dürfen Sie ${sk.p.toLocaleString('de-DE')} % Skonto abziehen. Dann überweisen Sie ${eur(sk.betrag)}.`); }
  if (b.schluss) { y += 4; absatz(b.schluss); }
  const q = b.art === 'rechnung' && !entwurf(b) && b.qr !== false && giro(b); if (q) { platz(92); y += 4; P.qr(L, y, 72, q); P.text(L + 84, y + 32, 'Einfach bezahlen:', { g: 9, fett: true }); P.text(L + 84, y + 45, 'QR-Code mit der Banking-App scannen.', { g: 9, f: GRAU }); y += 84; }
  if (entwurf(b)) P.S.forEach((o) => { P.o = o; P.text(R, 30, 'ENTWURF, noch keine gültige Rechnung', { g: 9, fett: true, f: [0.66, 0.14, 0.11], rechts: true }); });
  const n = P.S.length, fuss = [v.name, v.iban && `IBAN ${ibanSchoen(v.iban)}`, v.bank, v.ustid ? `USt-IdNr. ${v.ustid}` : v.steuernr && `Steuernummer ${v.steuernr}`].filter(Boolean).join('   ·   ');
  P.S.forEach((o, i) => { P.o = o; P.linie(L, 782, R); umbruch(fuss, n > 1 ? 410 : R - L, 8).slice(0, 2).forEach((z, j) => P.text(L, 796 + j * 11, z, { g: 8, f: GRAU })); if (n > 1) P.text(R, 796, `Seite ${i + 1} von ${n}`, { g: 8, f: GRAU, rechts: true }); }); return P.bytes();
}
/* Mahnschreiben auf einer Seite, immer deutsch wie die Rechnung */
export function mahnPdf(b, m) {
  const v = b.von, a = b.an, P = new Pdf(`${MAHN[m.s]} ${b.nr}`, { zeit: zeit(m.am) }), M_ = mahnungen(b).filter((x) => x.s <= m.s && x.am <= m.am), da = zahlungen(b).filter((x) => x.am <= m.am), minus = da.reduce((s, x) => s + cent(x.b), 0) + korrekturen(b).reduce((s, x) => s + cent(x.betrag), 0), offen = (cent(zahlbar(b)) - minus + M_.reduce((s, x) => s + cent(x.geb), 0)) / 100; let y = 146;
  P.text(L, 60, v.name, { g: 15, fett: true, f: GRUEN }); [v.str, [v.plz, v.ort].filter(Boolean).join(' '), v.tel, v.mail].filter(Boolean).forEach((t, i) => P.text(R, 54 + i * 12, t, { g: 8.5, f: GRAU, rechts: true })); P.text(L, 128, [v.name, v.str, [v.plz, v.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ').slice(0, 95), { g: 7, f: GRAU });
  for (const t of empfaenger(a)) for (const z of umbruch(t, 250, 10.5).slice(0, 2)) { P.text(L, y, z, { g: 10.5 }); y += 14; }
  P.text(350, 146, 'Datum', { g: 9, f: GRAU }); P.text(425, 146, dat(m.am), { g: 9 }); P.text(350, 159, 'Rechnung', { g: 9, f: GRAU }); P.text(425, 159, b.nr, { g: 9 }); y = Math.max(243, y + 28); P.text(L, y, `${MAHN[m.s]} zur Rechnung ${b.nr}`, { g: 17, fett: true }); y += 28;
  const absatz = (t) => { for (const z of umbruch(t, R - L, 10)) { P.text(L, y, z, { g: 10 }); y += 14; } y += 8; }, zeile = (k, w, fett) => { P.text(L, y, k, { g: 10, fett }); P.text(R, y, w, { g: 10, fett, rechts: true }); y += 8; P.linie(L, y - 3, R); y += 12; };
  absatz(m.s === 1 ? `für die Rechnung ${b.nr} vom ${dat(b.datum)} habe ich noch keinen ${minus ? 'vollständigen ' : ''}Zahlungseingang gefunden. Sicher ist es nur untergegangen.` : m.s === 2 ? `trotz meiner Erinnerung ist die Rechnung ${b.nr} vom ${dat(b.datum)} noch offen. Sie war am ${dat(b.bis)} fällig.` : `die Rechnung ${b.nr} vom ${dat(b.datum)} ist trotz mehrerer Schreiben noch immer offen. Dies ist meine letzte Mahnung.`);
  zeile(`Rechnung ${b.nr}, fällig am ${dat(b.bis)}`, eur(zahlbar(b))); for (const x of korrekturen(b)) zeile(`Rechnungskorrektur ${x.nr}`, eur(-x.betrag)); for (const x of da) zeile(`Zahlung vom ${dat(x.am)}`, eur(-x.b)); for (const x of M_) if (x.geb) zeile(`Mahngebühr vom ${dat(x.am)}`, eur(x.geb)); zeile('Offener Betrag', eur(offen), true); y += 10;
  absatz(`Bitte überweisen Sie ${eur(offen)} bis zum ${dat(m.bis)}${v.iban ? ` auf das unten genannte Konto. Verwendungszweck: ${b.nr}` : ''}.`); if (m.s === 3) absatz('Geht der Betrag bis dahin nicht ein, behalte ich mir ein gerichtliches Mahnverfahren vor.'); absatz('Haben Sie inzwischen bezahlt? Dann ist dieses Schreiben erledigt.'); absatz('Mit freundlichen Grüßen'); absatz(v.name);
  P.linie(L, 782, R); umbruch([v.name, v.iban && `IBAN ${ibanSchoen(v.iban)}`, v.bank].filter(Boolean).join('   ·   '), R - L, 8).slice(0, 2).forEach((z, j) => P.text(L, 796 + j * 11, z, { g: 8, f: GRAU })); return P.bytes();
}
/* Ein Beleg aus einer Datei oder vom anderen Gerät: nur bekannte Felder in erwarteter Form. Nur ein Entwurf darf ohne Nummer sein. */
export const gueltig = (b) => !!(b && ARTEN[b.art] && Array.isArray(b.pos) && b.an && b.von && (b.nr || entwurf(b)));
/* Eigener Umsatz einer Rechnung ohne Steuer. Was schon in Abschlagsrechnungen steht, zählt dort. */
export const nettoEigen = (b) => (cent(summe(b).netto) - abzuege(b).reduce((s, x) => s + cent(x.netto), 0)) / 100;
/* Umsatz je Monat: neue Leads, Angeschriebene, Antworten, Abschlüsse, Einnahmen */
export function monate(S, Ls, anzahl, now = new Date()) {
  const M = Array.from({ length: anzahl }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - anzahl + 1 + i, 1); return { von: +d, bis: +new Date(d.getFullYear(), d.getMonth() + 1, 1), leads: 0, raus: 0, ant: 0, gew: 0, ein: 0, gestellt: 0 }; }), im = (ts, k, n = 1) => { const m = ts && M.find((x) => ts >= x.von && ts < x.bis); if (m) m[k] += n; }, mittag = (iso) => +new Date(iso + 'T12:00');
  for (const l of Ls) { im(l.neuSeit, 'leads'); im(l.geantwortet, 'ant'); const e = l.nachrichten.at(-1); if (e) im(e.ts, 'raus'); const g = l.eintraege.filter((x) => x.typ === 'status' && x.stufe === 'fertig').at(-1); if (g && l.stufe === 'fertig') im(g.ts, 'gew'); }
  for (const b of alle(S)) {
    if (!gueltig(b) || entwurf(b) || b.art === 'angebot') continue; if (b.art === 'gutschrift') im(mittag(b.datum), 'gestellt', summe(b).netto); if (b.art !== 'rechnung' || b.stand === 'storniert') continue; const n = nettoEigen(b), z = zahlbar(b), teil = z ? n / z : 0, Z = zahlungen(b); im(mittag(b.datum), 'gestellt', n);
    /* Einnahmen nach Zahltag, ohne Steueranteil. Ältere Rechnungen haben nur den Tag, an dem sie bezahlt waren. */
    if (Z.length) for (const x of Z) im(mittag(x.am), 'ein', rund(cent(x.b) * teil) / 100); else if (b.stand === 'bezahlt') im(mittag(b.bezahlt || b.datum), 'ein', n);
    const K = korrekturen(b), zuviel = -rest(b); if (K.length && Z.length && zuviel > 0) im(mittag(K.at(-1).am || b.datum), 'ein', -rund(cent(zuviel) * teil) / 100);
  } return M;
}
