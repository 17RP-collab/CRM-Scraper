/* CSV und Kalender-Datei */
const feld = (v) => { let t = String(v ?? '').replace(/\r?\n/g, ' '); if (/^[=+\-@\t]/.test(t) && !/^\+?\d[\d ]*$/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
export const csv = (kopf, zeilen) => '\ufeff' + [kopf, ...zeilen].map((z) => z.map(feld).join(';')).join('\r\n');
const ics0 = (s) => String(s || '').replace(/\r/g, '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const u = (t) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, ''), tag = (t) => { const d = new Date(t); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };
/* Höchstens 75 Bytes je Zeile, sonst lesen manche Kalender die Datei nicht */
const falten = (z) => { const e = new TextEncoder(), T = []; let t = '', n = 0; for (const c of z) { const l = e.encode(c).length; if (n + l > 74) { T.push(t); t = ' '; n = 1; } t += c; n += l; } return [...T, t].join('\r\n'); };
/* Kalender-Datei aus einem oder vielen Einträgen: { id, von, bis, titel, text, vorher (Minuten), ganz, jaehrlich, feb }. Beim zweiten Laden ersetzt die gleiche Kennung den alten Eintrag. */
export const ics = (E, now = Date.now()) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CRM Scraper//DE', 'CALSCALE:GREGORIAN', ...[E].flat().flatMap((e) => ['BEGIN:VEVENT', `UID:${ics0(e.id).replace(/\s/g, '')}@lead-cockpit`, `DTSTAMP:${u(now)}`, `SEQUENCE:${Math.max(0, Math.floor((now - 17e11) / 6e4))}`,
  ...(e.ganz ? [`DTSTART;VALUE=DATE:${tag(e.von)}`, 'TRANSP:TRANSPARENT'] : [`DTSTART:${u(e.von)}`, `DTEND:${u(e.bis)}`]), ...(e.jaehrlich ? [`RRULE:FREQ=YEARLY${e.feb ? ';BYMONTH=2;BYMONTHDAY=-1' : ''}`] : []), `SUMMARY:${ics0(e.titel)}`, ...(e.text ? [`DESCRIPTION:${ics0(e.text)}`] : []), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Erinnerung', `TRIGGER:${e.ganz ? 'PT9H' : `-PT${e.vorher ?? 15}M`}`, 'END:VALARM', 'END:VEVENT']), 'END:VCALENDAR'].map(falten).join('\r\n') + '\r\n';
/* Welche Tagessicherungen bleiben: die neuesten sieben, davor je Woche eine für vier Wochen. Tage als „2026-12-26“. */
export function behalte(tage) { const L = [...new Set(tage)].sort().reverse(), b = new Set(L.slice(0, 7)), w = new Set(); for (const t of L.slice(7)) { const n = Math.floor((Date.parse(t) / 864e5 + 3) / 7); if (w.size < 4 && !w.has(n)) { w.add(n); b.add(t); } } return b; }
