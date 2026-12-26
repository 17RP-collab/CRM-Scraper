/* Englische Oberfläche. Die App zeichnet deutsch, dieser Teil tauscht den sichtbaren Text aus, bevor der Browser ihn zeigt. Eingaben, Kundennamen und Notizen (translate="no") bleiben unberührt. */
import { zeitSprache, sprache } from './kern/zeit.js';
import { uebersetzer } from './kern/uebersetzer.js';
let lauf = null; const fertig = new WeakMap(), ATTR = ['placeholder', 'title', 'aria-label', 'label'], ZU = '[translate=no],.nm,textarea,script,style';
/* Einzelner Text, zum Beispiel für Erinnerungen oder Kopien */
export const ue = (t) => (lauf && t ? lauf(String(t)) : t);
const text = (n) => { const a = n.nodeValue; if (fertig.get(n) === a || !n.parentElement || n.parentElement.closest(ZU)) return; const b = lauf(a); fertig.set(n, b); if (b !== a) n.nodeValue = b; };
const attr = (e) => { if (e.closest('[translate=no]')) return; const m = fertig.get(e) || {}; for (const k of ATTR) { const a = e.getAttribute(k); if (!a || m[k] === a) continue; const b = lauf(a); m[k] = b; if (b !== a) e.setAttribute(k, b); } fertig.set(e, m); };
export function uebersetze(wurzel) {
  if (!lauf || !wurzel) return; if (wurzel.nodeType === 3) return text(wurzel); if (wurzel.nodeType !== 1) return; attr(wurzel);
  const w = document.createTreeWalker(wurzel, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? text(n) : attr(n);
}
export async function spracheLaden(en) {
  zeitSprache(en); document.documentElement.lang = sprache.en ? 'en' : 'de'; if (!en || lauf) return;
  lauf = uebersetzer((await import('./sprache-en.js')).default); uebersetze(document.documentElement);
  new MutationObserver((L) => { for (const r of L) { if (r.type === 'characterData') text(r.target); else if (r.type === 'attributes') attr(r.target); else r.addedNodes.forEach(uebersetze); } }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
}
