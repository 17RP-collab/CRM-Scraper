/* Handy verbinden: Der QR-Code gilt einmal und höchstens 15 Minuten. Er enthält nicht den Schlüssel der Daten, nur den Weg zu ihm. */
import * as Sp from '../speicher.js';
import * as Ab from '../abgleich.js';
import * as G from '../google.js';
import qrcode from '../lib/qrcode.js';
import { scannen } from './scanner.js';
import { alsApp } from './installieren.js';
import { trefferSichern } from '../scraper.js';
import { uebungAus } from './s-einstellungen.js';
import { A, INNEN, $, esc, I, knopf, feld, akt, zeichne, dialog, schliessen, toast, sichernJetzt, haken, mehrz } from './app.js';
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const istHandy = () => Ab.geraet().art === 'handy';
export const koppelTitel = () => (istHandy() ? 'QR-Code scannen' : 'Handy verbinden');
const qrBild = (text) => { const q = qrcode(0, 'M'); q.addData(text); q.make(); return `<div class="qr">${q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div>`; };
const fertig = async () => { for (let i = 0; A.sync && i < 200; i++) await new Promise((r) => setTimeout(r, 100)); await haken.abgleichen(); };

/* ---------- Am Computer: Code zeigen ---------- */
let lauf = 0;
akt.handyVerbinden = async () => {
  if (A.uebung) return toast('Beende zuerst den Übungsmodus.'); if (istHandy()) return akt.koppelnDialog(); const k = G.konf();
  if (INNEN) return dialog({ titel: 'Handy verbinden', html: '<p>Diese App läuft im Add-on, nur in diesem Chrome. Für das Handy öffnest du die App über ihre Internet-Adresse. Wie du sie hochlädst, steht in der Anleitung, Abschnitt 7.</p>', fuss: knopf('Fertig', 'zu', { art: 'f' }) });
  if (!k.id) return dialog({ titel: 'Handy verbinden', html: `<p>Der Abgleich läuft verschlüsselt über dein eigenes Google Drive. Dafür braucht die App einmal deine Google Client-ID. Wie du sie anlegst, steht in der Anleitung, Abschnitt 7.</p>${feld('hv-id', 'Google Client-ID', '', { ph: '…apps.googleusercontent.com' })}`, fuss: knopf('Weiter', 'handyId', { art: 'f' }) });
  if (!k.drive || !G.bereit('drive')) return dialog({ titel: 'Handy verbinden', html: '<p>Melde dich zuerst mit deinem Google-Konto an. Danach erscheint der QR-Code von selbst.</p><p class="mu">Deine Kundendaten gehen verschlüsselt an dein Google Drive, in einen Ordner, den nur diese App lesen kann. Den Schlüssel haben nur deine Geräte.</p>', fuss: knopf('Mit Google verbinden', 'handyGoogle', { art: 'f', icon: 'refresh-cw' }) });
  return codeZeigen();
};
akt.handyId = () => { const id = $('#hv-id').value.trim(); if (!Ab.idOk(id)) throw new Error('Die Client-ID endet auf .apps.googleusercontent.com.'); Sp.lokal.set('google', { ...G.konf(), id }); Sp.lokal.set('gHinweis', null); return akt.handyVerbinden(); };
akt.handyGoogle = async () => { Sp.lokal.set('google', { ...G.konf(), drive: true }); await sichernJetzt(); await trefferSichern(); sessionStorage.setItem('lcc.koppelZeigen', '1'); sessionStorage.setItem('lcc.weg', '#/einstellungen'); G.anmelden(); };
async function codeZeigen() {
  const ich = ++lauf, da = () => ich === lauf; let id = ''; const weg = () => { const x = id; id = ''; if (x) G.entfernen(x).catch(() => {}); }, zu = () => { lauf++; weg(); };
  const sag = (html, fuss) => dialog({ titel: 'Handy verbinden', html, fuss, zu }), nochmal = (t) => { weg(); sag(`<p>${esc(t)}</p>`, knopf('Neuen Code zeigen', 'handyVerbinden', { art: 'f', icon: 'qr-code' })); };
  sag('<p>Deine Kunden werden verschlüsselt abgelegt. Gleich erscheint der Code.</p>', '');
  try {
    const vor = Date.now(); A.geaendert = true; await fertig(); if (!da()) return; if ((Sp.lokal.get('driveTs') || 0) < vor) return nochmal('Der Abgleich mit Google hat nicht geklappt. Prüfe das Internet und versuch es noch einmal.');
    const c = await Ab.einmalAn(); id = c.id; if (!da()) return weg();
    sag(`<ol class="schritte"><li>Öffne die Kamera am Handy und halte sie auf den Code.</li><li>Tippe auf den Link und dann auf „Mit Google verbinden“.</li><li>Wähle dasselbe Google-Konto wie hier.</li></ol>${qrBild(`${location.origin}${location.pathname}#koppeln=${c.code}`)}<p class="mu sm">App schon auf dem Handy? Dann dort auf „QR-Code scannen“ tippen. Am iPhone geht es für die App auf dem Home-Bildschirm nur so.</p><p class="mu sm">Der Code gilt einmal und 15 Minuten. Er enthält keine Kundendaten.</p>`, knopf('Code kopieren', 'kopie', { icon: 'copy', d: { t: c.code } }) + knopf('Abbrechen', 'zu'));
    const bis = Date.now() + Ab.KOPPEL_MS; let aussetzer = 0;
    while (da()) {
      await new Promise((r) => setTimeout(r, 3000)); if (!da()) return; if (Date.now() > bis) return nochmal('Der Code ist abgelaufen.');
      let offen; try { offen = await Ab.einmalOffen(id); aussetzer = 0; } catch (e) { if (e.code === 'login' || ++aussetzer > 5) throw e; continue; }
      if (!offen && da()) { id = ''; sag(`<p class="row g8 gut">${I('circle-check', 20)}<b>Das Handy ist verbunden.</b></p><p>Beide Geräte gleichen sich ab jetzt von selbst ab, immer wenn die App offen ist.</p>`, knopf('Fertig', 'zu', { art: 'f' })); setTimeout(() => haken.abgleichen(), 15000); return; }
    }
  } catch (e) { if (da()) nochmal(e.message); else weg(); }
}

/* ---------- Am Handy: Code scannen ---------- */
const iosHinweis = () => (IOS && !alsApp() ? '<p class="mu">Nutzt du die App vom Home-Bildschirm? Dann öffne sie dort und tippe auf „QR-Code scannen“. Safari und die App haben am iPhone getrennte Speicher.</p>' : '');
akt.koppelnDialog = () => {
  let einmal = false; try { einmal = !!A.koppelCode && !!Ab.codeLesen(A.koppelCode).e; } catch { /* Feld zeigen */ }
  if (einmal) return dialog({ titel: 'Mit dem Computer verbinden', html: `<p>Wähle bei Google dasselbe Konto wie am Computer. Danach kommen deine Kunden von selbst auf dieses Gerät.</p>${iosHinweis()}`, fuss: knopf('Abbrechen', 'zu') + knopf('Mit Google verbinden', 'koppelnJetzt', { art: 'f', icon: 'refresh-cw' }) });
  return dialog({ titel: 'Mit dem Computer verbinden', html: `<p>Öffne am Computer den CRM Scraper und klicke auf „Handy verbinden“. Scanne dann den Code.</p>${knopf('QR-Code scannen', 'koppelnScan', { art: 'f', icon: 'qr-code' })}${feld('kc', 'Oder den Code hier einfügen', A.koppelCode || '', { zeilen: 3 })}`, fuss: knopf('Koppeln', 'koppelnJetzt') });
};
akt.koppelnScan = () => {
  let aus = () => {}; dialog({ titel: 'QR-Code scannen', html: '<video class="kamera" playsinline muted></video><p class="mu" id="ks" role="status">Halte die Kamera auf den Code am Computer. Das Bild bleibt auf diesem Gerät.</p>', fuss: knopf('Code von Hand einfügen', 'koppelnDialog'), zu: () => aus() });
  const sag = (t) => { const p = $('#ks'); if (p) p.textContent = t; };
  aus = scannen($('#dlg video'), (t) => { if (!/(^|#)koppeln=/.test(t)) { sag('Das ist ein anderer Code. Scanne den Code aus „Handy verbinden“.'); return false; } try { Ab.codeLesen(t); } catch (e) { sag(e.message); return false; } A.koppelCode = t.replace(/^.*koppeln=/, ''); setTimeout(akt.koppelnDialog); return true; }, (t) => { const v = $('#dlg video.kamera'); if (v) v.remove(); sag(t); });
};
akt.koppelnJetzt = async () => {
  const roh = $('#kc') ? $('#kc').value : A.koppelCode, j = Ab.codeLesen(roh); if (A.uebung) uebungAus(); A.koppelCode = ''; const alt = G.konf().id;
  if (j.c && alt && alt !== j.c) { G.abmelden(); Sp.lokal.set('gHinweis', null); }
  if (j.e) {
    await Sp.geheim.set('koppeln', { n: j.n, e: j.e, ts: Date.now() }); Sp.lokal.set('google', { ...G.konf(), id: j.c, drive: true });
    if (G.bereit('drive')) return koppelWeiter(); await sichernJetzt(); sessionStorage.setItem('lcc.weg', '#/einstellungen'); return void G.anmelden(false, true);
  }
  await Ab.koppeln(roh); schliessen(); A.geaendert = true; zeichne(); if (!G.konf().id) return toast('Gekoppelt');
  dialog({ titel: 'Gekoppelt', html: `<p>Jetzt noch mit Google verbinden, dann kommen deine Kunden auf dieses Gerät.</p>${pinRat()}`, fuss: knopf('Später', 'zu') + knopf('Mit Google verbinden', 'gVerbinden', { art: 'f', icon: 'refresh-cw' }) });
};
const pinRat = () => (Sp.lokal.get('pin') ? '' : '<p class="mu">Leg danach unter „Sicherheit und Sicherung“ eine PIN fest.</p>');
akt.koppelnGoogle = () => void G.anmelden(false, true);
akt.koppelnAbbruch = async () => { await Sp.geheim.set('koppeln', null); schliessen(); };
/* Nach der Rückkehr von Google: Schlüssel holen und abgleichen. true = es war eine Kopplung offen */
export async function koppelWeiter() {
  const j = await Sp.geheim.get('koppeln').catch(() => null); if (!j) return false; const titel = 'Mit dem Computer verbinden', ende = () => Sp.geheim.set('koppeln', null);
  if (!(Date.now() - j.ts < Ab.KOPPEL_MS)) { await ende(); return false; }
  const google = (t) => dialog({ titel, html: `<p>${esc(t)}</p>`, fuss: knopf('Abbrechen', 'koppelnAbbruch') + knopf('Mit Google verbinden', 'koppelnGoogle', { art: 'f', icon: 'refresh-cw' }) });
  if (!G.bereit('drive')) { google(A.meldung || 'Es fehlt noch die Anmeldung bei Google.'); return true; }
  dialog({ titel, html: '<p>Deine Kunden werden geholt. Lass die App so lange offen.</p>' });
  try { await Ab.einmalHolen(j); } catch (e) { if (['netz', 'login'].includes(e.code)) { google(e.message); return true; } await ende(); if (e.code === 'konto') { G.abmelden(); Sp.lokal.set('gHinweis', null); } dialog({ titel, html: `<p>${esc(e.message)}</p>`, fuss: knopf('Abbrechen', 'zu') + knopf('Noch einmal scannen', 'koppelnScan', { art: 'f', icon: 'qr-code' }) }); return true; }
  await ende(); const vor = Date.now(); A.geaendert = true; await fertig(); const n = Object.values(A.S.kunden).filter((x) => !x.x).length, ok = (Sp.lokal.get('driveTs') || 0) >= vor;
  dialog({ titel: 'Verbunden', html: ok ? `<p class="row g8 gut">${I('circle-check', 20)}<b>${mehrz(n, 'Kunde ist', 'Kunden sind')} auf diesem Gerät.</b></p><p>Ab jetzt gleichen sich beide Geräte von selbst ab, immer wenn die App offen ist.</p>${pinRat()}` : '<p>Die Geräte sind verbunden. Der erste Abgleich hat noch nicht geklappt, die App versucht es von selbst weiter.</p>', fuss: knopf('Fertig', 'zu', { art: 'f' }), zu: () => zeichne() }); return true;
}
/* Beim Start. true = kein eigener Abgleich nötig */
export async function koppelStart() { const z = sessionStorage.getItem('lcc.koppelZeigen'); sessionStorage.removeItem('lcc.koppelZeigen'); if (z && !A.meldung && G.bereit('drive')) { akt.handyVerbinden(); return true; } return koppelWeiter(); }

/* ---------- Dauerhafter Code: ohne Google und für alte Sicherungen ---------- */
akt.koppelnZeigen = async () => { if (A.uebung) return toast('Beende zuerst den Übungsmodus.'); const c = await Ab.koppelCode(); dialog({ titel: 'Dauerhafter Code', html: `<p>Diesen Code brauchst du zum Öffnen deiner Sicherungen und zum Koppeln ohne Google. Er läuft nicht ab. Zeig ihn niemandem und schick ihn nicht per Mail oder Messenger.</p>${qrBild(`koppeln=${c}`)}<p class="mu sm">Lesbar nur in der App am Handy, über „QR-Code scannen“.</p>${feld('kd', 'Code', c)}`, fuss: knopf('Code kopieren', 'kopie', { icon: 'copy', d: { t: c } }) + knopf('Fertig', 'zu', { art: 'f' }) }); };
