/* Mail im Internet-Format für den Versand über Gmail. Kopfzeilen werden immer verschlüsselt geschrieben, damit niemand über Betreff oder Adresse eigene Kopfzeilen einschleust. */
const bytes = (s) => new TextEncoder().encode(s), b64 = (u) => { let r = ''; for (let i = 0; i < u.length; i += 8190) r += btoa(String.fromCharCode(...u.subarray(i, i + 8190))); return r; };
export const adresseOk = (s) => /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z0-9-]{2,}$/i.test(s) && s.length < 255;
/* Kopfzeile in Stücke unter 75 Zeichen teilen, nie mitten in einem Zeichen */
export function kopfText(s) { const T = []; let t = ''; for (const c of String(s).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim()) { if (bytes(t + c).length > 39) { T.push(t); t = ''; } t += c; } if (t) T.push(t); return T.map((x) => `=?UTF-8?B?${b64(bytes(x))}?=`).join('\r\n '); }
/* anhang: { name, typ, bytes } oder eine Liste davon. Der Dateiname darf nur harmlose Zeichen tragen. */
/* html (bekommt die Kennung des Bildes) und bild: { typ, bytes }. Reiner Text ist immer dabei, für Programme ohne Bilder. */
const marke = () => 'crm' + [...crypto.getRandomValues(new Uint8Array(12))].map((x) => x.toString(16).padStart(2, '0')).join(''), zeilen = (s) => s.replace(/.{76}/g, '$&\r\n');
function mitHtml(T, html, bild) {
  const a = marke(), r = marke(), cid = marke() + '@crm'; const H = `<!doctype html><html><body>${html(cid)}</body></html>`;
  return [`Content-Type: multipart/related; boundary="${r}"; type="multipart/alternative"`, '', `--${r}`, `Content-Type: multipart/alternative; boundary="${a}"`, '', `--${a}`, ...T, `--${a}`, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', zeilen(b64(bytes(H))), `--${a}--`, '',
    `--${r}`, `Content-Type: ${bild.typ === 'image/png' ? 'image/png' : 'image/jpeg'}`, `Content-ID: <${cid}>`, 'Content-Disposition: inline', 'Content-Transfer-Encoding: base64', '', zeilen(b64(bild.bytes)), `--${r}--`, ''];
}
export function mailBauen({ an, betreff, text, anhang, html, bild }) {
  const a = String(an || '').trim(); if (!adresseOk(a)) throw new Error('An diese Adresse kann die App nicht direkt senden. Nimm „Entwurf öffnen“.');
  const t = b64(bytes(String(text).replace(/\r\n?/g, '\n').replace(/\n/g, '\r\n'))).replace(/.{76}/g, '$&\r\n');
  const K = [`To: ${a}`, `Subject: ${kopfText(betreff)}`, 'MIME-Version: 1.0'], rein = ['Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', t], T = html && bild ? mitHtml(rein, html, bild) : rein; const D = (Array.isArray(anhang) ? anhang : [anhang]).filter(Boolean); if (!D.length) return [...K, ...T].join('\r\n');
  const g = marke(), teil = (d) => { const n = String(d.name).replace(/[^\w.-]+/g, '-').slice(0, 80), typ = /^[a-z]+\/[\w.+-]+$/.test(d.typ) ? d.typ : 'application/octet-stream'; return [`--${g}`, `Content-Type: ${typ}; name="${n}"`, `Content-Disposition: attachment; filename="${n}"`, 'Content-Transfer-Encoding: base64', '', b64(d.bytes).replace(/.{76}/g, '$&\r\n')]; };
  return [...K, `Content-Type: multipart/mixed; boundary="${g}"`, '', `--${g}`, ...T, ...D.flatMap(teil), `--${g}--`, ''].join('\r\n');
}
export const alsRaw = (m) => b64(bytes(m)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
