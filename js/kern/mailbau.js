/* Mail im Internet-Format für den Versand über Gmail. Kopfzeilen werden immer verschlüsselt geschrieben, damit niemand über Betreff oder Adresse eigene Kopfzeilen einschleust. */
const bytes = (s) => new TextEncoder().encode(s), b64 = (u) => { let r = ''; for (let i = 0; i < u.length; i += 8190) r += btoa(String.fromCharCode(...u.subarray(i, i + 8190))); return r; };
export const adresseOk = (s) => /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z0-9-]{2,}$/i.test(s) && s.length < 255;
/* Kopfzeile in Stücke unter 75 Zeichen teilen, nie mitten in einem Zeichen */
export function kopfText(s) { const T = []; let t = ''; for (const c of String(s).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim()) { if (bytes(t + c).length > 39) { T.push(t); t = ''; } t += c; } if (t) T.push(t); return T.map((x) => `=?UTF-8?B?${b64(bytes(x))}?=`).join('\r\n '); }
export function mailBauen({ an, betreff, text }) {
  const a = String(an || '').trim(); if (!adresseOk(a)) throw new Error('An diese Adresse kann die App nicht direkt senden. Nimm „Entwurf öffnen“.');
  const t = b64(bytes(String(text).replace(/\r\n?/g, '\n').replace(/\n/g, '\r\n'))).replace(/.{76}/g, '$&\r\n');
  return [`To: ${a}`, `Subject: ${kopfText(betreff)}`, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', t].join('\r\n');
}
export const alsRaw = (m) => b64(bytes(m)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
