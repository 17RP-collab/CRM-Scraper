/* Kleiner PDF-Schreiber: A4, Linien, Flächen und Text. Ohne fremde Bibliothek, läuft auch ohne Netz.
 * Jede Datei ist PDF/A-3b: Schriften und Farbprofil sind eingebettet, dazu passende Metadaten. Auf Wunsch hängt eine XML-Rechnung daran (ZUGFeRD). Nach Änderungen mit Mustang prüfen, siehe README. */
import { NORMAL, FETT, FARBEN } from './schrift.js';
const EXTRA = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
/* Text in ein Byte je Zeichen. Was die Schrift nicht kennt, verliert erst seinen Akzent und wird sonst zum Fragezeichen. */
export function winAnsi(t) {
  let r = ''; const eins = (c) => { const n = c.codePointAt(0); if ((n >= 32 && n < 127) || (n >= 160 && n < 256)) return c; const i = n > 0x2000 || (n > 0x130 && n < 0x300) ? EXTRA.indexOf(c) : -1; return i >= 0 ? String.fromCharCode(128 + i) : ''; };
  for (const c of String(t ?? '').normalize('NFC').replace(/[\t\u00a0\u2007\u2009\u202f]/g, ' ').replace(/[\u2010\u2011\u2212]/g, '-').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\ufeff]/g, '')) r += eins(c) || [...({ ł: 'l', Ł: 'L', đ: 'd', Đ: 'D', ı: 'i' }[c] || c.normalize('NFD'))].map(eins).join('') || '?'; return r;
}
export const breite = (t, g, fett) => { let n = 0; for (const c of winAnsi(t)) n += (fett ? FETT : NORMAL).w[c.charCodeAt(0) - 32] || 0; return (n * g) / 1000; };
/* Umbruch an Leerzeichen, zu lange Wörter werden geteilt */
export function umbruch(t, max, g, fett) {
  const Z = []; for (const abs of String(t ?? '').split(/\r?\n/)) { let z = ''; for (let w of abs.split(/ +/)) { while (breite(w, g, fett) > max) { let i = 1; while (i < w.length && breite(w.slice(0, i + 1), g, fett) <= max) i++; if (z) { Z.push(z); z = ''; } Z.push(w.slice(0, i)); w = w.slice(i); } const n = z ? `${z} ${w}` : w; if (breite(n, g, fett) > max) { Z.push(z); z = w; } else z = n; } Z.push(z); } return Z;
}
const z2 = (n) => String(Math.round(n * 100) / 100), farbe = (f) => f.map((x) => z2(x)).join(' '), rein = (t) => winAnsi(t).replace(/[\\()]/g, '\\$&');
/* Bytes und Zeichen: innen ist jedes Zeichen genau ein Byte */
const ausB64 = (t) => atob(t), alsBytes = (t) => { const u = new TextEncoder().encode(t); let r = ''; for (let i = 0; i < u.length; i += 8192) r += String.fromCharCode(...u.subarray(i, i + 8192)); return r; };
const xml = (t) => String(t ?? '').replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/* Freier Text in den Eigenschaften der Datei: UTF-16, damit jeder Buchstabe stimmt */
const hex16 = (t) => { let r = 'FEFF'; for (let i = 0; i < t.length; i++) r += t.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase(); return `<${r}>`; };
const strom = (kopf, d) => `<< ${kopf} /Length ${d.length} >>\nstream\n${d}\nendstream`;
/* Kennung aus dem Inhalt: dieselbe Rechnung ergibt immer dieselbe Datei */
const kennung = (t) => { const H = [0x811c9dc5, 0x1000193, 0x9e3779b9, 0x85ebca6b]; for (let i = 0; i < t.length; i++) { const k = i & 3; H[k] = Math.imul(H[k] ^ t.charCodeAt(i), 0x01000193) >>> 0; } return H.map((x) => x.toString(16).padStart(8, '0')).join('').toUpperCase(); };
const PROG = 'CRM Scraper';
/* Beschreibung nach XMP. Der Teil „fx“ kennzeichnet ZUGFeRD und muss selbst erklärt werden, sonst ist die Datei kein PDF/A. */
function xmp(titel, iso, fx) {
  const feld = (n, t) => `<rdf:li rdf:parseType="Resource"><pdfaProperty:name>${n}</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>${t}</pdfaProperty:description></rdf:li>`;
  return `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>\n<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><pdfaid:part>3</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description>
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xml(titel)}</rdf:li></rdf:Alt></dc:title></rdf:Description>
<rdf:Description rdf:about="" xmlns:pdf="http://ns.adobe.com/pdf/1.3/" xmlns:xmp="http://ns.adobe.com/xap/1.0/"><pdf:Producer>${PROG}</pdf:Producer><xmp:CreateDate>${iso}</xmp:CreateDate><xmp:ModifyDate>${iso}</xmp:ModifyDate></rdf:Description>
${fx ? `<rdf:Description rdf:about="" xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#"><pdfaExtension:schemas><rdf:Bag><rdf:li rdf:parseType="Resource"><pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema><pdfaSchema:namespaceURI>urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#</pdfaSchema:namespaceURI><pdfaSchema:prefix>fx</pdfaSchema:prefix><pdfaSchema:property><rdf:Seq>${feld('DocumentFileName', 'name of the embedded XML invoice file')}${feld('DocumentType', 'INVOICE')}${feld('Version', 'The actual version of the Factur-X XML schema')}${feld('ConformanceLevel', 'The conformance level of the embedded Factur-X data')}</rdf:Seq></pdfaSchema:property></rdf:li></rdf:Bag></pdfaExtension:schemas></rdf:Description>
<rdf:Description rdf:about="" xmlns:fx="urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#"><fx:DocumentType>INVOICE</fx:DocumentType><fx:DocumentFileName>${xml(fx.name)}</fx:DocumentFileName><fx:Version>1.0</fx:Version><fx:ConformanceLevel>${xml(fx.profil)}</fx:ConformanceLevel></rdf:Description>\n` : ''}</rdf:RDF></x:xmpmeta>\n${`${' '.repeat(99)}\n`.repeat(20)}<?xpacket end="w"?>`;
}
/* y zählt von oben, Maße in Punkt. A4 ist 595 x 842. */
export class Pdf {
  /* zeit: Zeitpunkt des Belegs. xml: { name, text, profil } wird als Rechnungsdatei eingebettet */
  constructor(titel = '', { zeit = Date.now(), xml: x = null } = {}) { this.titel = titel; this.zeit = Number.isFinite(+zeit) ? +zeit : 0; this.xml = x; this.S = []; this.seite(); }
  seite() { this.o = []; this.S.push(this.o); }
  text(x, y, t, { g = 10, fett = false, f = [0.1, 0.13, 0.12], rechts = false } = {}) { const X = rechts ? x - breite(t, g, fett) : x; this.o.push(`BT /${fett ? 'F2' : 'F1'} ${z2(g)} Tf ${farbe(f)} rg ${z2(X)} ${z2(842 - y)} Td (${rein(t)}) Tj ET`); }
  linie(x, y, x2, f = [0.8, 0.83, 0.82], d = 0.6) { this.o.push(`${farbe(f)} RG ${z2(d)} w ${z2(x)} ${z2(842 - y)} m ${z2(x2)} ${z2(842 - y)} l S`); }
  flaeche(x, y, b, h, f) { this.o.push(`${farbe(f)} rg ${z2(x)} ${z2(842 - y - h)} ${z2(b)} ${z2(h)} re f`); }
  /* QR-Code als ein einziger Pfad, Q: Zeilen aus Wahr und Falsch */
  qr(x, y, seite, Q) { const m = seite / Q.length, z = (n) => String(Math.round(n * 1000) / 1000), R = []; Q.forEach((r, i) => { for (let a = 0; a < r.length; a++) if (r[a]) { let e = a; while (r[e + 1]) e++; R.push(`${z(x + a * m)} ${z(842 - y - (i + 1) * m)} ${z((e - a + 1) * m)} ${z(m)} re`); a = e; } }); this.o.push(`0 0 0 rg ${R.join('\n')} f`); }
  /* Seitenzahlen und Fußzeile erst am Schluss, dann steht die Zahl der Seiten fest */
  bytes() {
    const n = this.S.length, O = [], X = this.xml, d = new Date(this.zeit), iso = `${d.toISOString().slice(0, 19)}Z`, pd = `(D:${iso.replace(/\D/g, '')}Z)`, neu = (t) => O.push(t), titel = String(this.titel);
    const font = (s, nr) => `<< /Type /Font /Subtype /TrueType /BaseFont /${s.name} /Encoding /WinAnsiEncoding /FirstChar 32 /LastChar 255 /Widths [${s.w.join(' ')}] /FontDescriptor ${nr} 0 R >>`, art = (s, nr) => `<< /Type /FontDescriptor /FontName /${s.name} /Flags 32 /FontBBox [${s.box.join(' ')}] /ItalicAngle 0 /Ascent ${s.auf} /Descent ${s.ab} /CapHeight ${s.gross} /StemV ${s === FETT ? 140 : 80} /FontFile2 ${nr} 0 R >>`, datei = (s) => { const u = ausB64(s.daten); return strom(`/Length1 ${u.length}`, u); };
    const S0 = X ? 14 : 12; /* erste Seite */
    neu(`<< /Type /Catalog /Pages 2 0 R /Lang (de-DE) /Metadata 10 0 R /OutputIntents [<< /Type /OutputIntent /S /GTS_PDFA1 /OutputConditionIdentifier (sRGB) /Info (sRGB) /DestOutputProfile 11 0 R >>]${X ? ` /AF [12 0 R] /Names << /EmbeddedFiles << /Names [(${rein(X.name)}) 12 0 R] >> >> /PageMode /UseAttachments` : ''} /ViewerPreferences << /DisplayDocTitle true >> >>`);
    neu(`<< /Type /Pages /Kids [${this.S.map((_, i) => `${S0 + i * 2} 0 R`).join(' ')}] /Count ${n} >>`); neu(font(NORMAL, 6)); neu(font(FETT, 7)); neu(`<< /Title ${hex16(titel)} /Producer (${PROG}) /CreationDate ${pd} /ModDate ${pd} >>`);
    neu(art(NORMAL, 8)); neu(art(FETT, 9)); neu(datei(NORMAL)); neu(datei(FETT)); neu(strom('/Type /Metadata /Subtype /XML', alsBytes(xmp(titel, iso, X)))); neu(strom('/N 3', ausB64(FARBEN)));
    if (X) { const t = alsBytes(X.text); neu(`<< /Type /Filespec /F (${rein(X.name)}) /UF (${rein(X.name)}) /Desc (Rechnungsdaten im Format ZUGFeRD) /AFRelationship /Alternative /EF << /F 13 0 R /UF 13 0 R >> >>`); neu(strom(`/Type /EmbeddedFile /Subtype /text#2Fxml /Params << /ModDate ${pd} /Size ${t.length} >>`, t)); }
    for (let i = 0; i < n; i++) { neu(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${S0 + 1 + i * 2} 0 R >>`); neu(strom('', this.S[i].join('\n'))); }
    let t = '%PDF-1.7\n%\u00e2\u00e3\u00cf\u00d3\n'; const P = O.map((x, i) => { const p = t.length; t += `${i + 1} 0 obj\n${x}\nendobj\n`; return p; }), a = t.length, id = kennung(t);
    t += `xref\n0 ${O.length + 1}\n0000000000 65535 f \n${P.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${O.length + 1} /Root 1 0 R /Info 5 0 R /ID [<${id}> <${id}>] >>\nstartxref\n${a}\n%%EOF\n`; return Uint8Array.from(t, (c) => c.charCodeAt(0));
  }
}
