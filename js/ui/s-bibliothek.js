/* Vorlagen-Bibliothek: fertige Texte je Branche ansehen und übernehmen */
import * as T from '../kern/texte.js';
import { BRANCHEN, brancheName, brancheVon, vorlagenFuer } from '../kern/bibliothek.js';
import { A, esc, knopf, chip, kopf, seiten, akt, setze, tu, zeichne, geh, mehrz } from './app.js';
import { vorlagen } from './aktionen.js';
import { sigS } from './s-signatur.js';
const en = () => A.s.sprache === 'en', da = (id) => vorlagen().some((v) => v.id === id);
seiten.bibliothek = { titel: () => 'Vorlagen je Branche', html(teil) {
  const N = {}; for (const l of A.L) { const b = brancheVon(l.branche); if (b) N[b] = (N[b] || 0) + 1; }
  const K = [...BRANCHEN].sort((a, b) => (N[b] || 0) - (N[a] || 0)), k = BRANCHEN.includes(teil) ? teil : K[0], V = vorlagenFuer(k, en()), l = A.L.find((x) => brancheVon(x.branche) === k) || { firma: 'Studio Beispiel', name: 'Studio Beispiel', nach: 'Beispiel', person: 'Petra Beispiel', geschlecht: 'w', ort: 'Düsseldorf' }, neu = V.filter((v) => !da(v.id));
  return `<div class="seite">${kopf('Vorlagen je Branche', 'Übernimm, was passt, und ändere es danach, wie du willst.', knopf('Vorlagen', 'geh', { icon: 'chevron-left', d: { s: 'vorlagen' } }))}
  <div class="chips">${K.map((x) => chip(brancheName(x, en()), 'geh', x === k, { s: 'bibliothek', t: x }, N[x] || null)).join('')}</div>
  ${N[k] ? `<p class="mu">${mehrz(N[k], 'Kunde', 'Kunden')} in deinem CRM ${N[k] === 1 ? 'passt' : 'passen'} zu dieser Branche. Übernommene Vorlagen stehen dort beim Schreiben ganz oben.</p>` : ''}
  <div class="drei">${V.map((v) => `<section class="card pad col g14"><div><h2 translate="no">${esc(v.name)}</h2><div class="mu sm">${v.art === 'wa' ? 'WhatsApp' : 'Mail'}, ${v.anlass}</div></div>${v.betreff ? `<b translate="no">${esc(T.fuellen(v.betreff, l, sigS()))}</b>` : ''}<div class="pre f1" translate="no" style="overflow-wrap:anywhere">${esc(T.fuellen(v.text, l, sigS()))}</div><div class="row end">${da(v.id) ? knopf('Bearbeiten', 'biAuf', { icon: 'pencil', d: { id: v.id, art: v.art } }) : knopf('Übernehmen', 'biDazu', { icon: 'plus', art: 'f', d: { k, id: v.id } })}</div></section>`).join('')}</div>
  ${neu.length > 1 ? `<div class="row">${knopf(neu.length === 3 ? 'Alle drei übernehmen' : 'Die übrigen übernehmen', 'biDazu', { icon: 'check-check', d: { k, id: '' } })}</div>` : ''}</div>`;
} };
akt.biDazu = (d) => { const V = vorlagenFuer(d.k, en()).filter((v) => (!d.id || v.id === d.id) && !da(v.id)); if (!V.length) return zeichne(); tu(() => V.forEach((v) => setze('vorlagen', { ...v, eigen: true, fav: false })), V.length === 1 ? 'Vorlage übernommen' : `${V.length} Vorlagen übernommen`); };
akt.biAuf = (d) => { A.filter.vt = d.art; geh('vorlagen', d.id); };
