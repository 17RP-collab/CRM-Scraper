/* Offline: alle App-Dateien liegen im Zwischenspeicher. Kundendaten nie. */
const STAND = 'lcc-ff49885c8d';
const DATEIEN = ["./","app.css","fonts/figtree.woff2","icons/icon-192.png","icons/icon-512.png","icons/icon.svg","icons/maskable-512.png","js/abgleich.js","js/antworten.js","js/google.js","js/icons.js","js/kern/ads.js","js/kern/antwort.js","js/kern/beleg.js","js/kern/check.js","js/kern/csvein.js","js/kern/datei.js","js/kern/formular.js","js/kern/kontakt.js","js/kern/mailbau.js","js/kern/modell.js","js/kern/pdf.js","js/kern/presets.js","js/kern/signatur.js","js/kern/statistik.js","js/kern/suche.js","js/kern/team.js","js/kern/text.js","js/kern/texte-en.js","js/kern/texte.js","js/kern/treffer.js","js/kern/uebersetzer.js","js/kern/ugc.js","js/kern/umkreis.js","js/kern/xlsx.js","js/kern/zeit.js","js/krypto.js","js/lib/leaflet/leaflet.css","js/lib/leaflet/leaflet.js","js/lib/qrcode.js","js/main.js","js/ordner.js","js/scraper.js","js/speicher.js","js/sprache-en.js","js/sprache.js","js/team.js","js/uebung.js","js/ui/aktionen.js","js/ui/app.js","js/ui/installieren.js","js/ui/karte.js","js/ui/s-ads.js","js/ui/s-anrufen.js","js/ui/s-anschreiben.js","js/ui/s-auswertung.js","js/ui/s-belege.js","js/ui/s-einstellungen.js","js/ui/s-formular.js","js/ui/s-heute.js","js/ui/s-ideen.js","js/ui/s-import.js","js/ui/s-kunde.js","js/ui/s-kunden.js","js/ui/s-pipeline.js","js/ui/s-scrapen.js","js/ui/s-signatur.js","js/ui/s-team.js","js/ui/s-termine.js","js/ui/s-vorlagen.js","manifest.webmanifest"];
self.addEventListener('install', (e) => e.waitUntil(caches.open(STAND).then((c) => c.addAll(DATEIEN.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
/* Nur eigene Speicher löschen. Unter derselben Adresse können andere Apps laufen. */
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('lcc-') && x !== STAND).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  e.respondWith((async () => {
    const c = await caches.open(STAND), key = e.request.mode === 'navigate' ? './' : e.request, da = await c.match(key, { ignoreSearch: true });
    /* erst Netz mit kurzer Wartezeit, damit Updates sofort da sind, sonst der gespeicherte Stand */
    try { const r = await Promise.race([fetch(e.request, { cache: 'no-cache' }), new Promise((_, no) => setTimeout(() => no(new Error('langsam')), da ? 2500 : 20000))]); if (r.ok) c.put(key, r.clone()); return r.ok || !da ? r : da; } catch (x) { if (da) return da; throw x; }
  })());
});
