/* E-Rechnung als XRechnung 3.0 (EN 16931) in der Schreibweise UBL 2.1. Geprüft mit den amtlichen Regeln der KoSIT, siehe README. */
import * as B from './beleg.js';
import { norm, artCode, betraege, hinweise, skontoText } from './zugferd.js';
import { mailOk } from './kontakt.js';

/* Nur Zeichen, die in XML erlaubt sind, danach maskiert */
const x = (t, n = 1000) => String(t ?? '').replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').trim().slice(0, n).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const e = (name, inhalt, attr = '') => (inhalt === '' || inhalt == null ? '' : `<${name}${attr}>${inhalt}</${name}>`), b = (t, v, n) => e('cbc:' + t, x(v, n)), g = (t, ...k) => e('cac:' + t, k.join(''));
const z = (c) => (c / 100).toFixed(2), geld = (t, c) => `<cbc:${t} currencyID="EUR">${z(c)}</cbc:${t}>`, iso = (d) => (/^\d{4}-\d\d-\d\d$/.test(d || '') ? d : '');
const MON = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
/* „Dezember 2026“, „12.12.2026“ oder „1.12.2026 bis 15.12.2026“ als Zeitraum. Alles andere steht nur im Text. */
export function zeitraum(t) {
  const s = String(t || '').trim().toLowerCase(), D = [...s.matchAll(/(\d{1,2})\.(\d{1,2})\.(\d{4})/g)].map((m) => { const d = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`, q = new Date(d + 'T12:00:00Z'); return !isNaN(q) && q.toISOString().slice(0, 10) === d ? d : ''; });
  if (D.length === 1 && D[0]) return [D[0], D[0]]; if (D.length === 2 && D[0] && D[1] && D[0] <= D[1]) return D;
  const m = /^([a-zä]+)\s+(\d{4})$/.exec(s), i = m ? MON.indexOf(m[1]) : -1; if (i < 0) return null; const mm = String(i + 1).padStart(2, '0'); return [`${m[2]}-${mm}-01`, `${m[2]}-${mm}-${String(new Date(Date.UTC(+m[2], i + 1, 0)).getUTCDate()).padStart(2, '0')}`];
}
/* xr = { mail: Adresse des Kunden, ref: Leitweg-ID oder Bestellnummer, vonMail, vonTel } */
export function xrFehlt(r, xr) {
  const v = r.von, a = r.an, F = []; if (!v.name || !v.str || !v.plz || !v.ort) F.push('deine Anschrift'); if (!v.steuernr && !v.ustid) F.push('deine Steuernummer oder USt-IdNr.');
  if (!mailOk(xr.vonMail)) F.push('deine E-Mail-Adresse'); if (String(xr.vonTel || '').replace(/\D/g, '').length < 3) F.push('deine Telefonnummer'); if (!mailOk(xr.mail)) F.push('die E-Mail-Adresse des Kunden');
  if ((!a.firma && !a.person) || !a.ort || !a.str) F.push('die Anschrift des Kunden'); if (!/^\d{5}$/.test(String(a.plz || '').trim())) F.push('eine deutsche Postleitzahl beim Kunden'); if (B.land(a) !== 'DE') F.push('eine Anschrift in Deutschland'); if (!iso(r.datum)) F.push('das Datum'); return F;
}
const adresse = (a) => g('PostalAddress', b('StreetName', a.str), b('CityName', a.ort), b('PostalZone', a.plz), g('Country', b('IdentificationCode', 'DE')));
export function xrechnung(r, xr) {
  const v = r.von, a = r.an, S = betraege(r), minus = r.art === 'storno' || r.art === 'gutschrift', iban = String(v.iban || '').replace(/\s/g, ''), Z = zeitraum(r.leistung), sk = skontoText(r);
  const art = (name, satz) => { const c = norm(r, satz), voll = name === 'TaxCategory'; return g(name, b('ID', c.k), b('Percent', String(satz)), voll ? b('TaxExemptionReasonCode', c.c) + b('TaxExemptionReason', c.t) : '', g('TaxScheme', b('ID', 'VAT'))); };
  const bezug = (x) => g('BillingReference', g('InvoiceDocumentReference', b('ID', x.nr), b('IssueDate', iso(x.datum))));
  /* Ein Nachlass hat einen Preis unter null. Die Norm erlaubt das nur bei der Menge. */
  const pos = r.pos.map((p, i) => { const pr = B.cent(p.e), n = (+p.n || 0) * (pr < 0 ? -1 : 1); return g('InvoiceLine', b('ID', String(i + 1)), `<cbc:InvoicedQuantity unitCode="${B.einheit(p)[3]}">${+n.toFixed(4)}</cbc:InvoicedQuantity>`, geld('LineExtensionAmount', B.zeileCent(p)), g('Item', b('Description', p.d, 1500), b('Name', p.t, 200), art('ClassifiedTaxCategory', B.satzVon(r, p))), g('Price', geld('PriceAmount', Math.abs(pr)))); }).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">${[
    b('CustomizationID', 'urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0'), b('ProfileID', 'urn:fdc:peppol.eu:2017:poacc:billing:01:1.0'), b('ID', r.nr), b('IssueDate', r.datum), b('DueDate', minus ? '' : iso(r.bis)), b('InvoiceTypeCode', artCode(r)), b('Note', hinweise(r), 4000), b('DocumentCurrencyCode', 'EUR'), b('BuyerReference', xr.ref || r.ref || r.nr, 100),
    Z ? g('InvoicePeriod', b('StartDate', Z[0]), b('EndDate', Z[1])) : '', minus ? bezug({ nr: r.zuNr, datum: r.zuDatum }) : '', B.abzuege(r).map(bezug).join(''),
    g('AccountingSupplierParty', g('Party', e('cbc:EndpointID', x(xr.vonMail), ' schemeID="EM"'), v.ustid ? '' : g('PartyIdentification', b('ID', v.steuernr)), adresse(v), v.ustid ? g('PartyTaxScheme', b('CompanyID', v.ustid), g('TaxScheme', b('ID', 'VAT'))) : '', v.steuernr ? g('PartyTaxScheme', b('CompanyID', v.steuernr), g('TaxScheme', b('ID', 'FC'))) : '', g('PartyLegalEntity', b('RegistrationName', v.name)), g('Contact', b('Name', v.name), b('Telephone', xr.vonTel), b('ElectronicMail', xr.vonMail)))),
    g('AccountingCustomerParty', g('Party', e('cbc:EndpointID', x(xr.mail), ' schemeID="EM"'), adresse(a), B.ustidOk(a.ustid) ? g('PartyTaxScheme', b('CompanyID', a.ustid), g('TaxScheme', b('ID', 'VAT'))) : '', g('PartyLegalEntity', b('RegistrationName', a.firma || a.person)), a.firma && a.person ? g('Contact', b('Name', a.person)) : '')),
    iban ? g('PaymentMeans', b('PaymentMeansCode', '58'), b('PaymentID', r.nr), g('PayeeFinancialAccount', b('ID', iban), b('Name', v.name))) : g('PaymentMeans', b('PaymentMeansCode', '1')), sk ? `<cac:PaymentTerms><cbc:Note>${x(sk)}\n</cbc:Note></cac:PaymentTerms>` : '',
    g('TaxTotal', geld('TaxAmount', S.steuer), S.G.map((t) => g('TaxSubtotal', geld('TaxableAmount', t.netto), geld('TaxAmount', t.steuer), art('TaxCategory', t.satz))).join('')),
    g('LegalMonetaryTotal', geld('LineExtensionAmount', S.netto), geld('TaxExclusiveAmount', S.netto), geld('TaxInclusiveAmount', S.brutto), S.vor ? geld('PrepaidAmount', S.vor) : '', geld('PayableAmount', S.zahl)), pos].join('')}</Invoice>\n`;
}
export const xmlName = (r) => `XRechnung-${r.nr}.xml`.replace(/[^\w.-]+/g, '-');
