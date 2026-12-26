/* Wettbewerber-Vergleich in der Akte */
import { vergleich, vergleichText } from '../kern/vergleich.js';
import { webMaengel } from '../kern/check.js';
import { sprache } from '../kern/zeit.js';
import { A, $, esc, knopf, akt, kopieren } from './app.js';
const zahl = (n) => n.toLocaleString(sprache.ort);
export const vergleichVon = (l) => vergleich(l, A.L, A.sc && A.sc.T ? Object.values(A.sc.T) : []);
const saetze = (v) => [
  !v.ich.sterne ? 'Noch keine Google-Bewertungen' : v.mehrBew === 0 ? 'Mehr Bewertungen als alle anderen' : `${v.mehrBew} von ${v.n} haben mehr Bewertungen`,
  v.ich.sterne ? (v.besser === 0 ? 'Niemand hat mehr Sterne' : `${v.besser} von ${v.n} haben mehr Sterne`) : '',
  v.adsBekannt ? `${v.ads} von ${v.adsBekannt} schalten Facebook-Ads` : '', v.webN ? `${v.webBesser} von ${v.webN} haben weniger Schwächen auf der Website` : ''].filter(Boolean);
export function vergleichHtml(l) {
  const v = vergleichVon(l); if (!v) return ''; const web = (x) => (!x.web ? 'keine' : x.pruef ? (webMaengel(x.pruef).length ? `${webMaengel(x.pruef).length} Schwächen`.replace(/^1 Schwächen/, '1 Schwäche') : 'gut') : 'nicht geprüft'), ads = (x) => (x.ads == null ? 'nicht geprüft' : x.ads ? `${x.ads} aktiv` : 'keine');
  const Z = (x, ich) => `<tr${ich ? ' class="ich"' : ''}><td>${ich || x.treffer ? `<b translate="no">${esc(x.name)}</b>` : `<a class="nm" href="#/kunde/${encodeURIComponent(x.id)}">${esc(x.name)}</a>`}<div class="mu sm">${zahl(x.bew)} Bewertungen</div><div class="mu sm"><span>Facebook-Ads</span>: <span>${ads(x)}</span>, <span>Website</span>: <span>${web(x)}</span></div></td><td align="right" class="num">${x.sterne ? zahl(x.sterne) : 'keine'}</td></tr>`;
  return `<section class="card pad o2" id="vergleich"><h2>Vergleich mit Wettbewerbern</h2><p class="mu sm">${v.n} Betriebe derselben Branche im Umkreis von 25 km, aus deinem CRM und deinen Treffern. Im Schnitt ${zahl(v.sterne)} Sterne und ${zahl(v.bew)} Bewertungen.</p>
  <ul class="befund">${saetze(v).map((x) => `<li>${x}</li>`).join('')}</ul><div style="overflow-x:auto" class="mt"><table class="tafel" style="width:100%"><tr class="mu sm"><th align="left">Firma</th><th align="right">Sterne</th></tr>${Z(v.ich, true)}${v.top.map((x) => Z(x)).join('')}</table></div>
  <div class="row wrap" style="margin-top:10px">${knopf('Kopieren', 'vglKopie', { icon: 'copy', art: 'k', d: { id: l.id } })}${knopf('Als Notiz', 'vglNotiz', { icon: 'file-text', art: 'k', d: { id: l.id } })}</div><p class="mu sm" style="margin-top:8px">Beim Schreiben einer Mail gibt es „Vergleich einfügen“. Dort stehen nur die Durchschnittswerte, keine Namen.</p></section>`;
}
export const vergleichFuerMail = (l) => { const v = vergleichVon(l); return v ? vergleichText(v, l.firma || l.name, A.s.sprache === 'en') : ''; };
const notiz = (l) => { const v = vergleichVon(l); return `Vergleich mit ${v.n} Betrieben in der Nähe: im Schnitt ${zahl(v.sterne)} Sterne und ${zahl(v.bew)} Bewertungen, hier ${v.ich.sterne ? `${zahl(v.ich.sterne)} Sterne und ${zahl(v.ich.bew)} Bewertungen` : 'noch keine'}. ${saetze(v).join('. ')}.`; };
akt.vglKopie = (d) => kopieren(vergleichFuerMail(A.je[d.id]), 'Vergleich kopiert');
akt.vglNotiz = (d) => { A.entwurf[d.id] = [(A.entwurf[d.id] || '').trim(), notiz(A.je[d.id])].filter(Boolean).join('\n'); const e = $('#notiz'); if (e) { e.value = A.entwurf[d.id]; e.focus(); } };
