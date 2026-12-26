/* „Als App installieren“: Chrome meldet mit beforeinstallprompt, dass es geht. Bis dahin, und in anderen Browsern, zeigt die App den Weg von Hand. */
import { INNEN, $, knopf, akt, dialog, schliessen, toast, zeichne } from './app.js';
let anfrage = null;
export const alsApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const UA = navigator.userAgent, IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), ANDROID = /Android/.test(UA), MAC = /Macintosh/.test(UA) && !IOS, FIREFOX = /Firefox|FxiOS/.test(UA), CHROM = /Chrome\/|Chromium\//.test(UA);
const liste = (L) => `<ol style="margin:0;padding-left:22px" class="col g8">${L.map((x) => `<li>${x}</li>`).join('')}</ol>`;
const DANACH = MAC ? 'Danach liegt der CRM Scraper bei deinen Programmen. Damit er im Dock bleibt: Rechtsklick auf das Symbol, Optionen, Im Dock behalten.' : ANDROID || IOS ? 'Danach liegt der CRM Scraper auf dem Startbildschirm.' : 'Danach findest du den CRM Scraper im Startmenü.';
function weg() {
  if (INNEN) return `<p>Chrome installiert nur Apps, die im Internet liegen. Du arbeitest gerade mit der App, die im Add-on steckt.</p>${liste(['Klick auf <b>Link einfügen</b>.', 'Füg den Link zu deiner App ein und klick auf <b>Speichern und öffnen</b>.', 'Klick in Chrome auf <b>Zulassen</b>. Danach kommt der Knopf zum Installieren.'])}<p class="mu sm">Die App unter dem Link hat einen eigenen Speicher. Hast du hier schon Kunden, nimm sie mit: Einstellungen, Sicherheit und Sicherung.</p>`;
  if (anfrage) return `<p>Der CRM Scraper bekommt ein eigenes Symbol und ein eigenes Fenster. Deine Kunden bleiben, wie sie sind.</p><p class="mu sm">${DANACH}</p>`;
  if (IOS) return liste(['Öffne diese Seite in <b>Safari</b>.', 'Tipp auf <b>Teilen</b>, das Viereck mit dem Pfeil nach oben.', 'Tipp auf <b>Zum Home-Bildschirm</b> und dann auf <b>Hinzufügen</b>.']);
  if (ANDROID && CHROM) return liste(['Tipp in Chrome oben rechts auf die drei Punkte.', 'Tipp auf <b>App installieren</b> oder <b>Zum Startbildschirm hinzufügen</b>.']);
  if (FIREFOX || !CHROM) return `<p>Öffne diese Seite in <b>Google Chrome</b> und klick dort noch einmal auf <b>Als App installieren</b>. Nur in Chrome läuft auch das Scrapen.</p>`;
  return `${liste(['Klick in Chrome oben rechts auf die <b>drei Punkte</b>.', 'Geh auf <b>Streamen, speichern und teilen</b>.', 'Klick auf <b>Seite als App installieren</b> und dann auf <b>Installieren</b>.'])}<p class="mu sm">${DANACH} Steht im Menü „In CRM Scraper öffnen“, ist die App schon installiert.</p>`;
}
const fuss = () => (INNEN ? knopf('Link einfügen', 'installLink', { art: 'f' }) : anfrage ? knopf('Jetzt installieren', 'installLos', { icon: 'download', art: 'f' }) : knopf('Verstanden', 'zu', { art: 'f' }));
export function installHilfe() { if (alsApp()) return; dialog({ titel: 'Als App installieren', html: `<div id="inst" class="col g14">${weg()}</div>`, fuss: fuss(), zu: () => setTimeout(zeichne) }); }
/* Chrome fragt selbst noch einmal nach. Eine Anfrage gilt nur für einen Klick. */
akt.installLos = async () => { const a = anfrage; if (!a) return installHilfe(); anfrage = null; schliessen(); await a.prompt(); };
akt.installieren = () => (anfrage && !INNEN ? akt.installLos() : installHilfe());
akt.installLink = () => { schliessen(); window.postMessage({ lcc: 'app', art: 'link' }, location.origin); };
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); anfrage = e; if ($('#inst')) installHilfe(); });
addEventListener('appinstalled', () => { anfrage = null; if ($('#inst')) schliessen(); toast(`Installiert. ${DANACH}`, [], 12000); });
