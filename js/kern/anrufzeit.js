/* Beste Anrufzeit aus den eigenen Anrufergebnissen: für den Kunden selbst, sonst für seine Branche, sonst für alle. Reine Rechnung auf dem Gerät. */
import { KONTAKT, besteZeit } from './modell.js';
import { istFrei, plusTage, minuten, fmt } from './zeit.js';
export const AB_ALLE = 30, AB_BRANCHE = 20; const AB_STUNDE = 5, GLATT = 8;
const topf = () => ({ n: 0, ok: 0, h: {} }), rein = (t, h, ok) => { const x = (t.h[h] = t.h[h] || { n: 0, ok: 0 }); t.n++; x.n++; if (ok) { t.ok++; x.ok++; } };
let letzteL = null, letztes = null;
export function anrufModell(L) {
  if (L === letzteL) return letztes; const alle = topf(), br = {}; for (const l of L) for (const e of l.anrufe) { const h = new Date(e.ts).getHours(), ok = KONTAKT.includes(e.r); rein(alle, h, ok); if (l.branche) rein(Object.hasOwn(br, l.branche) ? br[l.branche] : (br[l.branche] = topf()), h, ok); }
  letzteL = L; return (letztes = { alle, br });
}
/* Wenige Anrufe in einer Stunde zählen vorsichtiger: sie werden zum Durchschnitt hingezogen */
const quote = (t, x) => (x.ok + GLATT * (t.ok / t.n)) / (x.n + GLATT);
export const stunden = (t) => Object.entries(t.h).filter(([, x]) => x.n >= AB_STUNDE).map(([h, x]) => ({ h: +h, n: x.n, ok: x.ok, q: quote(t, x) })).sort((a, b) => b.q - a.q || b.n - a.n);
/* Nur wenn die Stunde merklich besser ist als der Durchschnitt */
const gut = (t, ab) => (t && t.n >= ab && t.ok ? stunden(t).filter((x) => x.q > (t.ok / t.n) * 1.1) : []);
export function zeitFuer(l, m) {
  const b = besteZeit(l); if (b) return { h: b.h, basis: b.quelle === 'aus Notiz' ? 'notiz' : 'kunde' };
  const umsonst = {}; for (const c of l.anrufe) { const h = new Date(c.ts).getHours(); umsonst[h] = (umsonst[h] || 0) + 1; }
  /* Zweimal vergeblich zur gleichen Stunde: lieber die nächstbeste */
  const passt = (X) => X.find((x) => (umsonst[x.h] || 0) < 2), br = Object.hasOwn(m.br, l.branche) ? m.br[l.branche] : null, a = passt(gut(br, AB_BRANCHE)); if (a) return { h: a.h, basis: 'branche', q: a.q };
  const c = passt(gut(m.alle, AB_ALLE)); return c ? { h: c.h, basis: 'alle', q: c.q } : null;
}
/* Wie gut ist diese Stunde gerade? 1 gut, -1 schlecht, 0 normal oder zu wenig Daten */
export function jetztGut(m, now = Date.now()) { const t = m.alle; if (t.n < AB_ALLE || !t.ok) return 0; const x = t.h[new Date(now).getHours()]; if (!x || x.n < AB_STUNDE) return 0; const q = quote(t, x), d = t.ok / t.n; return q > d * 1.1 ? 1 : q < d * 0.85 ? -1 : 0; }
/* Nächster erlaubter Zeitpunkt zu dieser Stunde, mit Text für den Knopf */
export function naechster(h, s, now = Date.now()) {
  if (h * 60 < minuten(s.anrufVon) || h * 60 >= minuten(s.anrufBis)) return null;
  for (let i = 0; i < 12; i++) { const d = plusTage(now, i); d.setHours(h, 0, 0, 0); if (istFrei(d) || +d < now + 15 * 6e4) continue; return [`Beste Zeit: ${i === 0 ? 'heute' : i === 1 ? 'morgen' : fmt.wk(d)} ${h} Uhr`, +d]; } return null;
}
