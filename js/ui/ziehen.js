/* Ziehen mit Maus und Finger. Mit dem Finger: kurz gedrückt halten, damit Wischen weiter blättert. An einem Griff geht es sofort.
 * o: griff (was man anfasst), stueck (was mitgeht), ziel (wo es hin kann), sofort, quer (Einfügen links oder rechts statt drüber oder drunter), rolle (was mitrollt),
 *    zeige(ziel, vorher, an) markiert, fertig(stueck, ziel, vorher) */
export function ziehbar(w, o) {
  w.addEventListener('dragstart', (e) => { if (e.target.closest && e.target.closest(o.stueck)) e.preventDefault(); });
  w.addEventListener('pointerdown', (e) => {
    const g = e.isPrimary && !e.button && e.target.closest(o.griff); if (!g || !w.contains(g) || (e.target.closest('button,input,select,textarea') && !e.target.closest('.griff'))) return; const s = g.closest(o.stueck), finger = e.pointerType !== 'mouse'; if (!s) return;
    let x = e.clientX, y = e.clientY, an = false, geist = null, uhr = 0, bild = 0, ziel = null, vorher = false; const x0 = x, y0 = y, r = s.getBoundingClientRect(), dx = x0 - r.left, dy = y0 - r.top, rolle = o.rolle ? o.rolle() : null, seite = s.closest('main,.di'), AB = new AbortController(), h = (t, f, c = {}) => addEventListener(t, f, { signal: AB.signal, ...c });
    const zeig = (an_) => { if (ziel) o.zeige(ziel, vorher, an_); };
    const suche = () => { zeig(false); const u = document.elementFromPoint(x, y); ziel = u && u.closest(o.ziel); if (ziel && !w.contains(ziel)) ziel = null; if (ziel) { const z = ziel.getBoundingClientRect(); vorher = o.quer ? x < z.left + z.width / 2 : y < z.top + z.height / 2; } zeig(true); };
    const rand = (p, a, b) => (p < a + 56 ? -Math.min(16, (a + 56 - p) / 4) : p > b - 56 ? Math.min(16, (p - b + 56) / 4) : 0);
    const lauf = () => { if (!an) return; geist.style.transform = `translate(${x - dx}px,${y - dy}px)`; if (rolle) { const z = rolle.getBoundingClientRect(); rolle.scrollLeft += rand(x, Math.max(0, z.left), Math.min(innerWidth, z.right)); } if (seite) { const z = seite.getBoundingClientRect(); seite.scrollTop += rand(y, Math.max(0, z.top), Math.min(innerHeight, z.bottom)); } suche(); bild = requestAnimationFrame(lauf); };
    const los = () => { if (an) return; an = true; clearTimeout(uhr); geist = s.cloneNode(true); for (const n of [geist, ...geist.querySelectorAll('[id]')]) n.removeAttribute('id'); geist.classList.add('geist'); geist.style.width = r.width + 'px'; geist.style.maxHeight = '60vh'; geist.style.overflow = 'hidden'; geist.setAttribute('aria-hidden', 'true'); (s.closest('dialog') || document.body).append(geist); s.classList.add('gezogen'); document.documentElement.classList.add('zieht'); if (rolle) rolle.style.scrollSnapType = 'none'; if (finger && navigator.vibrate) navigator.vibrate(15); lauf(); };
    const ende = (gilt) => {
      clearTimeout(uhr); cancelAnimationFrame(bild); AB.abort(); if (!an) return; if (gilt) suche(); zeig(false); an = false; geist.remove(); s.classList.remove('gezogen'); document.documentElement.classList.remove('zieht'); if (rolle) rolle.style.scrollSnapType = '';
      /* der Klick nach dem Loslassen öffnet nichts */ const kein = (k) => { k.preventDefault(); k.stopPropagation(); }; addEventListener('click', kein, { capture: true, once: true }); setTimeout(() => removeEventListener('click', kein, { capture: true }), 60); if (gilt && ziel) o.fertig(s, ziel, vorher);
    };
    h('pointermove', (m) => { if (m.pointerId !== e.pointerId) return; x = m.clientX; y = m.clientY; if (an) return; const weit = Math.hypot(x - x0, y - y0); if (finger && !o.sofort) { if (weit > 10) ende(false); } else if (weit > 5) los(); });
    h('pointerup', (m) => { if (m.pointerId === e.pointerId) ende(true); }); h('pointercancel', (m) => { if (m.pointerId === e.pointerId) ende(false); }); h('blur', () => ende(false));
    h('touchmove', (m) => { if (an && m.cancelable) m.preventDefault(); }, { passive: false }); h('contextmenu', (m) => { if (finger) m.preventDefault(); }); h('keydown', (m) => { if (an && m.key === 'Escape') { m.preventDefault(); m.stopPropagation(); ende(false); } }, { capture: true });
    if (finger && !o.sofort) uhr = setTimeout(los, 320);
  });
}
