/* E-Rechnung als XRechnung 3.0 (EN 16931) in der Schreibweise UBL 2.1. Geprüft mit den amtlichen Regeln der KoSIT, siehe README. */
import { summe } from './beleg.js';
import { mailOk } from './kontakt.js';

/* Nur Zeichen, die in XML erlaubt sind, danach maskiert */
const x = (t, n = 1000) => String(t ?? '').replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').trim().slice(0, n).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const e = (name, inhalt, attr = '') => (inhalt === '' || inhalt == null ? '' : `<${name}${attr}>${inhalt}</${name}>`), b = (t, v, n) => e('cbc:' + t, x(v, n)), g = (t, ...k) => e('cac:' + t, k.join(''));
const cent = (n) => Math.round((+n || 0) * 100), z = (c) => (c / 100).toFixed(2), geld = (t, c) => `<cbc:${t} currencyID="EUR">${z(c)}</cbc:${t}>`, iso = (d) => (/^\d{4}-\d\d-\d\d$/.test(d || '') ? d : '');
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
  if ((!a.firma && !a.person) || !a.ort || !a.str) F.push('die Anschrift des Kunden'); if (!/^\d{5}$/.test(String(a.plz || '').trim())) F.push('eine deutsche Postleitzahl beim Kunden'); if (!iso(r.datum)) F.push('das Datum'); return F;
}
const adresse = (a) => g('PostalAddress', b('StreetName', a.str), b('CityName', a.ort), b('PostalZone', a.plz), g('Country', b('IdentificationCode', 'DE')));
export function xrechnung(r, xr) {
  const v = r.von, a = r.an, S = summe(r), netto = cent(S.netto), steuer = cent(S.steuer), brutto = cent(S.brutto), storno = r.art === 'storno', satz = r.klein ? 0 : +r.satz || 0, iban = String(v.iban || '').replace(/\s/g, ''), Z = zeitraum(r.leistung);
  const art = (name) => g(name, b('ID', r.klein ? 'E' : 'S'), b('Percent', String(satz)), name === 'TaxCategory' && r.klein ? b('TaxExemptionReason', 'Kein Steuerausweis aufgrund der Anwendung der Kleinunternehmerregelung (§ 19 UStG)') : '', g('TaxScheme', b('ID', 'VAT')));
  const text = [r.text, r.leistung && `Leistung: ${r.leistung}`, storno && `Diese Rechnung storniert die Rechnung ${r.zuNr} vollständig.`, r.klein && 'Kein Steuerausweis aufgrund der Anwendung der Kleinunternehmerregelung (§ 19 UStG).', r.schluss].filter(Boolean).join('\n');
  /* Ein Nachlass hat einen Preis unter null. Die Norm erlaubt das nur bei der Menge. */
  const pos = r.pos.map((p, i) => { const pr = cent(p.e), n = (+p.n || 0) * (pr < 0 ? -1 : 1); return g('InvoiceLine', b('ID', String(i + 1)), `<cbc:InvoicedQuantity unitCode="C62">${+n.toFixed(4)}</cbc:InvoicedQuantity>`, geld('LineExtensionAmount', Math.round((+p.n || 0) * pr)), g('Item', b('Description', p.d, 1500), b('Name', p.t, 200), art('ClassifiedTaxCategory')), g('Price', geld('PriceAmount', Math.abs(pr)))); }).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">${[
    b('CustomizationID', 'urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0'), b('ProfileID', 'urn:fdc:peppol.eu:2017:poacc:billing:01:1.0'), b('ID', r.nr), b('IssueDate', r.datum), b('DueDate', storno ? '' : iso(r.bis)), b('InvoiceTypeCode', storno ? '384' : '380'), b('Note', text, 4000), b('DocumentCurrencyCode', 'EUR'), b('BuyerReference', xr.ref || r.nr, 100),
    Z ? g('InvoicePeriod', b('StartDate', Z[0]), b('EndDate', Z[1])) : '', storno ? g('BillingReference', g('InvoiceDocumentReference', b('ID', r.zuNr), b('IssueDate', iso(r.zuDatum)))) : '',
    g('AccountingSupplierParty', g('Party', e('cbc:EndpointID', x(xr.vonMail), ' schemeID="EM"'), v.ustid ? '' : g('PartyIdentification', b('ID', v.steuernr)), adresse(v), v.ustid ? g('PartyTaxScheme', b('CompanyID', v.ustid), g('TaxScheme', b('ID', 'VAT'))) : '', v.steuernr ? g('PartyTaxScheme', b('CompanyID', v.steuernr), g('TaxScheme', b('ID', 'FC'))) : '', g('PartyLegalEntity', b('RegistrationName', v.name)), g('Contact', b('Name', v.name), b('Telephone', xr.vonTel), b('ElectronicMail', xr.vonMail)))),
    g('AccountingCustomerParty', g('Party', e('cbc:EndpointID', x(xr.mail), ' schemeID="EM"'), adresse(a), g('PartyLegalEntity', b('RegistrationName', a.firma || a.person)), a.firma && a.person ? g('Contact', b('Name', a.person)) : '')),
    iban ? g('PaymentMeans', b('PaymentMeansCode', '58'), b('PaymentID', r.nr), g('PayeeFinancialAccount', b('ID', iban), b('Name', v.name))) : g('PaymentMeans', b('PaymentMeansCode', '1')),
    g('TaxTotal', geld('TaxAmount', steuer), g('TaxSubtotal', geld('TaxableAmount', netto), geld('TaxAmount', steuer), art('TaxCategory'))),
    g('LegalMonetaryTotal', geld('LineExtensionAmount', netto), geld('TaxExclusiveAmount', netto), geld('TaxInclusiveAmount', brutto), geld('PayableAmount', brutto)), pos].join('')}</Invoice>\n`;
}
export const xmlName = (r) => `XRechnung-${r.nr}.xml`.replace(/[^\w.-]+/g, '-');
