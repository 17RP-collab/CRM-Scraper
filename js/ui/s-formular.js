/* Kundendaten: ein Formular für alles, was zur Firma gehört. Eigene Werte gehen immer vor den gescrapten. */
import { ausEigenem } from './s-wolke.js';
import { FELDER, FELD, GRUPPEN, eigene, wert, zeige, eingabe } from '../kern/formular.js';
import * as M from '../kern/modell.js';
import { dubletten } from '../kern/suche.js';
import { fmt, gleicherTag, sprache } from '../kern/zeit.js';
import * as Sp from '../speicher.js';
import * as G from '../google.js';
import * as Ab from '../abgleich.js';
import { A, $, esc, I, knopf, kopf, feld, seiten, akt, wechsel, tippen, setze, setzeMeta, tu, ablegen, geh, zeichne, frage, toast, laden, dialog, schliessen } from './app.js';
import { neuerEintrag } from './aktionen.js';

const D = (id) => A.entwurf['#' + id] || {}, roh = (l, k) => { const d = D(l.id); return k in d ? d[k] : FELD[k].art === 'datum' ? l.f[k] : zeige(k, l.f[k]); };
const TYP = { datum: 'date', tel: 'tel', mail: 'email' };
function kfeld(l, f) {
  const v = roh(l, f.k), a = `id="kf-${f.k}" data-i="kf" data-id="${esc(l.id)}" data-k="${f.k}"`, liste = f.k === 'branche' ? [...new Set(A.L.map((x) => x.branche).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'de')).slice(0, 200) : null, q = f.quelle(l.k), eigen = q && l.m['d_' + f.k] && q !== l.f[f.k];
  const el = f.art === 'lang' ? `<textarea ${a} rows="3">${esc(v)}</textarea>` : f.art === 'wahl' ? `<select ${a}${f.gr === 'eigene' && !f.ja ? ' translate="no"' : ''}>${['', ...f.liste, ...(v && !f.liste.includes(v) ? [v] : [])].map((x) => `<option value="${esc(x)}"${x === v ? ' selected' : ''}>${esc(x || 'Keine Angabe')}</option>`).join('')}</select>` : `<input ${a} type="${TYP[f.art] || 'text'}" value="${esc(v)}" autocomplete="off"${f.art === 'geld' || f.art === 'zahl' ? ' inputmode="decimal"' : f.art === 'tag' ? ' placeholder="24.12. oder 24.12.1980"' : ''}${liste ? ' list="kf-bl"' : ''}>${liste ? `<datalist id="kf-bl">${liste.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}`;
  return `<label class="feld${f.art === 'lang' ? ' ganz' : ''}"><span${f.gr === 'eigene' ? ' translate="no"' : ''}>${esc(f.name)}</span>${el}${eigen ? `<small>Gescrapt: ${esc(zeige(f.k, q))}</small>` : ''}</label>`;
}
function gruppe(l, [g, titel]) {
  const inh = `<div class="kform">${FELDER.filter((f) => f.gr === g).map((f) => kfeld(l, f)).join('')}${g === 'hinter' ? `<label class="feld ganz"><span>Neue Notiz</span><textarea id="notiz" data-halt data-i="entwurf" data-id="${esc(l.id)}" rows="3" placeholder="Kommt beim Speichern in den Verlauf">${esc(A.entwurf[l.id] || '')}</textarea></label>` : ''}</div>`;
  return `<section class="card kg-${g}"><div class="kopf row sp"><h2>${titel}</h2>${g === 'eigene' ? knopf('Felder bearbeiten', 'felder', { icon: 'pencil', art: 'k' }) : ''}</div><div class="pad">${g === 'eigene' && !eigene().length ? '<p class="mu">Leg eigene Felder an, zum Beispiel Kundennummer, Vertragsende oder Budget. Sie stehen dann bei jedem Kunden.</p>' : inh}</div></section>`;
}
seiten.kundendaten = { titel: (id) => `Kundendaten ${(A.je[id] || {}).name || ''}`, html(id) {
  const l = A.je[id]; if (!l) return `<div class="seite">${kopf('Diesen Kunden gibt es hier nicht')}${knopf('Alle Kunden', 'geh', { d: { s: 'kunden' } })}</div>`;
  const sp = knopf('Speichern', 'kfSpeichern', { art: 'f', d: { id } });
  return `<div class="seite" style="max-width:940px"><div class="row sp"><button class="btn nurmac" data-a="kunde" data-id="${esc(id)}">${I('chevron-left', 18)}${esc(l.name)}</button><button class="link nurhandy" data-a="kunde" data-id="${esc(id)}">${I('chevron-left', 21)}${esc(l.name)}</button><span class="nurmac">${sp}</span></div>${kopf('Kundendaten', l.vonMaps ? 'Deine Änderungen bleiben, auch wenn du die Firma noch einmal scrapst.' : '')}
  <div class="col g18 kgs">${GRUPPEN.map((g) => gruppe(l, g)).join('')}</div><div class="kfuss nurhandy">${sp}</div></div>`;
} };
tippen.kf = (v, d) => { A.entwurf['#' + d.id] = { ...D(d.id), [d.k]: v }; };
/* gibt true zurück, wenn sich etwas geändert hat */
export function setzeFeld(l, k, w) {
  if (w === wert(l.k, l.m, k)) return false; setzeMeta(l.id, 'd_' + k, w === FELD[k].quelle(l.k) ? null : { w, ts: Date.now() });
  if ((k === 'handy' || k === 'tel') && l.falsch) setzeMeta(l.id, 'falsch', null); return true;
}
akt.kfSpeichern = (d) => {
  const l = A.je[d.id], e = D(d.id), neu = {}; for (const k of Object.keys(e)) { try { neu[k] = eingabe(k, e[k]); } catch (x) { const el = $('#kf-' + k); if (el) el.focus(); throw x; } }
  const t = (A.entwurf[l.id] || '').trim(), anders = Object.entries(neu).filter(([k, w]) => w !== wert(l.k, l.m, k)); if (!t && !anders.length) { delete A.entwurf['#' + l.id]; zeichne(); return toast('Es gibt nichts Neues zu speichern.'); }
  delete A.entwurf['#' + l.id]; delete A.entwurf[l.id]; const nf = $('#notiz'); if (nf) nf.value = '';
  tu(() => { for (const [k, w] of anders) setzeFeld(l, k, w); if (t) neuerEintrag(l.id, { typ: 'notiz', t }); }, 'Gespeichert', { zurueck: () => { A.entwurf['#' + l.id] = e; if (t) A.entwurf[l.id] = t; if (nf && $('#notiz')) $('#notiz').value = t; zeichne(); } });
};
akt.kundendaten = (d) => geh('kundendaten', d.id);

/* ---------- Neuer Kunde von Hand ---------- */
const NEU = ['firma', 'branche', 'vor', 'nach', 'tel', 'mail', 'web', 'str', 'plz', 'ort'];
akt.kundeNeu = (d) => { A.nkVon = d && A.je[d.von] ? d.von : ''; dialog({ titel: 'Neuer Kunde', breit: true, html: `${A.nkVon ? `<p class="mu">Empfohlen von <span translate="no">${esc(A.je[A.nkVon].name)}</span></p>` : ''}<div class="felder">${NEU.map((k) => feld('nk-' + k, FELD[k].name, '', { typ: TYP[FELD[k].art] || 'text' })).join('')}</div>`, fuss: knopf('Anlegen', 'kundeAnlegen', { art: 'f' }) }); };
akt.kundeAnlegen = async () => {
  const w = {}; for (const k of NEU) { try { const x = eingabe(k, $('#nk-' + k).value); if (x) w[k] = x; } catch (e) { $('#nk-' + k).focus(); throw e; } }
  if (!w.firma && !w.nach) throw new Error('Gib mindestens die Firma oder einen Nachnamen an.');
  const id = 'm_' + M.neueId(), probe = { id: 'neu', tel: w.tel || '', mail: w.mail || '', firma: w.firma || '', f: { plz: w.plz || '' }, ort: w.ort || '' }, gl = dubletten([...A.L, probe]).find((g) => g.includes(probe)), alt = gl && gl.find((x) => x !== probe);
  if (alt && !(await frage('Gibt es schon', `${alt.name} steht mit gleicher Nummer, E-Mail oder gleichem Namen schon im CRM.`, 'Trotzdem anlegen'))) return geh('kunde', alt.id);
  const von = A.je[A.nkVon]; schliessen(); tu(() => { if (von) { setzeMeta(id, 'quelle', `Empfehlung von ${von.name}`); neuerEintrag(von.id, { typ: 'notiz', t: `Hat ${w.firma || w.nach} empfohlen.` }); } setze('kunden', { id, quelle: 'Selbst angelegt', zuerst: Date.now() }); for (const [k, x] of Object.entries(w)) setzeMeta(id, 'd_' + k, { w: x, ts: Date.now() }); }, 'Kunde angelegt', { zurueck: () => geh('kunden') }); geh('kunde', id);
};

/* ---------- Dokumente: verschlüsselt auf dem Gerät und im Abgleich ---------- */
export async function doksZeigen(id) {
  const l = A.je[id], e = $('#doks'); if (!l || !e || e.dataset.id !== id) return;
  const L = Object.entries(l.m).filter(([k, v]) => k.startsWith('dok_') && v).map(([k, v]) => ({ id: k.slice(4), ...v })).sort((a, b) => b.ts - a.ts);
  e.innerHTML = L.map((x) => `<div class="row sp" style="padding:7px 0;border-top:1px solid var(--ln)"><span style="overflow-wrap:anywhere">${esc(x.n)}<br><span class="mu sm">${gleicherTag(x.ts, Date.now()) ? 'heute' : fmt.dj(x.ts)}, ${Math.max(1, Math.round((+x.g || 0) / 1024)).toLocaleString(sprache.ort)} KB</span></span><span class="row g6">${knopf('', 'dokLaden', { icon: 'download', titel: `${x.n} laden`, art: 'k', d: { id, dok: x.id } })}${knopf('', 'dokWeg', { icon: 'trash-2', titel: `${x.n} löschen`, art: 'k', d: { id, dok: x.id } })}</span></div>`).join('');
}
wechsel.dokDazu = async (_, d, el) => {
  const F = [...el.files]; el.value = ''; if (A.uebung) return toast('Im Übungsmodus werden keine Dateien gespeichert.');
  for (const f of F) { if (f.size > 15e6) { toast(`${f.name} ist zu groß. Höchstens 15 MB.`); continue; } const id = await Sp.dokDazu(d.id, f); tu(() => setzeMeta(d.id, 'dok_' + id, { n: f.name.slice(0, 120), typ: f.type, g: f.size, ts: Date.now() }), 'Datei gespeichert'); }
};
akt.dokLaden = async (d) => {
  let f = await Sp.dokLesen(d.dok); if (!f) { const m = (A.je[d.id] || { m: {} }).m['dok_' + d.dok] || {}; f = await ausEigenem(d.dok, m); if (f) await Sp.dokDazu(d.id, f, d.dok); } if (!f) { if (!G.bereit('drive')) return toast('Die Datei liegt auf dem anderen Gerät. Verbinde zuerst Google.', [['Verbinden', () => G.anmelden()]], 8000); toast('Die Datei wird geholt.'); f = await Ab.dokHolen(d.dok); await Sp.dokDazu(d.id, f, d.dok); } laden(f.name, f);
};
akt.dokWeg = async (d) => { const x = A.je[d.id].m['dok_' + d.dok]; if (await frage('Datei löschen?', `„${x.n}“ kommt für 30 Tage in den Papierkorb.`, 'Löschen', { rot: true })) tu(() => ablegen('meta', M.metaId(d.id, 'dok_' + d.dok)), 'Datei gelöscht'); };
