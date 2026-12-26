/* Unterschrift in Mails: Text immer, dazu auf Wunsch ein Foto oder Logo. Das Bild liegt in der Mail selbst, nichts wird aus dem Internet nachgeladen. */
export const BILDMAX = 200 * 1024; /* Bytes in der Mail */
const htm = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* PNG und JPEG am Anfang der Datei erkennen, nicht am Namen */
export const bildArt = (u) => (u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4e && u[3] === 0x47 ? 'image/png' : u[0] === 0xff && u[1] === 0xd8 && u[2] === 0xff ? 'image/jpeg' : '');
/* Gespeichert als { d: Daten in Base64, w, h }. Kann auch aus einer Sicherung kommen, deshalb jedes Mal prüfen. */
export function bildPruefen(x) {
  if (!x || typeof x.d !== 'string' || !x.d || x.d.length > BILDMAX * 1.4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(x.d)) return null; const w = Math.round(+x.w), h = Math.round(+x.h); if (!(w > 0 && w <= 2000 && h > 0 && h <= 2000)) return null;
  let r; try { r = atob(x.d); } catch { return null; } const bytes = Uint8Array.from(r, (c) => c.charCodeAt(0)), typ = bildArt(bytes); if (!typ || bytes.length > BILDMAX) return null; const k = Math.min(1, 140 / w, 110 / h);
  return { typ, bytes, w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)), url: `data:${typ};base64,${x.d}` };
}
export const sigText = (s) => (s.signatur || [s.name, s.firma].filter(Boolean).join('\n')).trim();
/* Vorschlag aus den eigenen Angaben */
export const sigVorschlag = (s) => [s.name, s.firma, s.telefon && `${s.sprache === 'en' ? 'Phone' : 'Tel.'} ${s.telefon}`, s.website].filter(Boolean).join('\n');
/* Vorlagen ohne den Platzhalter {absender} bekommen die Unterschrift von selbst ans Ende, außer sie steht dort schon */
export function mitUnterschrift(text, vorlage, unterschrift, name) {
  const t = String(text || ''), u = String(unterschrift || '').trim(); if (!u || /\{\{?\s*absender\s*\}?\}/.test(vorlage) || t.includes(u)) return t;
  if (name && t.trimEnd().split('\n').slice(-5).some((z) => z.trim().toLowerCase().startsWith(String(name).trim().toLowerCase()))) return t; return t.trim() ? `${t.trimEnd()}\n\n${u}` : t;
}
const absatz = (t) => String(t).split(/(https?:\/\/[^\s<>"']+)/).map((x, i) => { if (i % 2 === 0) return htm(x).replace(/\r?\n/g, '<br>'); const u = x.replace(/[.,;:!?)]+$/, ''); return `<a href="${htm(u)}">${htm(u)}</a>${htm(x.slice(u.length))}`; }).join('');
/* Text der Mail als HTML, das Bild steht links neben der Unterschrift. quelle ist cid: in der Mail und data: in der Vorschau. */
export function mailHtml(text, unterschrift, bild, quelle, name = '') {
  const t = String(text || '').replace(/\r\n?/g, '\n'), u = String(unterschrift || '').trim(), i = u ? t.lastIndexOf(u) : -1, vor = i < 0 ? t.trimEnd() : t.slice(0, i).trimEnd(), nach = i < 0 ? '' : t.slice(i + u.length).trim(), S = 'font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5';
  const b = bild ? `<td style="padding:0 14px 0 0;vertical-align:top"><img src="${htm(quelle)}" width="${bild.w}" height="${bild.h}" alt="${htm(name)}" style="display:block;border:0"></td>` : '';
  return `${vor ? `<div style="${S}">${absatz(vor)}</div>` : ''}${bild || i >= 0 ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:${vor ? 12 : 0}px 0 0"><tr>${b}<td style="vertical-align:top;${S}">${i < 0 ? '' : absatz(u)}</td></tr></table>` : ''}${nach ? `<div style="${S};margin-top:14px">${absatz(nach)}</div>` : ''}`;
}
