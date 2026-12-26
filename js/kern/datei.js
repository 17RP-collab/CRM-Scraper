/* CSV und Kalender-Datei */
const feld = (v) => { let t = String(v ?? '').replace(/\r?\n/g, ' '); if (/^[=+\-@\t]/.test(t) && !/^\+?\d[\d ]*$/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
export const csv = (kopf, zeilen) => '\ufeff' + [kopf, ...zeilen].map((z) => z.map(feld).join(';')).join('\r\n');
const ics0 = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const u = (t) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, '');
export const ics = (e) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CRM Scraper//DE', 'BEGIN:VEVENT', `UID:${e.id}@lead-cockpit`, `DTSTAMP:${u(Date.now())}`, `DTSTART:${u(e.von)}`, `DTEND:${u(e.bis)}`, `SUMMARY:${ics0(e.titel)}`, `DESCRIPTION:${ics0(e.text)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Erinnerung', 'TRIGGER:-PT15M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
/* Welche Tagessicherungen bleiben: die neuesten sieben, davor je Woche eine für vier Wochen. Tage als „2026-12-26“. */
export function behalte(tage) { const L = [...new Set(tage)].sort().reverse(), b = new Set(L.slice(0, 7)), w = new Set(); for (const t of L.slice(7)) { const n = Math.floor((Date.parse(t) / 864e5 + 3) / 7); if (w.size < 4 && !w.has(n)) { w.add(n); b.add(t); } } return b; }
