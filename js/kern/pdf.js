/* Kleiner PDF-Schreiber: A4, Helvetica, Linien und Flächen. Ohne fremde Bibliothek, läuft auch ohne Netz. */
/* Zeichenbreiten der Standardschrift, Zeichen 32 bis 255 (WinAnsi) */
const BN = '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584 350 556 350 222 556 333 1000 556 556 333 1000 667 333 1000 350 611 350 350 222 222 333 333 350 556 1000 333 1000 500 333 944 350 500 667 278 333 556 556 556 556 260 556 333 737 370 556 584 333 737 333 400 584 333 333 333 556 537 278 333 333 365 556 834 834 834 611 667 667 667 667 667 667 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 500 556 556 556 556 278 278 278 278 556 556 556 556 556 556 556 584 611 556 556 556 556 500 556 500'.split(' ').map(Number);
const BF = '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584 350 556 350 278 556 500 1000 556 556 333 1000 667 333 1000 350 611 350 350 278 278 500 500 350 556 1000 333 1000 556 333 944 350 500 667 278 333 556 556 556 556 280 556 333 737 370 556 584 333 737 333 400 584 333 333 333 611 556 278 333 333 365 556 834 834 834 611 722 722 722 722 722 722 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 556 556 556 556 556 278 278 278 278 611 611 611 611 611 611 611 584 611 611 611 611 611 556 611 556'.split(' ').map(Number);
const EXTRA = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
/* Text in ein Byte je Zeichen. Was die Schrift nicht kennt, verliert erst seinen Akzent und wird sonst zum Fragezeichen. */
export function winAnsi(t) {
  let r = ''; const eins = (c) => { const n = c.codePointAt(0); if ((n >= 32 && n < 127) || (n >= 160 && n < 256)) return c; const i = n > 0x2000 || (n > 0x130 && n < 0x300) ? EXTRA.indexOf(c) : -1; return i >= 0 ? String.fromCharCode(128 + i) : ''; };
  for (const c of String(t ?? '').normalize('NFC').replace(/[\t\u00a0\u2007\u2009\u202f]/g, ' ').replace(/[\u2010\u2011\u2212]/g, '-').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\ufeff]/g, '')) r += eins(c) || [...({ ł: 'l', Ł: 'L', đ: 'd', Đ: 'D', ı: 'i' }[c] || c.normalize('NFD'))].map(eins).join('') || '?'; return r;
}
export const breite = (t, g, fett) => { let n = 0; for (const c of winAnsi(t)) n += (fett ? BF : BN)[c.charCodeAt(0) - 32] || 0; return (n * g) / 1000; };
/* Umbruch an Leerzeichen, zu lange Wörter werden geteilt */
export function umbruch(t, max, g, fett) {
  const Z = []; for (const abs of String(t ?? '').split(/\r?\n/)) { let z = ''; for (let w of abs.split(/ +/)) { while (breite(w, g, fett) > max) { let i = 1; while (i < w.length && breite(w.slice(0, i + 1), g, fett) <= max) i++; if (z) { Z.push(z); z = ''; } Z.push(w.slice(0, i)); w = w.slice(i); } const n = z ? `${z} ${w}` : w; if (breite(n, g, fett) > max) { Z.push(z); z = w; } else z = n; } Z.push(z); } return Z;
}
const z2 = (n) => String(Math.round(n * 100) / 100), farbe = (f) => f.map((x) => z2(x)).join(' '), rein = (t) => winAnsi(t).replace(/[\\()]/g, '\\$&');
/* y zählt von oben, Maße in Punkt. A4 ist 595 x 842. */
export class Pdf {
  constructor(titel = '') { this.titel = titel; this.S = []; this.seite(); }
  seite() { this.o = []; this.S.push(this.o); }
  text(x, y, t, { g = 10, fett = false, f = [0.1, 0.13, 0.12], rechts = false } = {}) { const X = rechts ? x - breite(t, g, fett) : x; this.o.push(`BT /${fett ? 'F2' : 'F1'} ${z2(g)} Tf ${farbe(f)} rg ${z2(X)} ${z2(842 - y)} Td (${rein(t)}) Tj ET`); }
  linie(x, y, x2, f = [0.8, 0.83, 0.82], d = 0.6) { this.o.push(`${farbe(f)} RG ${z2(d)} w ${z2(x)} ${z2(842 - y)} m ${z2(x2)} ${z2(842 - y)} l S`); }
  flaeche(x, y, b, h, f) { this.o.push(`${farbe(f)} rg ${z2(x)} ${z2(842 - y - h)} ${z2(b)} ${z2(h)} re f`); }
  /* Seitenzahlen und Fußzeile erst am Schluss, dann steht die Zahl der Seiten fest */
  bytes() {
    const n = this.S.length, O = [], font = (b) => `<< /Type /Font /Subtype /Type1 /BaseFont /${b} /Encoding /WinAnsiEncoding >>`;
    O.push('<< /Type /Catalog /Pages 2 0 R /Lang (de-DE) /ViewerPreferences << /DisplayDocTitle true >> >>', `<< /Type /Pages /Kids [${this.S.map((_, i) => `${6 + i * 2} 0 R`).join(' ')}] /Count ${n} >>`, font('Helvetica'), font('Helvetica-Bold'), `<< /Title (${rein(this.titel)}) >>`);
    for (let i = 0; i < n; i++) { const c = this.S[i].join('\n'); O.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${7 + i * 2} 0 R >>`, `<< /Length ${c.length} >>\nstream\n${c}\nendstream`); }
    let t = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n'; const P = O.map((x, i) => { const p = t.length; t += `${i + 1} 0 obj\n${x}\nendobj\n`; return p; }), a = t.length;
    t += `xref\n0 ${O.length + 1}\n0000000000 65535 f \n${P.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${O.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${a}\n%%EOF\n`; return Uint8Array.from(t, (c) => c.charCodeAt(0));
  }
}
