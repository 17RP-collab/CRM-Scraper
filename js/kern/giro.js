/* GiroCode: QR-Code für eine Überweisung nach dem Standard EPC069-12. Alle deutschen Banking-Apps lesen ihn. */
import qrcode from '../lib/qrcode.js';
import { zahlbar, ibanOk } from './beleg.js';
const rein = (t, n) => String(t ?? '').replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').trim().slice(0, n);
export function giroText(b) { const iban = String(b.von.iban || '').replace(/\s/g, ''), z = zahlbar(b); if (!ibanOk(iban) || !b.von.name || !(z >= 0.01 && z <= 999999999.99)) return ''; return ['BCD', '002', '1', 'SCT', '', rein(b.von.name, 70), iban, `EUR${z.toFixed(2)}`, '', '', rein(b.nr, 140)].join('\n'); }
/* Zeilen aus Wahr und Falsch. Fehlerkorrektur M schreibt der Standard vor. */
export function giro(b) { const t = giroText(b); if (!t) return null; const q = qrcode(0, 'M'); q.addData(String.fromCharCode(...new TextEncoder().encode(t)), 'Byte'); q.make(); const n = q.getModuleCount(); return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => q.isDark(i, j))); }
