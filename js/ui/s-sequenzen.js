/* Sequenzen selbst bauen: Schritte mit Abstand in Tagen, Mail, WhatsApp oder Anruf, Vorlage oder eigener Text. Bearbeitet wird ein Entwurf, gespeichert erst auf Klick. */
import * as T from '../kern/texte.js';
import * as M from '../kern/modell.js';
import { A, $, esc, I, knopf, chip, feld, wahl, kopf, leerText, seiten, akt, wechsel, tippen, setze, setzeMeta, setzeEinst, tu, ablegen, zeichne, geh, dialog, schliessen, frage, toast, handy, mehrz } from './app.js';
import { vorlagen, seqDialog } from './aktionen.js';
import { ziehbar } from './ziehen.js';
import { grab } from '../kern/papier.js';
const ART = [['mail', 'Mail'], ['wa', 'WhatsApp'], ['anruf', 'Anrufen']], MAX = 30, EIGEN = 'sq_', entwurf = {};
const VT = (art) => vorlagen().filter((v) => v.art === art && !v.id.startsWith(EIGEN)), erste = (art) => (VT(art)[0] || { id: '' }).id, finde = (id) => A.s.sequenzen.find((x) => x.id === id), laufende = (id) => Object.values(A.S.meta).filter((m) => !m.x && m.f === 'seq' && m.v && m.v.id === id && A.je[m.k]);
export const planText = (x) => x.schritte.map(([t, a]) => `Tag ${t}: ${M.AKTION[a]}`).join(', ');
/* Entwurf aus der gespeicherten Sequenz: Abstände statt Tage, war = Platz des Schritts vor dem Bearbeiten */
function lade(x) {
  let vor = 0; const V = new Map(vorlagen().map((v) => [v.id, v]));
  return { id: x.id, name: x.name, neu: false, S: x.schritte.map(([t, a, v], i) => { const ab = Math.max(0, t - vor), e = V.get(v); vor = t; return { ab, a, war: i, v: v || '', ...(a !== 'anruf' && v && v.startsWith(EIGEN) && e ? { eigen: true, b: e.betreff || '', x: e.text } : {}) }; }) };
}
const bild = (e) => JSON.stringify([e.name, e.S.map((s) => [s.ab, s.a, s.a === 'anruf' ? '' : s.eigen ? [s.b, s.x] : s.v, s.war])]), offen = (e) => { const x = finde(e.id); return !x || bild(e) !== bild(lade(x)); };
const E = (id) => { const x = finde(id); if (!x) return null; if (!entwurf[id] || !offen(entwurf[id])) entwurf[id] = lade(x); return entwurf[id]; };
const hier = () => E($('[data-sq]').dataset.sq);
const tage = (e) => { let t = 0; return e.S.map((s) => (t = Math.min(365, t + s.ab))); };

seiten.sequenzen = { titel: () => 'Sequenzen', html(id) {
  const X = A.s.sequenzen, x = finde(id) || (handy() ? null : X[0]), rechts = knopf('Neue Sequenz', 'sqNeu', { icon: 'plus', art: 'f' });
  if (!X.length) return `<div class="seite">${kopf('Sequenzen', '', rechts)}${leerText('Noch keine Sequenz. Leg deine erste an.')}</div>`;
  const L = `<section class="card" style="padding:8px">${X.map((y) => { const n = laufende(y.id).filter((m) => A.je[m.k].seq).length; return `<button class="vi" data-a="geh" data-s="sequenzen" data-t="${esc(y.id)}"${x && x.id === y.id ? ' aria-current="true"' : ''}><span><span translate="no">${esc(y.name)}</span><br><span class="mu sm" style="font-weight:400">${mehrz(y.schritte.length, 'Schritt', 'Schritte')}${n ? `, läuft für ${mehrz(n, 'Kunde', 'Kunden')}` : ''}</span></span></button>`; }).join('')}</section>`;
  const O = x ? editor(E(x.id)) : '';
  return `<div class="seite">${kopf('Sequenzen', 'Mehrere Nachrichten und Anrufe nacheinander. Abschicken tust du selbst.', rechts)}${handy() ? (x ? `<button class="link" data-a="geh" data-s="sequenzen">${I('chevron-left', 18)}Alle Sequenzen</button>${O}` : L) : `<div class="vl">${L}${O}</div>`}</div>`;
}, danach() {
  const w = $('#schritte'); if (w) ziehbar(w, { griff: '.griff', stueck: '.schritt', ziel: '.schritt', sofort: true, zeige: (z, v, an) => { z.classList.remove('drueber', 'drunter'); if (an) z.classList.add(v ? 'drueber' : 'drunter'); }, fertig: (s, z, vor) => { const S = hier().S, x = S[+s.dataset.n], y = S[+z.dataset.n]; if (x === y) return; S.splice(S.indexOf(x), 1); S.splice(S.indexOf(y) + (vor ? 0 : 1), 0, x); zeichne(); } });
} };
function editor(e) {
  const t = tage(e), n = laufende(e.id).filter((m) => A.je[m.k].seq).length, o = offen(e);
  return `<section class="card pad col g14" data-sq="${esc(e.id)}">${feld('sq-n', 'Name', e.name, { d: { i: 'sqName' } })}
  <p class="mu">Wochenenden und Feiertage werden übersprungen. Antwortet der Kunde oder erreichst du ihn, stoppt die Sequenz.${n ? ` Sie läuft gerade für ${mehrz(n, 'Kunde', 'Kunden')}.` : ''}</p>
  <div class="col g8" id="schritte">${e.S.map((s, i) => schrittHtml(e, s, i, t[i])).join('')}</div>
  <div class="row wrap">${ART.map(([k, x]) => knopf(k === 'anruf' ? 'Anruf dazu' : `${x} dazu`, 'sqDazu', { icon: 'plus', art: 'k', d: { art: k }, aus: e.S.length >= MAX })).join('')}</div>
  <div class="row sp wrap"><div class="row wrap">${knopf('Löschen', 'sqLoeschen', { art: 'r' })}${knopf('Kopie anlegen', 'sqKopie', { icon: 'copy' })}</div><div class="row wrap"><span class="mu sm" id="sq-stand">${o ? 'Noch nicht gespeichert' : ''}</span>${knopf('Verwerfen', 'sqVerwerfen', { aus: !o })}${knopf('Speichern', 'sqSpeichern', { art: 'f' })}</div></div></section>`;
}
function schrittHtml(e, s, i, tag) {
  const d = (k) => ({ d: { i: 'sqFeld', k, n: i } }), V = VT(s.a), v = V.find((x) => x.id === s.v);
  return `<div class="schritt col g8" data-n="${i}"><div class="row g8 zeile1"><span class="griff" title="Ziehen" aria-hidden="true">${I('grip-vertical', 18)}</span><b>Schritt ${i + 1}</b><span class="tag n" id="sq-tag${i}">Tag ${tag}</span><span class="f1"></span>${knopf('', 'sqHoch', { icon: 'chevron-up', art: 'k', titel: `Schritt ${i + 1} nach oben`, d: { n: i }, aus: !i })}${knopf('', 'sqRunter', { icon: 'chevron-down', art: 'k', titel: `Schritt ${i + 1} nach unten`, d: { n: i }, aus: i === e.S.length - 1 })}${knopf('', 'sqWeg', { icon: 'trash-2', art: 'k', titel: `Schritt ${i + 1} löschen`, d: { n: i } })}</div>
  <div class="felder">${feld('sq-t' + i, i ? 'Tage nach dem Schritt davor' : 'Tage nach dem Start', s.ab, { typ: 'number', min: 0, max: 365, ...d('ab') })}${wahl('sq-a' + i, 'Was passiert?', ART, s.a, { d: { c: 'sqArt', n: i } })}</div>${s.a === 'anruf' ? '' : `${wahl('sq-v' + i, 'Text', [['', 'Eigener Text für diesen Schritt'], ...V.map((x) => [x.id, x.name])], s.eigen ? '' : s.v, { d: { c: 'sqVorlage', n: i } })}${s.eigen ? `${s.a === 'mail' ? feld('sq-b' + i, 'Betreff', s.b, d('b')) : ''}${feld('sq-x' + i, 'Nachricht', s.x, { zeilen: s.a === 'mail' ? 9 : 5, ...d('x') })}<details id="sq-p${i}"><summary class="mu sm">Platzhalter einfügen</summary><div class="chips" style="margin-top:6px">${T.PLATZHALTER.map((p) => chip(p, 'sqPlatz', false, { p, n: i })).join('')}</div></details>` : v ? `<div class="mu sm" style="display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-line" translate="no">${esc([v.betreff, v.text].filter(Boolean).join('\n'))}</div><div>${knopf('Text anpassen', 'sqAnpassen', { icon: 'pencil', art: 'k', d: { n: i } })}</div>` : '<p class="warn">Diese Vorlage gibt es nicht mehr. Wähl eine andere.</p>'}`}</div>`;
}
/* Tippen ändert nur den Entwurf, neu gezeichnet wird erst bei Knöpfen */
const stand = (e) => { const o = offen(e), s = $('#sq-stand'), v = $('[data-a=sqVerwerfen]'); if (s) s.textContent = o ? 'Noch nicht gespeichert' : ''; if (v) v.disabled = !o; tage(e).forEach((t, i) => { const x = $('#sq-tag' + i); if (x) x.textContent = `Tag ${t}`; }); };
tippen.sqName = (v) => { const e = hier(); e.name = v; stand(e); };
tippen.sqFeld = (v, d) => { const e = hier(), s = e.S[+d.n]; s[d.k] = d.k === 'ab' ? Math.min(365, Math.max(0, Math.round(+v || 0))) : v; stand(e); };
wechsel.sqArt = (v, d) => { const s = hier().S[+d.n]; if (s.a === v) return; s.a = v; if (v === 'anruf') { s.v = ''; s.eigen = false; } else if (!s.eigen) s.v = erste(v); zeichne(); };
const eigen = (s) => { const v = vorlagen().find((x) => x.id === s.v && !x.id.startsWith(EIGEN)); s.eigen = true; if (!s.x) { s.b = (v && v.betreff) || ''; s.x = (v && v.text) || (s.a === 'wa' ? '{anrede_kurz}, ' : '{anrede},\n\n\n\nViele Grüße\n{absender}'); } };
wechsel.sqVorlage = (v, d) => { const s = hier().S[+d.n]; if (v) { s.v = v; s.eigen = false; delete s.x; delete s.b; } else eigen(s); zeichne(); };
akt.sqAnpassen = (d) => { eigen(hier().S[+d.n]); zeichne(); const f = $('#sq-x' + d.n); if (f) f.focus(); };
akt.sqPlatz = (d) => { const f = $('#sq-x' + d.n); f.setRangeText(`{${d.p}}`, f.selectionStart, f.selectionEnd, 'end'); f.focus(); tippen.sqFeld(f.value, { k: 'x', n: d.n }); };
akt.sqDazu = (d) => { const e = hier(); if (e.S.length >= MAX) return; e.S.push({ ab: e.S.length ? 3 : 0, a: d.art, v: d.art === 'anruf' ? '' : (VT(d.art).find((v) => v.id === (e.S.length ? 'nachfass' : 'erst')) || { id: erste(d.art) }).id }); zeichne(); const f = $('#sq-t' + (e.S.length - 1)); if (f) { f.focus(); f.scrollIntoView({ block: 'center' }); } };
akt.sqWeg = (d) => { hier().S.splice(+d.n, 1); zeichne(); };
const schiebe = (n, um) => { const S = hier().S, [x] = S.splice(n, 1); S.splice(n + um, 0, x); zeichne(); }; akt.sqHoch = (d) => schiebe(+d.n, -1); akt.sqRunter = (d) => schiebe(+d.n, 1);
akt.sqVerwerfen = () => { const id = hier().id; delete entwurf[id]; zeichne(); };

akt.sqSpeichern = async () => {
  const e = hier(), name = e.name.trim().slice(0, 60); if (!name) { $('#sq-n').focus(); throw new Error('Gib der Sequenz einen Namen.'); } if (!e.S.length) throw new Error('Leg mindestens einen Schritt an.');
  const W = []; for (const [i, s] of e.S.entries()) { if (s.a === 'anruf') continue; if (s.eigen) { if (!s.x.trim()) throw new Error(`Schritt ${i + 1} hat noch keinen Text.`); if (s.a === 'mail' && !s.b.trim()) W.push(`Schritt ${i + 1}: Der Betreff fehlt.`); W.push(...T.textPruefen({ art: s.a, betreff: s.b, text: s.x }).map((w) => `Schritt ${i + 1}: ${w}`)); } else if (!VT(s.a).some((v) => v.id === s.v)) throw new Error(`Schritt ${i + 1}: Diese Vorlage gibt es nicht mehr. Wähl eine andere.`); }
  if (W.length && !(await frage('Trotzdem speichern?', [...new Set(W)].join('\n'), 'Trotzdem speichern'))) return;
  const alt = finde(e.id), t = tage(e), n = alt.schritte.length, fuer = A.sqFuer; A.sqFuer = null;
  tu(() => {
    const schritte = e.S.map((s, i) => { if (s.a === 'anruf') return [t[i], 'anruf', '']; if (!s.eigen) return [t[i], s.a, s.v]; const da = s.v.startsWith(EIGEN) ? A.S.vorlagen[s.v] : null, id = da && da.art === s.a ? s.v : EIGEN + M.neueId(); if (!da || id !== s.v || da.text !== s.x || (da.betreff || '') !== (s.a === 'mail' ? s.b : '') || da.name !== `${name}, Schritt ${i + 1}`) setze('vorlagen', { id, art: s.a, anlass: 'Sonstiges', name: `${name}, Schritt ${i + 1}`, betreff: s.a === 'mail' ? s.b.trim() : '', text: s.x, fav: false, eigen: true }); return [t[i], s.a, id]; });
    setzeEinst('sequenzen', A.s.sequenzen.map((x) => (x.id === e.id ? { id: e.id, name, schritte } : x))); ohneWaisen([...A.s.sequenzen.filter((x) => x.id !== e.id), { schritte }], alt);
    /* Wer schon mittendrin ist, macht beim richtigen Schritt weiter. Wer durch war, fängt nicht wieder an. */
    for (const m of laufende(e.id)) { const g = +m.v.n || 0, neu = g >= n ? schritte.length : e.S.reduce((z, s, i) => (s.war != null && s.war < g ? i + 1 : z), 0); if (neu !== g) setzeMeta(m.k, 'seq', { ...m.v, n: neu }); }
  }, 'Sequenz gespeichert', fuer && fuer.length ? { knopf: ['Jetzt starten', () => seqDialog(fuer)] } : {}); delete entwurf[e.id]; zeichne();
};
/* Eigene Texte, die kein Schritt mehr braucht, wieder wegräumen */
function ohneWaisen(alle, alt, g = '') { const da = new Set(alle.flatMap((x) => x.schritte.map((z) => z[2]))); for (const [, , v] of alt.schritte) if (v && v.startsWith(EIGEN) && !da.has(v) && A.S.vorlagen[v] && !A.S.vorlagen[v].x) ablegen('vorlagen', v, g); }
const frei = (n) => { const N = new Set(A.s.sequenzen.map((x) => x.name)); let r = n, i = 2; while (N.has(r)) r = `${n} ${i++}`; return r; };
akt.sqNeu = () => { const id = 's_' + M.neueId(); A.sqFuer = $('#dlg').open && A.sq && A.sq.length ? A.sq : null; tu(() => setzeEinst('sequenzen', [...A.s.sequenzen, { id, name: frei('Neue Sequenz'), schritte: [[0, 'mail', 'erst'], [3, 'mail', 'nachfass']] }]), 'Sequenz angelegt'); schliessen(); geh('sequenzen', id); setTimeout(() => { const f = $('#sq-n'); if (f && !handy()) { f.focus(); f.select(); } }, 60); };
akt.sqBearbeiten = (d) => { A.sqFuer = A.sq && A.sq.length ? A.sq : null; schliessen(); geh('sequenzen', d.s); };
akt.sqKopie = () => { const x = finde(hier().id); if (offen(hier())) return toast('Speichere zuerst deine Änderungen.'); const id = 's_' + M.neueId(), name = frei(`${x.name} (Kopie)`.slice(0, 60)); tu(() => setzeEinst('sequenzen', [...A.s.sequenzen, { id, name, schritte: x.schritte.map(([t, a, v], i) => { const e = v && v.startsWith(EIGEN) && A.S.vorlagen[v]; if (!e || e.x) return [t, a, v]; const n = EIGEN + M.neueId(); setze('vorlagen', { ...e, id: n, name: `${name}, Schritt ${i + 1}` }); return [t, a, n]; }) }]), 'Kopie angelegt'); geh('sequenzen', id); };
akt.sqLoeschen = async () => { const x = finde(hier().id), n = laufende(x.id).filter((m) => A.je[m.k].seq).length; if (!(await frage(`„${x.name}“ löschen?`, n ? `Sie läuft gerade für ${mehrz(n, 'Kunde', 'Kunden')} und stoppt dann.` : 'Kunden und Nachrichten bleiben. Die Sequenz liegt 30 Tage im Papierkorb.', 'Löschen', { rot: true }))) return; tu(() => { const R = A.s.sequenzen.filter((y) => y.id !== x.id); const g = 'sqx_' + x.id; setzeEinst('sequenzen', R); setze('vorlagen', grab({ id: g, seq: x })); ohneWaisen(R, x, g); }, 'Sequenz gelöscht'); delete entwurf[x.id]; geh('sequenzen'); };
