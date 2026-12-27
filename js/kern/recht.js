/* Nutzungsrechte: Was hat ein Kunde gekauft, wo und wie lange darf er es zeigen? Läuft es ab, fragt die App nach.
 * { id, k, was, ab, bis: letzter erlaubter Tag oder leer, wo: [], preis: Verlängerung, strafe: vereinbarte Vertragsstrafe, pr, d: Datei, beleg, geprueft: { am, erg }, hist: [{ ab, bis, re }] } */
import { Pdf, umbruch } from './pdf.js';
import { plusTag, eur, dat } from './beleg.js';
import { tagNr } from './abo.js';
export const WO = [['social', 'Eigene Social-Media-Kanäle'], ['ads', 'Bezahlte Anzeigen'], ['web', 'Website und Shop'], ['mail', 'Newsletter'], ['druck', 'Druck und Laden']];
export const DAUER = [[1, '1 Monat'], [3, '3 Monate'], [6, '6 Monate'], [12, '12 Monate'], [24, '24 Monate'], [0, 'Unbegrenzt'], ['x', 'Eigenes Datum']], BALD = 14;
const istTag = (t) => /^\d{4}-\d\d-\d\d$/.test(t || '');
export const gueltig = (r) => !!(r && !r.x && typeof r.was === 'string' && istTag(r.ab) && (!r.bis || istTag(r.bis)));
/* Drei Monate ab dem 1.12. enden am 28.2. */
export const ende = (ab, monate) => (+monate ? plusTag(tagNr({ takt: 'monat', ab }, +monate), -1) : '');
export const woText = (r) => WO.filter(([k]) => (r.wo || []).includes(k)).map(([, t]) => t);
/* aktiv, bald, frage (abgelaufen, noch nicht nachgesehen), verstoss (läuft trotzdem noch), zu (abgelaufen und offline) */
export function stand(r, heute) { if (!r.bis) return 'aktiv'; const g = r.geprueft && istTag(r.geprueft.am) && r.geprueft.am > r.bis ? r.geprueft.erg : ''; if (r.bis >= heute) return r.bis <= plusTag(heute, BALD) ? 'bald' : 'aktiv'; return g === 'online' ? 'verstoss' : g === 'weg' ? 'zu' : 'frage'; }
export const STAND = { aktiv: ['Gültig', 'g'], bald: ['Läuft bald ab', 'w'], frage: ['Abgelaufen, bitte prüfen', 'w'], verstoss: ['Läuft ohne Rechte weiter', 'r'], zu: ['Abgelaufen, offline', 'n'] };
const RANG = { verstoss: 0, frage: 1, bald: 2, aktiv: 3, zu: 4 };
export const liste = (S, heute, k) => Object.values(S.rechte).filter((r) => gueltig(r) && (!k || r.k === k)).sort((a, b) => RANG[stand(a, heute)] - RANG[stand(b, heute)] || (a.bis || '9').localeCompare(b.bis || '9'));
/* Schließt an die alte Zeit an, wenn sie noch läuft. Sonst zählt es ab heute. */
export function verlaengert(r, monate, heute, re = '') { const ab = r.bis && r.bis >= heute ? plusTag(r.bis, 1) : heute; return { ...r, ab, bis: ende(ab, monate), monate: +monate || 0, geprueft: null, hist: [...(Array.isArray(r.hist) ? r.hist : []), { ab: r.ab, bis: r.bis, re }].slice(-20) }; }
/* Storno der Verlängerung: zurück auf die Zeit davor */
export function zurueck(r, re) { const h = Array.isArray(r.hist) ? r.hist : [], l = h.at(-1); return l && l.re === re ? { ...r, ab: l.ab, bis: l.bis, geprueft: null, hist: h.slice(0, -1) } : null; }
/* Schreiben an den Kunden, wenn die Anzeige ohne Rechte weiterläuft. Ein Muster zum Prüfen, kein Rechtsrat. */
export function schreiben(r, { von, an, heute, frist, strafe }) {
  const P = new Pdf('Nutzung nach Ablauf der Rechte', { zeit: Date.parse(`${heute}T12:00:00Z`) }), L = 57, R = 538, G = [0.4, 0.45, 0.43]; let y = 146;
  P.text(L, 60, von.name, { g: 15, fett: true, f: [0.043, 0.37, 0.33] }); [von.str, [von.plz, von.ort].filter(Boolean).join(' '), von.tel, von.mail].filter(Boolean).forEach((t, i) => P.text(R, 54 + i * 12, t, { g: 8.5, f: G, rechts: true }));
  for (const t of [an.firma, an.person, an.str, [an.plz, an.ort].filter(Boolean).join(' ')].filter(Boolean)) for (const z of umbruch(t, 250, 10.5).slice(0, 2)) { P.text(L, y, z, { g: 10.5 }); y += 14; }
  P.text(R, 146, dat(heute), { g: 10, rechts: true }); y = Math.max(238, y + 28); for (const z of umbruch('Nutzung nach Ablauf der Nutzungsrechte', R - L, 16, true)) { P.text(L, y, z, { g: 16, fett: true }); y += 26; }
  const absatz = (t) => { for (const z of umbruch(t, R - L, 10)) { if (y > 760) { P.seite(); y = 70; } P.text(L, y, z, { g: 10 }); y += 14; } y += 8; }, wo = woText(r);
  absatz('Guten Tag,'); absatz(`für „${r.was}“ hatten Sie Nutzungsrechte vom ${dat(r.ab)} bis zum ${dat(r.bis)}${wo.length ? ` für: ${wo.join(', ')}` : ''}. Diese Rechte sind abgelaufen. Am ${dat((r.geprueft || {}).am || heute)} habe ich gesehen, dass der Inhalt weiter genutzt wird.`);
  absatz(`Bitte nehmen Sie den Inhalt bis zum ${dat(frist)} überall offline und bestätigen Sie mir das kurz schriftlich.`); if (r.preis > 0) absatz(`Möchten Sie ihn weiter nutzen? Dann verlängere ich die Rechte gern. Der Preis dafür beträgt ${eur(r.preis)}, gegebenenfalls zuzüglich Umsatzsteuer.`);
  if (strafe > 0) absatz(`In unserer Vereinbarung ist für die Nutzung nach Ablauf der Rechte eine Vertragsstrafe von ${eur(strafe)} festgelegt. Diesen Betrag mache ich hiermit geltend. Bitte überweisen Sie ihn bis zum ${dat(frist)}${von.iban ? ` auf das Konto ${String(von.iban).replace(/\s/g, '').replace(/.{4}(?=.)/g, '$& ')}` : ''}.`);
  absatz('Weitere Ansprüche behalte ich mir vor.'); absatz('Mit freundlichen Grüßen'); absatz(von.name); return P.bytes();
}
