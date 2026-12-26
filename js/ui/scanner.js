/* QR-Code mit der Kamera lesen. Das Bild bleibt auf dem Gerät. Chrome am Handy liest selbst, auf dem iPhone hilft jsQR. */
const MELDUNG = { NotAllowedError: 'Die Kamera ist gesperrt. Erlaube sie in den Einstellungen für diese App oder füge den Code von Hand ein.', NotFoundError: 'Dieses Gerät hat keine Kamera. Füge den Code von Hand ein.', NotReadableError: 'Die Kamera wird gerade von einer anderen App benutzt.' };
async function leser() {
  try { if ('BarcodeDetector' in self && (await BarcodeDetector.getSupportedFormats()).includes('qr_code')) { const d = new BarcodeDetector({ formats: ['qr_code'] }); return async (v) => (await d.detect(v)).map((x) => x.rawValue)[0]; } } catch { /* dann mit jsQR */ }
  const jsQR = (await import('../lib/jsqr.js')).default, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  return async (v) => { const f = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight)), w = c.width = Math.round(v.videoWidth * f), h = c.height = Math.round(v.videoHeight * f); x.drawImage(v, 0, 0, w, h); const r = jsQR(x.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' }); return r && r.data; };
}
/* gefunden(text) gibt true zurück, wenn der Code passt. Rückgabe: Funktion zum Ausschalten der Kamera */
export function scannen(video, gefunden, fehler) {
  let aus = false, strom = null; const ende = () => { aus = true; if (strom) for (const t of strom.getTracks()) t.stop(); strom = null; video.srcObject = null; };
  (async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Dieser Browser gibt die Kamera nicht frei. Füge den Code von Hand ein.');
    const [s, lies] = await Promise.all([navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } }), leser()]); strom = s; if (aus) return ende();
    video.srcObject = s; await video.play().catch(() => {});
    while (!aus && video.isConnected) { if (video.videoWidth) { const t = await lies(video).catch(() => ''); if (t && !aus && gefunden(t)) return ende(); } await new Promise((r) => setTimeout(r, 180)); } ende();
  })().catch((e) => { const war = aus; ende(); if (!war) fehler(MELDUNG[e.name] || e.message); });
  return ende;
}
