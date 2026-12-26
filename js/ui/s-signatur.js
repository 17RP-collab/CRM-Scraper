/* Einstellungen › Unterschrift in Mails: Text, Foto oder Logo, Vorschau */
import { fuellen } from '../kern/texte.js';
import * as Si from '../kern/signatur.js';
import { neueId } from '../kern/modell.js';
import { A, $, esc, I, knopf, chip, feld, wahl, akt, wechsel, tippen, setzeEinst, tu, zeichne, toast, kopieren } from './app.js';

/* Die erste Unterschrift liegt wie bisher in „signatur“ und „sigBild“, weitere in „signaturen“ als { id, name, t, bild } */
export const sigListe = () => [{ id: '', name: A.s.sigName || 'Meine Unterschrift', t: A.s.signatur, bild: A.s.sigBild }, ...(Array.isArray(A.s.signaturen) ? A.s.signaturen : []).filter((x) => x && typeof x.id === 'string' && x.id)];
const std = () => (sigListe().some((x) => x.id === A.s.sigStd) ? A.s.sigStd : ''), eine = (id) => sigListe().find((x) => x.id === (id ?? std())) || sigListe()[0];
/* Einstellungen mit der gewählten Unterschrift, ohne Angabe mit der üblichen */
export const sigS = (id) => { const x = eine(id); return { ...A.s, signatur: x.t || '', sigBild: x.bild || null }; };
const hier = () => (sigListe().some((x) => x.id === A.sigId) ? A.sigId : (A.sigId = std()));
const block = (s) => fuellen('{absender}', { nachrichten: [] }, s), offen = () => ({ ...sigS(hier()), ...(A.sigE || {}) });
const vorschau = () => { const s = offen(), b = Si.bildPruefen(s.sigBild), t = block(s); return t || b ? Si.mailHtml(t, t, b, b ? b.url : '', s.name) : '<p class="mu">Noch leer. Trag oben etwas ein oder klick auf „Aus meinen Angaben“.</p>'; };
export const sigStand = () => { const n = sigListe().length, x = eine(); return n > 1 ? `${n} Unterschriften` : x.bild ? 'Text und Foto' : x.t ? 'Text' : 'Dein Name und deine Firma'; };
export function signaturHtml() {
  const s = offen(), id = hier(), x = eine(id), b = Si.bildPruefen(x.bild), L = sigListe();
  return `<p>Steht von selbst unter jeder Mail, auch in Sequenzen. Die Signatur aus deinen Gmail-Einstellungen hängt Google hier nicht an.</p>
  <div class="chips">${L.map((y) => chip(y.name + (L.length > 1 && y.id === std() ? ' (Standard)' : ''), 'sigAuf', y.id === id, { id: y.id })).join('')}${L.length < 12 ? knopf('Neue Unterschrift', 'sigNeu', { icon: 'plus', art: 'k' }) : ''}</div>
  ${L.length > 1 ? `${feld('sg-n', 'Name, nur für dich', s.sigTitel ?? x.name, { d: { i: 'sig', k: 'sigTitel' } })}<div class="row wrap">${id === std() ? '' : knopf('Als Standard nehmen', 'sigStd', { icon: 'star', art: 'k' })}${id ? knopf('Unterschrift löschen', 'sigWeg', { icon: 'trash-2', art: 'k' }) : ''}</div>` : ''}
  ${feld('sg-w', 'Deine Website', s.website, { typ: 'url', ph: 'https://', d: { i: 'sig', k: 'website' } })}
  ${feld('sg-t', 'Text', s.signatur, { zeilen: 5, ph: Si.sigVorschlag(s) || 'Name, Firma, Telefon, Links', d: { i: 'sig', k: 'signatur' }, hilfe: 'Eine Angabe je Zeile. Links mit https:// kann man anklicken. Leer heißt: dein Name und deine Firma.' })}
  <div class="row wrap">${knopf('Aus meinen Angaben', 'sigVorschlag', { icon: 'sparkles' })}${knopf('Speichern', 'sigSpeichern', { art: 'f' })}</div>
  <h3>Foto oder Logo</h3><div class="row wrap"><label class="btn" style="cursor:pointer">${I('upload', 18)}${b ? 'Anderes Bild' : 'Bild auswählen'}<input type="file" class="sr" accept="image/png,image/jpeg" data-c="sigBild"></label>${b ? knopf('Bild entfernen', 'sigBildWeg', { icon: 'trash-2' }) : ''}</div>
  <p class="mu sm">PNG oder JPEG. Die App verkleinert das Bild und entfernt Angaben wie den Aufnahmeort. Es geht nur mit „Jetzt senden“ über Gmail mit. Entwürfe für Outlook oder Apple Mail und WhatsApp bekommen nur Text. Manche Mail-Programme zeigen Bilder erst nach einem Klick, der Text steht immer da.</p>
  <h3>Vorschau</h3><div class="card pad" id="sg-v" translate="no" style="overflow-wrap:anywhere">${vorschau()}</div><div class="row">${knopf('Für Outlook oder Apple Mail kopieren', 'sigKopie', { icon: 'copy', art: 'k' })}</div>`;
}
const zeig = () => { if ($('#sg-v')) $('#sg-v').innerHTML = vorschau(); };
tippen.sig = (v, d) => { A.sigE = { ...(A.sigE || {}), [d.k]: v }; zeig(); };
akt.sigVorschlag = () => { const v = Si.sigVorschlag(offen()); if (!v) return toast('Trag zuerst unter „Über dich“ deinen Namen ein.'); $('#sg-t').value = v; tippen.sig(v, { k: 'signatur' }); };
/* Mehrmals in einem Schritt: immer vom zuletzt gespeicherten Stand aus */
const aendere = (id, o) => { const r = A.S.einst.signaturen; setzeEinst('signaturen', ((r && !r.x && r.v) || []).map((x) => (x.id === id ? { ...x, ...o } : x))); };
akt.sigAuf = (d) => { if (A.sigE && $('#sg-t')) tu(merken, 'Unterschrift gespeichert'); A.sigId = d.id; A.sigE = null; zeichne(); };
akt.sigNeu = () => { const id = 'g_' + neueId(); tu(() => { merken(); setzeEinst('signaturen', [...((A.S.einst.signaturen || {}).v || []), { id, name: `Unterschrift ${sigListe().length + 1}`, t: Si.sigVorschlag(A.s), bild: null }]); A.sigId = id; }, 'Unterschrift angelegt'); };
akt.sigStd = () => tu(() => { merken(); setzeEinst('sigStd', hier()); }, 'Steht ab jetzt unter deinen Mails');
akt.sigWeg = () => { const id = hier(); tu(() => { A.sigE = null; setzeEinst('signaturen', A.s.signaturen.filter((x) => x.id !== id)); if (A.s.sigStd === id) setzeEinst('sigStd', ''); }, 'Unterschrift gelöscht'); };
function merken() {
  const w = $('#sg-w').value.trim(), t = $('#sg-t').value.trim().slice(0, 1000); if (w && !/^https:\/\/[^\s"'<>]+\.[^\s"'<>]+$/.test(w)) throw new Error('Der Link muss mit https:// anfangen.');
  const id = hier(), n = $('#sg-n') ? $('#sg-n').value.trim().slice(0, 40) : ''; A.sigE = null; if (w !== A.s.website) setzeEinst('website', w.slice(0, 300)); if (id) return aendere(id, { t, ...(n ? { name: n } : {}) }); if (t !== A.s.signatur) setzeEinst('signatur', t); if (n && n !== eine('').name) setzeEinst('sigName', n);
}
akt.sigSpeichern = () => tu(merken, 'Unterschrift gespeichert');
const bildSetzen = (x) => (hier() ? aendere(hier(), { bild: x }) : setzeEinst('sigBild', x)); akt.sigBildWeg = () => tu(() => bildSetzen(null), 'Bild entfernt');
/* Neu gezeichnet statt übernommen: So bleibt vom Original nur das sichtbare Bild übrig. */
async function verkleinern(f) {
  if (!Si.bildArt(new Uint8Array(await f.slice(0, 8).arrayBuffer()))) throw new Error('Das ist kein PNG oder JPEG. Fotos vom iPhone (HEIC) zuerst als JPEG sichern.'); if (f.size > 25e6) throw new Error('Dieses Bild ist zu groß. Nimm eins unter 25 MB.');
  let q; try { q = await createImageBitmap(f); } catch { throw new Error('Dieses Bild lässt sich nicht öffnen.'); }
  try {
    for (const k0 of [1, 0.75, 0.5]) {
      const k = Math.min(1, (280 * k0) / q.width, (220 * k0) / q.height), w = Math.max(1, Math.round(q.width * k)), h = Math.max(1, Math.round(q.height * k)); if (Math.max(w / h, h / w) > 20) throw new Error('Dieses Bild ist zu schmal. Nimm eins, das etwas quadratischer ist.');
      /* in Schritten halbieren, sonst werden feine Logos pixelig */
      let c = q, cw = q.width, ch = q.height; const male = (nw, nh) => { const x = document.createElement('canvas'); x.width = nw; x.height = nh; const g = x.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, cw, ch, 0, 0, nw, nh); c = x; cw = nw; ch = nh; };
      while (cw > w * 2 && ch > h * 2) male(Math.round(cw / 2), Math.round(ch / 2)); male(w, h);
      const p = c.getContext('2d').getImageData(0, 0, w, h).data; let klar = false; for (let i = 3; i < p.length; i += 4) if (p[i] < 250) { klar = true; break; }
      const x = { d: c.toDataURL(klar ? 'image/png' : 'image/jpeg', 0.88).split(',')[1], w, h }; if (Si.bildPruefen(x)) return x;
    }
  } finally { q.close(); } throw new Error('Dieses Bild ließ sich nicht klein genug machen.');
}
wechsel.sigBild = async (_, d, el) => { const f = el.files[0]; el.value = ''; if (!f) return; const x = await verkleinern(f); tu(() => { merken(); bildSetzen(x); }, 'Bild gespeichert'); };
akt.sigKopie = async () => {
  const s = offen(), t = block(s), b = Si.bildPruefen(s.sigBild); if (!t && !b) return toast('Deine Unterschrift ist noch leer.');
  try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([Si.mailHtml(t, t, b, b ? b.url : '', s.name)], { type: 'text/html' }), 'text/plain': new Blob([t], { type: 'text/plain' }) })]); toast('Kopiert. Füg sie in deinem Mail-Programm bei den Signaturen ein.', [], 7000); } catch { await kopieren(t, 'Nur der Text ist kopiert.'); }
};
/* Für das Mail-Fenster */
export const sigBild = (id) => Si.bildPruefen(sigS(id).sigBild);
export const sigBlock = (id) => block(sigS(id));
export const sigWahl = (id) => { const L = sigListe(); return L.length < 2 ? '' : wahl('n-sw', 'Unterschrift', L.map((x) => [x.id, x.name]), id ?? std(), { d: { c: 'nSig' } }); };
export const bildZeile = (gmail, id) => `<div id="n-bz">${!sigBild(id) ? '' : gmail ? `<label class="row g8"><input type="checkbox" id="n-sig" checked><span>Foto in der Unterschrift mitschicken (nur bei „Jetzt senden“)</span></label>` : '<p class="mu sm">Das Foto aus deiner Unterschrift geht nur beim Senden über Gmail mit. Im Entwurf steht der Text.</p>'}</div>`;
/* Teile der Mail mit Bild. Leer, wenn kein Bild gewünscht ist. */
export const mitBild = (text, id) => { const b = $('#n-sig') && $('#n-sig').checked ? sigBild(id) : null; return b ? { html: (cid) => Si.mailHtml(text, sigBlock(id), b, 'cid:' + cid, A.s.name), bild: b } : {}; };
