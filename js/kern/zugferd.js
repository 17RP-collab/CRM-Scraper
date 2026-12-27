/* ZUGFeRD 2.3 / Factur-X 1.0, Profil EN 16931 (früher „Comfort“): die Rechnung als CII-Datei, die im PDF steckt.
 * Das Schema schreibt die Reihenfolge der Felder fest vor. Bitte nichts umstellen und nach Änderungen mit Mustang prüfen, siehe README. */
import * as B from './beleg.js';
import { zeitraum } from './erechnung.js';
import { mailOk } from './kontakt.js';
export const ZF_NAME = 'factur-x.xml', ZF_PROFIL = 'EN 16931';
/* Nur Zeichen, die in XML erlaubt sind, danach maskiert */
export const xmlText = (t, n = 1000) => [...String(t ?? '').replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').trim()].slice(0, n).join('').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const roh = (n, inhalt, attr = '') => (inhalt === '' || inhalt == null ? '' : `<${n}${attr}>${inhalt}</${n}>`), r = (n, ...k) => roh('ram:' + n, k.join('')), w = (n, v, max, attr) => roh('ram:' + n, xmlText(v, max), attr);
const z = (c) => (c / 100).toFixed(2), geld = (n, c) => `<ram:${n}>${z(c)}</ram:${n}>`, iso = (d) => /^\d{4}-\d\d-\d\d$/.test(d || ''), tag = (n, d, ns = 'udt') => (iso(d) ? r(n, `<${ns}:DateTimeString format="102">${d.replace(/-/g, '')}</${ns}:DateTimeString>`) : '');
/* Umsatzsteuer in der Sprache der Norm: Kennung, Grund und Code des Grundes */
export const NORM = { normal: { k: 'S' }, klein: { k: 'E', t: 'Kein Steuerausweis aufgrund der Anwendung der Kleinunternehmerregelung (§ 19 UStG)' }, rc: { k: 'AE', t: 'Steuerschuldnerschaft des Leistungsempfängers', c: 'VATEX-EU-AE' }, dritt: { k: 'O', t: 'Nicht steuerbare Leistung (§ 3a Abs. 2 UStG)', c: 'VATEX-EU-O' } };
export const norm = (b, satz) => { const s = B.steuerart(b); return s === 'normal' && !satz ? { k: 'Z' } : NORM[s]; };
/* 326 Abschlag, 384 Korrektur und Storno, sonst 380 */
export const artCode = (b) => (b.art === 'storno' || b.art === 'gutschrift' ? '384' : b.teil === 'abschlag' ? '326' : '380');
/* Summen in Cent, wie sie in beiden E-Rechnungen stehen */
export function betraege(b) { const G = B.steuern(b), netto = G.reduce((s, g) => s + g.netto, 0), steuer = G.reduce((s, g) => s + g.steuer, 0), vor = B.abzuege(b).reduce((s, x) => s + B.cent(x.brutto), 0); return { G, netto, steuer, brutto: netto + steuer, vor, zahl: netto + steuer - vor }; }
export const hinweise = (b) => [b.text, b.leistung && `Leistung: ${b.leistung}`, b.art === 'storno' && `Diese Rechnung storniert die Rechnung ${b.zuNr} vollständig.`, b.art === 'gutschrift' && `Diese Rechnungskorrektur ändert die Rechnung ${b.zuNr} vom ${B.dat(b.zuDatum)}.`, ...B.abzuege(b).map((x) => `Bereits bezahlt mit Rechnung ${x.nr} vom ${B.dat(x.datum)}: ${B.eur(x.brutto)}, darin Umsatzsteuer ${B.eur(x.steuer)}.`), B.STEUERTEXT[B.steuerart(b)], b.schluss].filter(Boolean).join('\n');
/* Skonto in der Schreibweise, die Programme lesen können. Der Zeilenumbruch am Ende gehört dazu. */
export const skontoText = (b) => { const s = B.skonto(b); return s ? `#SKONTO#TAGE=${s.t}#PROZENT=${s.p.toFixed(2)}#\n` : ''; };
/* Was fehlt, damit die Datei gültig ist */
export function zfFehlt(b) { const v = b.von, a = b.an, F = []; if (!v.name || !v.plz || !v.ort) F.push('deine Anschrift'); if (!v.steuernr && !v.ustid) F.push('deine Steuernummer oder USt-IdNr.'); if (!a.firma && !a.person) F.push('der Name des Kunden'); if (!iso(b.datum)) F.push('das Datum'); if (!b.pos.length || b.pos.some((p) => !String(p.t || '').trim())) F.push('eine Bezeichnung für jede Position'); if (B.steuerart(b) === 'rc' && (!v.ustid || !a.ustid)) F.push('beide USt-IdNrn.'); return F; }

const adresse = (a, land) => r('PostalTradeAddress', w('PostcodeCode', a.plz, 20), w('LineOne', a.str, 200), w('CityName', a.ort, 100), w('CountryID', land));
export function zugferd(b) {
  const v = b.von, a = b.an, st = B.steuerart(b), S = betraege(b), Z = zeitraum(b.leistung), iban = String(v.iban || '').replace(/\s/g, ''), sk = skontoText(b), minus = b.art === 'storno' || b.art === 'gutschrift', ohneId = st === 'dritt'; /* „nicht steuerbar“ verbietet USt-IdNrn. in der Datei */
  const steuer = (n, satz, summe) => { const c = norm(b, satz); return r(n, summe ? geld('CalculatedAmount', summe.steuer) : '', w('TypeCode', 'VAT'), summe ? w('ExemptionReason', c.t) : '', summe ? geld('BasisAmount', summe.netto) : '', w('CategoryCode', c.k), summe ? w('ExemptionReasonCode', c.c) : '', c.k === 'O' ? '' : w('RateApplicablePercent', satz.toFixed(2))); };
  /* Ein Nachlass hat einen Preis unter null. Die Norm erlaubt das nur bei der Menge. */
  const pos = b.pos.map((p, i) => { const pr = B.cent(p.e), n = +((+p.n || 0) * (pr < 0 ? -1 : 1)).toFixed(4); return r('IncludedSupplyChainTradeLineItem', r('AssociatedDocumentLineDocument', w('LineID', i + 1)), r('SpecifiedTradeProduct', w('Name', p.t, 200), w('Description', p.d, 1500)), r('SpecifiedLineTradeAgreement', r('NetPriceProductTradePrice', geld('ChargeAmount', Math.abs(pr)))), r('SpecifiedLineTradeDelivery', `<ram:BilledQuantity unitCode="${B.einheit(p)[3]}">${n}</ram:BilledQuantity>`), r('SpecifiedLineTradeSettlement', steuer('ApplicableTradeTax', B.satzVon(b, p)), r('SpecifiedTradeSettlementLineMonetarySummation', geld('LineTotalAmount', B.zeileCent(p))))); }).join('');
  const kontakt = (name, tel, mail) => r('DefinedTradeContact', w('PersonName', name, 100), tel && r('TelephoneUniversalCommunication', w('CompleteNumber', tel, 50)), mail && r('EmailURIUniversalCommunication', w('URIID', mail, 120))), post = (m) => (mailOk(m) ? r('URIUniversalCommunication', w('URIID', m, 120, ' schemeID="EM"')) : '');
  const kundeMail = b.xr && b.xr.mail, vonId = v.ustid && !ohneId;
  const verkaeufer = r('SellerTradeParty', vonId ? '' : w('ID', v.steuernr || v.ustid, 60), w('Name', v.name, 200), v.tel || v.mail ? kontakt(v.name, v.tel, mailOk(v.mail) ? v.mail : '') : '', adresse(v, 'DE'), post(v.mail), vonId ? r('SpecifiedTaxRegistration', w('ID', v.ustid, 20, ' schemeID="VA"')) : '', v.steuernr ? r('SpecifiedTaxRegistration', w('ID', v.steuernr, 30, ' schemeID="FC"')) : '');
  const kaeufer = r('BuyerTradeParty', w('Name', a.firma || a.person, 200), a.firma && a.person ? kontakt(a.person) : '', adresse(a, B.land(a)), post(kundeMail), a.ustid && !ohneId && B.ustidOk(a.ustid) ? r('SpecifiedTaxRegistration', w('ID', a.ustid, 20, ' schemeID="VA"')) : '');
  const bezug = [...(minus && b.zuNr ? [{ nr: b.zuNr, datum: b.zuDatum }] : []), ...B.abzuege(b)].map((x) => r('InvoiceReferencedDocument', w('IssuerAssignedID', x.nr, 60), tag('FormattedIssueDateTime', x.datum, 'qdt'))).join('');
  const bed = r('SpecifiedTradePaymentTerms', sk ? `<ram:Description>${xmlText(sk)}\n</ram:Description>` : '', minus ? '' : tag('DueDateDateTime', b.bis));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:qdt="urn:un:unece:uncefact:data:standard:QualifiedDataType:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">${[
    roh('rsm:ExchangedDocumentContext', r('GuidelineSpecifiedDocumentContextParameter', w('ID', 'urn:cen.eu:en16931:2017'))),
    roh('rsm:ExchangedDocument', w('ID', b.nr, 60) + w('TypeCode', artCode(b)) + tag('IssueDateTime', b.datum) + r('IncludedNote', w('Content', hinweise(b), 4000))),
    roh('rsm:SupplyChainTradeTransaction', pos
      + r('ApplicableHeaderTradeAgreement', w('BuyerReference', b.ref || (b.xr && b.xr.ref), 100), verkaeufer, kaeufer)
      + (Z ? r('ApplicableHeaderTradeDelivery', r('ActualDeliverySupplyChainEvent', tag('OccurrenceDateTime', Z[1]))) : '<ram:ApplicableHeaderTradeDelivery/>')
      + r('ApplicableHeaderTradeSettlement', w('PaymentReference', b.nr, 60), w('InvoiceCurrencyCode', 'EUR'),
        iban ? r('SpecifiedTradeSettlementPaymentMeans', w('TypeCode', '58'), r('PayeePartyCreditorFinancialAccount', w('IBANID', iban), w('AccountName', v.name, 70))) : r('SpecifiedTradeSettlementPaymentMeans', w('TypeCode', '1')),
        S.G.map((g) => steuer('ApplicableTradeTax', g.satz, g)).join(''), Z ? r('BillingSpecifiedPeriod', tag('StartDateTime', Z[0]), tag('EndDateTime', Z[1])) : '', bed,
        r('SpecifiedTradeSettlementHeaderMonetarySummation', geld('LineTotalAmount', S.netto), geld('TaxBasisTotalAmount', S.netto), `<ram:TaxTotalAmount currencyID="EUR">${z(S.steuer)}</ram:TaxTotalAmount>`, geld('GrandTotalAmount', S.brutto), S.vor ? geld('TotalPrepaidAmount', S.vor) : '', geld('DuePayableAmount', S.zahl)), bezug)),
  ].join('')}</rsm:CrossIndustryInvoice>\n`;
}
