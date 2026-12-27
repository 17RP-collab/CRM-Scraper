/* Übergabe an das Steuerbüro: Rechnungen und Zahlungen eines Zeitraums als Tabelle */
import * as B from './beleg.js';
export const KOPF_RE = ['Nummer', 'Art', 'Datum', 'Leistung', 'Kunde', 'Land', 'USt-IdNr. Kunde', 'Netto 19 %', 'USt 19 %', 'Netto 7 %', 'USt 7 %', 'Netto ohne USt', 'Grund ohne USt', 'Netto gesamt', 'USt gesamt', 'Brutto', 'Schon mit Abschlag bezahlt', 'Zahlbar', 'Stand', 'Bezahlt am', 'Gezahlt', 'Bezug auf'];
export const KOPF_ZA = ['Zahltag', 'Rechnung', 'Kunde', 'Betrag', 'Darin USt', 'Darin netto'];
const kunde = (b) => b.an.firma || b.an.person || '', im = (t, von, bis) => t >= von && t <= bis, STAND = { entwurf: 'Entwurf', offen: 'offen', teil: 'teilweise bezahlt', versendet: 'offen', spaet: 'überfällig', bezahlt: 'bezahlt', storniert: 'storniert', storno: 'Storno', gutschrift: 'Korrektur' };
export const belegeIm = (S, von, bis) => B.liste(S).filter((b) => B.gueltig(b) && !B.entwurf(b) && b.art !== 'angebot' && im(b.datum, von, bis)).sort((a, b) => String(a.nr).localeCompare(String(b.nr)));
export function zeilen(L, heute) {
  return L.map((b) => { const G = B.steuern(b), g = (s) => G.find((x) => x.satz === s && B.steuerart(b) === 'normal'), T = B.summe(b), ohne = B.steuerart(b) === 'normal' ? G.filter((x) => ![19, 7].includes(x.satz)).reduce((s, x) => s + x.netto, 0) / 100 : T.netto, c = (x) => (x ? x / 100 : ''), Z = B.zahlungen(b);
    return [b.nr, B.titel(b), B.dat(b.datum), b.leistung || '', kunde(b), B.land(b.an), b.an.ustid || '', c((g(19) || {}).netto), c((g(19) || {}).steuer), c((g(7) || {}).netto), c((g(7) || {}).steuer), ohne || '', ({ klein: '§ 19 UStG', rc: 'Reverse Charge', dritt: 'nicht steuerbar' })[B.steuerart(b)] || '', T.netto, T.steuer, T.brutto, B.abzuege(b).reduce((s, x) => s + B.cent(x.brutto), 0) / 100 || '', B.zahlbar(b), STAND[B.lage(b, heute)] || '', b.stand === 'bezahlt' ? B.dat(b.bezahlt || (Z.at(-1) || {}).am) : '', Z.length ? B.bezahltBisher(b) : b.stand === 'bezahlt' ? B.zahlbar(b) : '', b.zuNr || B.abzuege(b).map((x) => x.nr).join(', ')]; });
}
/* Einnahmen nach Zahltag, für alle, die nach vereinnahmten Entgelten abrechnen */
export function zahlZeilen(S, von, bis) {
  const R = []; for (const b of B.liste(S)) { if (!B.gueltig(b) || b.art !== 'rechnung' || B.entwurf(b)) continue; const T = B.summe(b), z = B.zahlbar(b), eigen = B.nettoEigen(b), Z = B.zahlungen(b).length ? B.zahlungen(b) : b.stand === 'bezahlt' ? [{ am: b.bezahlt || b.datum, b: z }] : []; for (const x of Z) if (im(x.am, von, bis)) { const n = T.brutto && z ? B.rund((B.cent(x.b) * eigen) / z) / 100 : x.b; R.push([x.am, b.nr, kunde(b), x.b, (B.cent(x.b) - B.cent(n)) / 100, n]); } }
  return R.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1])).map(([t, ...r]) => [B.dat(t), ...r]);
}
