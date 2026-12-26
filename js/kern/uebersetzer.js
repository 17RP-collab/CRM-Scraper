/* Übersetzt fertige Texte der Oberfläche. D: deutscher Text zu englischem, ¤ steht für eingesetzte Namen und Zahlen. Was nicht im Wörterbuch steht, bleibt, wie es ist. */
const BUCHST = /\p{L}/gu, laenge = (t) => (t.match(BUCHST) || []).length, ZAHL = /^[\d.,:/+-]+$/;
/* „3 calls“ statt „3 Calls“, Eigennamen bleiben groß */
const klein = (w) => (/^[A-Z][a-z]/.test(w) && !/^(Google|Facebook|Instagram|WhatsApp|TikTok|YouTube|UGC)/.test(w) ? w[0].toLowerCase() + w.slice(1) : w);
export function uebersetzer(D) {
  const M = [], merk = new Map(), genau = (t) => (Object.hasOwn(D, t) ? D[t] : null);
  for (const k of Object.keys(D)) if (k.includes('¤')) { const c = k.split('¤'), n = laenge(c.join('')); if (n) M.push({ c, n, satz: /[.!?] /.test(k), z: D[k], schwach: n < 3 || (n < 4 && !/^\p{Lu}/u.test(k)), lang: c.reduce((a, b) => (b.length > a.length ? b : a), '') }); }
  M.sort((a, b) => b.n - a.n);
  /* Löcher von links nach rechts füllen, das letzte Stück muss am Ende stehen */
  const passt = (m, t) => {
    const { c } = m, ende = c[c.length - 1], L = []; if (!t.includes(m.lang) || !t.startsWith(c[0]) || !t.endsWith(ende) || t.length < c[0].length + ende.length) return null; let p = c[0].length; const bis = t.length - ende.length;
    for (let i = 1; i < c.length - 1; i++) { const q = c[i] ? t.indexOf(c[i], p) : p; if (q < 0 || q + c[i].length > bis) return null; L.push(t.slice(p, q)); p = q + c[i].length; }
    L.push(t.slice(p, bis)); return m.schwach && L.some((x) => !ZAHL.test(x) && !(L.length === 1 && c[0] && /^[\p{L}-]+$/u.test(x))) ? null : L;
  };
  const teile = (t, trenner, tief) => { const T = t.split(trenner); if (T.length < 2) return null; const N = T.map((x, i) => (i % 2 ? x : lauf(x, tief + 1))); return N.some((x, i) => x !== T[i]) ? N.join('') : null; };
  /* „Anlass: Name“ nur am ersten Doppelpunkt trennen */
  const vorne = (t, tief) => { const i = t.indexOf(': '); if (i < 0) return null; const r = `${lauf(t.slice(0, i), tief + 1)}: ${lauf(t.slice(i + 2), tief + 1)}`; return r === t ? null : r; };
  /* Aufzählungen: Teile mit eigenem Komma wieder zusammensetzen, das längste bekannte Stück gewinnt */
  const liste = (t, tief) => { const T = t.split(', '); if (T.length < 2 || T.length > 40) return null; const N = []; for (let i = 0; i < T.length;) { let j = Math.min(T.length, i + 4), w = null; for (; j > i + 1 && w === null; j--) w = genau(T.slice(i, j).join(', ')); if (w === null) { N.push(lauf(T[i], tief + 1)); i++; } else { N.push(w); i = j + 1; } } const r = N.join(', '); return r === t ? null : r; };
  const muster = (t, tief, satz) => { for (const m of M) { if (satz && !m.satz) continue; const L = passt(m, t); if (!L) continue; let i = 0; const X = L.map((x) => lauf(x, tief + 1)); return m.z.replace(/¤(\d?)/g, (_, n) => X[n ? +n - 1 : i++] ?? ''); } return null; };
  function rechne(t, tief) {
    const e = genau(t); if (e !== null) return e; if (tief > 12) return t;
    const gz = /^([\d.,]+)( .+)$/.exec(t); if (gz) { const w = genau(gz[2].trim()); if (w !== null) return `${gz[1]} ${klein(w)}`; }
    /* Mehrere Sätze: erst Muster, die selbst mehrere Sätze haben, dann Satz für Satz */
    const mehr = /[.!?] /.test(t), dp = t.indexOf(': '); if (dp > 0) { const a = genau(t.slice(0, dp)), b = a !== null && genau(t.slice(dp + 2)); if (a !== null && b !== null) return `${a}: ${b}`; }
    if (mehr) { const r = muster(t, tief, true) ?? teile(t, /((?<=[.!?])\s+)/, tief); if (r !== null) return r; }
    const mu = muster(t, tief, false); if (mu !== null) return mu;
    const k = t[0].toUpperCase() + t.slice(1); if (k !== t) { const g = genau(k); if (g !== null) return g[0].toLowerCase() + g.slice(1); }
    const s = teile(t, /(\n+)/, tief) ?? teile(t, /((?<=[.!?])\s+)/, tief); if (s !== null) return s;
    const z = /^(.+)([.!?:])$/s.exec(t); if (z) { const g = lauf(z[1], tief + 1); if (g !== z[1]) return g + z[2]; }
    return vorne(t, tief) ?? liste(t, tief) ?? teile(t, /( · )/, tief) ?? teile(t, /( \([^)]*\))/, tief) ?? teile(t, /(^[\d.,]+ )/, tief) ?? t;
  }
  function lauf(t, tief = 0) {
    const s = t.trim(); if (!s || !/\p{L}/u.test(s)) return t; let r = merk.get(s);
    if (r === undefined) { r = rechne(s.replace(/[ \t]+/g, ' '), tief); r = r.replace(/\b(\d{1,2})(:\d\d)? Uhr\b/g, (_, h, m) => h + (m || ':00')); if (merk.size > 5000) merk.clear(); merk.set(s, r); }
    return r === s ? t : t.slice(0, t.indexOf(s)) + r + t.slice(t.indexOf(s) + s.length);
  }
  return lauf;
}
