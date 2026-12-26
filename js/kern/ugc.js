/* Für Video- und UGC-Angebote: Welche Firma braucht am ehesten neue Videos, was läuft bei ihr gerade, und welche Ideen passen? Nur aus vorhandenen Daten, ohne KI und ohne Netz. */
import { adsOffen } from './ads.js';
import { WAREN, adsDomain } from './check.js';
import { falte } from './text.js';
import { IDEEN_EN, WAREN_EN } from './texte-en.js';
const TAG = 864e5, tage = (ts, now) => (ts ? Math.max(0, Math.floor((now - ts) / TAG)) : 0);
export const ARTEN = { video: 'Video', bild: 'Bild', karussell: 'Karussell' };
/* So viele Tage läuft die Anzeige, die am längsten läuft */
export const laengste = (a, now = Date.now()) => (a && a.status === 'ja' ? Math.max(0, ...a.liste.map((x) => tage(x.start, now))) : 0);
export function auswertung(a, now = Date.now()) {
  if (!a || a.status !== 'ja') return null; const z = (k) => a.liste.filter((x) => x.art === k).length, s = a.liste.filter((x) => x.start), frisch = s.length ? Math.min(...s.map((x) => tage(x.start, now))) : 0;
  const o = { n: a.n, video: z('video'), bild: z('bild'), karussell: z('karussell'), lang: laengste(a, now), frisch, mitStart: s.length }; o.bekannt = o.video + o.bild + o.karussell; o.ohneVideo = o.bekannt > 0 && !o.video && o.bekannt === a.liste.length; return o;
}
/* Sätze für die Akte */
export function befund(a, now = Date.now()) {
  const o = auswertung(a, now); if (!o) return []; const L = [`${o.n} ${o.n === 1 ? 'Anzeige läuft' : 'Anzeigen laufen'} gerade.`]; if (o.bekannt) L.push(['video', 'bild', 'karussell'].filter((k) => o[k]).map((k) => `${o[k]} ${o[k] === 1 ? ARTEN[k] : { video: 'Videos', bild: 'Bilder', karussell: 'Karussells' }[k]}`).join(', ') + (o.n > o.bekannt ? ` bei den ${o.bekannt} gelesenen` : '') + '.');
  if (o.ohneVideo) L.push('Kein einziges Video dabei. Das ist dein Einstieg.'); if (o.lang >= 30) L.push(`Die älteste Anzeige läuft seit ${o.lang} Tagen. Sie lohnt sich vermutlich, nutzt sich aber mit der Zeit ab.`); if (o.mitStart && o.frisch <= 7) L.push('In den letzten 7 Tagen kam eine neue Anzeige dazu, das Thema ist also gerade aktuell.'); return L;
}
/* UGC-Score von 0 bis 100: Werbebudget da, wenig eigene Videos, viele zufriedene Kunden */
export function ugcScore(x) {
  const g = []; let p = 5; const plus = (n, t) => { p += n; g.push(t); }, soz = { ...((x.www && x.www.social) || {}), ...(x.social || {}), ...((x.k && x.k.social) || {}) }, o = auswertung(x.ads), pr = x.pruef || (x.www || {}).pruef || {}, gelesen = !!(x.www || x.pruef || !x.web), mail = x.www ? x.www.mail[0] : x.mail;
  if (o) { plus(30, 'Schaltet Facebook-Ads, hat also Werbebudget'); if (o.n >= 3) plus(8, `${o.n} Anzeigen gleichzeitig`); if (o.ohneVideo) plus(14, 'Wirbt nur mit Bildern, ohne Video'); if (o.lang >= 30) plus(7, `Dieselbe Anzeige seit ${o.lang} Tagen`); }
  if (x.gads && x.gads.status === 'ja') plus(4, 'Schaltet Google-Ads');
  if (gelesen) { if (!soz.instagram && !(x.f && x.f.instagram)) plus(9, 'Kein Instagram gefunden'); if (!soz.tiktok) plus(6, 'Kein TikTok gefunden'); }
  if (x.bewertungen >= 200) plus(13, `${x.bewertungen.toLocaleString('de-DE')} Bewertungen, also viele Kunden`); else if (x.bewertungen >= 50) plus(8, `${x.bewertungen} Bewertungen`); if (x.sterne >= 4.4 && x.bewertungen >= 20) plus(4, 'Gut bewertet');
  if (pr.shop) plus(9, 'Hat einen Online-Shop'); else if (pr.ware && pr.ware.length) plus(4, 'Verkauft Produkte'); if (mail) plus(5, 'E-Mail vorhanden'); if (x.ads && !adsOffen(x.ads) && !o) g.push('Keine Facebook-Ads gefunden');
  return { punkte: x.zu === true ? 0 : Math.min(100, p), gruende: x.zu === true ? ['Dauerhaft geschlossen'] : g };
}
/* ---------- Video-Ideen ---------- */
const FELDER = [
  ['draussen', /outdoor|camping|trekking|wander|berg|kletter|zelt|survival|army|jagd|angel|messer/], ['mode', /mode|kleid|schuh|fashion|boutique|bekleidung|schmuck|juwel/], ['essen', /restaurant|cafe|bar\b|catering|baecker|imbiss|pizz|konditor|\beis|metzger|gastro/], ['schoen', /friseur|kosmetik|nagel|barber|beauty|massage|tattoo|haut/], ['fit', /fitness|yoga|trainer|sport|tanz|physio/],
  ['bau', /elektrik|sanitaer|dach|maler|tischler|handwerk|bau|garten|kueche|solar|heizung|raum/], ['auto', /auto|kfz|reifen|fahrrad|bike|motorrad|fahrschule/], ['wohnen', /immobil|makler|hotel|pension|ferien|moebel|einricht/], ['praxis', /zahn|arzt|praxis|apotheke|heil|pflege|optik|hoer/],
];
const IDEEN = {
  draussen: [['{ware} im echten Einsatz', 'Ein Tag draußen, {ware} bei Wind und Regen. Erste Sekunde: „Das hat mich heute gerettet.“'], ['Drei Dinge in meinem Rucksack', '{ware} von {firma} kommt an Platz eins. Schnelle Schnitte, jedes Teil in zwei Sekunden.'], ['Ausgepackt und sofort getestet', 'Karton auf, raus vor die Tür, erster Eindruck ohne Drehbuch.']],
  mode: [['Ein Teil, drei Looks', '{ware} von {firma} für Arbeit, Stadt und Abend, je zwei Sekunden.'], ['Ehrliche Anprobe', 'Vor dem Spiegel: Passform, Stoff, Größe. Zum Schluss: „Behalte ich.“'], ['Bestellt gegen bekommen', 'Erst das Bild aus dem Shop, dann das echte Teil am Körper.']],
  essen: [['Der erste Bissen', 'Nahaufnahme vom beliebtesten Gericht, dann die echte Reaktion am Tisch.'], ['Hinter der Theke', 'So entsteht das Gericht bei {firma}, in 20 Sekunden vom Schneiden bis zum Teller.'], ['Ich teste das bestbewertete Lokal in {ort}', 'Bewertung einblenden, hingehen, probieren, Urteil in einem Satz.']],
  schoen: [['Vorher und nachher', 'Harter Schnitt vom Ankommen zum fertigen Ergebnis, dazu ein ehrlicher Satz.'], ['Komm mit zu meinem Termin', 'Ankommen, Beratung, Behandlung bei {firma}, Blick in den Spiegel.'], ['Drei Fehler, die fast alle machen', 'Kurzer Tipp aus dem Studio, am Ende der Weg zum Termin.']],
  fit: [['Mein erstes Training', 'Unsicher rein, stolz wieder raus. Mit echter Stimme statt Werbesatz.'], ['30 Tage bei {firma}', 'Jede Woche ein kurzer Ausschnitt, am Ende der Unterschied.'], ['Was kostet mich die Ausrede?', 'Lustiger Einstieg auf dem Sofa, harter Schnitt ins Training.']],
  bau: [['Baustelle im Zeitraffer', 'Vom alten Zustand zum fertigen Ergebnis in 15 Sekunden.'], ['Der Kunde erzählt', 'Echte Stimme zum fertigen Auftrag: Problem, Lösung, Gefühl danach.'], ['Was viele falsch machen', 'Ein Fehler, den {firma} jede Woche sieht, und wie es richtig geht.']],
  auto: [['Die Übergabe', 'Schlüssel, Lächeln, erster Start. Ohne Text, nur Ton und Gefühl.'], ['Worauf ich beim Kauf achte', 'Drei Punkte direkt am Fahrzeug bei {firma}.'], ['Ein Tag in der Werkstatt', 'Schnelle Schnitte, echte Geräusche, am Ende das fertige Fahrzeug.']],
  wohnen: [['Rundgang in einem Zug', 'Tür auf und ohne Schnitt durch die Räume, dazu eine persönliche Stimme.'], ['Mein liebster Platz hier', 'Ein Ort bei {firma}, warum er besonders ist, morgens und abends gefilmt.'], ['Vorher leer, nachher Zuhause', 'Gleicher Bildausschnitt, zwei Zustände, ein Satz.']],
  praxis: [['Angst vor dem Termin?', 'Der Weg von der Tür bis zur Begrüßung bei {firma}, ruhig und freundlich.'], ['Eine Frage, eine Antwort', 'Die häufigste Frage der Kunden, in 20 Sekunden beantwortet.'], ['Das Team in einem Satz', 'Jeder sagt, warum er hier arbeitet. Echt, ohne Musik-Kitsch.']],
  laden: [['{ware}: lohnt sich das?', 'Problem zeigen, {ware} von {firma} benutzen, ehrliches Urteil.'], ['Ausgepackt', 'Paket öffnen, Material zeigen, erster Einsatz. Hände im Bild, Stimme aus dem Off.'], ['Drei Gründe in 15 Sekunden', 'Drei kurze Szenen mit {ware}, jede beantwortet einen Einwand.']],
};
const ware = (x, en) => { const w = (((x.pruef || (x.www || {}).pruef || {}).ware) || [])[0]; return w && WAREN[w] ? (en ? WAREN_EN : WAREN)[w] || '' : ''; };
/* Drei Ideen, passend zu Branche, Produkt und laufender Anzeige. runde wechselt zu den nächsten. */
export function ideen(x, runde = 0, en = false) {
  const br = [...(x.kategorien || (x.k && x.k.kategorien) || []), x.branche].filter(Boolean), T = falte((br.length ? br : [x.firma || x.name || '']).join(' ')), F = [...FELDER.filter(([, r]) => r.test(T)).map(([k]) => k), 'laden'], a = x.ads && x.ads.status === 'ja' ? x.ads.liste[0] : null, o = auswertung(x.ads), w = ware(x, en), firma = x.firma || x.name || (en ? 'the company' : 'die Firma'), ort = x.ort || (x.adresse || {}).ort || (en ? 'your city' : 'deiner Stadt');
  const L = F.slice(0, 2).flatMap((k) => (en ? IDEEN_EN : IDEEN)[k]); if (a) L.unshift(en ? [o && o.ohneVideo ? 'The running ad as a video' : 'A new version of the running ad', `${a.titel ? `“${kurz(a.titel, 60)}”` : 'The running ad'} with a real person in front of the camera: strong first sentence, the product in hand, a clear call to action at the end.`] : [o && o.ohneVideo ? 'Die laufende Anzeige als Video' : 'Neue Fassung der laufenden Anzeige', `${a.titel ? `„${kurz(a.titel, 60)}“` : 'Die laufende Anzeige'} mit einer echten Person vor der Kamera: starker erster Satz, das Produkt in der Hand, klare Aufforderung am Ende.`]);
  if (x.sterne >= 4.3 && x.bewertungen >= 20) L.splice(2, 0, en ? ['Real reviews read aloud', `Three of the ${x.bewertungen.toLocaleString('en-GB')} Google reviews about ${firma}, with matching scenes.`] : ['Echte Bewertungen vorgelesen', `Drei der ${x.bewertungen.toLocaleString('de-DE')} Google-Bewertungen über ${firma}, dazu passende Szenen.`]);
  const setz = (t) => t.replace(/mit \{ware\}/g, () => `mit ${w || 'dem Produkt'}`).replace(/\{ware\}/g, w || (en ? 'the product' : 'das Produkt')).replace(/\{firma\}/g, () => firma).replace(/\{ort\}/g, () => ort), D = [...new Map(L.map(([t, b]) => [setz(t), { titel: gross(setz(t)), text: gross(setz(b)) }])).values()], n = D.length; return n <= 3 ? D : Array.from({ length: 3 }, (_, i) => D[(runde * 3 + i) % n]);
}
const gross = (t) => t.charAt(0).toUpperCase() + t.slice(1), kurz = (t, n) => (t.length > n ? t.slice(0, n - 1).trim() + '…' : t);
/* Firmen mit gleicher Branche, die gerade werben: ein gutes Argument im Gespräch */
export function wettbewerber(x, L, n = 5) {
  const br = new Set([x.branche, ...((x.k || x).kategorien || [])].filter(Boolean).map(falte)), ich = falte(x.firma || x.name), dom = adsDomain(x.web), weit = (y) => (x.lat != null && y.lat != null ? Math.hypot(x.lat - y.lat, (x.lng - y.lng) * 0.63) : 9), da = new Set([ich]);
  return L.filter((y) => y.id !== x.id && y.ads && y.ads.status === 'ja' && !(dom && adsDomain(y.web) === dom) && [y.branche, ...((y.k || y).kategorien || [])].filter(Boolean).some((b) => br.has(falte(b)))).sort((a, b) => weit(a) - weit(b) || b.ads.n - a.ads.n).filter((y) => { const k = falte(y.firma || y.name); if (da.has(k)) return false; da.add(k); return true; }).slice(0, n);
}
