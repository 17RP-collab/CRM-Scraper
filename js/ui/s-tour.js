/* Hilfe-Tour: führt einmal durch die wichtigsten Seiten. Ohne eigene Kunden mit den erfundenen Firmen aus dem Übungsmodus. */
import { lokal } from '../speicher.js';
import { A, $, $$, esc, knopf, akt, handy, geh, zeichne, schliessen } from './app.js';
import { uebungAn, uebungAus } from './s-einstellungen.js';

/* Seite, Titel, Text, nur am Computer oder nur wenn die Funktion an ist */
const S = [
  ['scrapen', 'Firmen finden', 'Branche und Ort eintragen, Umkreis auf der Karte wählen, starten. Die Treffer übernimmst du mit einem Klick zu deinen Kunden.', { mac: true }],
  ['heute', 'Dein Tag', 'Hier steht jeden Morgen, wen du anrufst, welche Termine anstehen und was noch offen ist.'],
  ['anrufen', 'Anrufen', 'Starte eine Liste und geh Kunde für Kunde durch. Nach jedem Anruf tippst du das Ergebnis an, den nächsten Schritt plant die App.'],
  ['kunden', 'Kunden', 'Alle Firmen mit Suche, Filtern und Karte. Ein Klick auf den Namen öffnet die Akte mit Verlauf, Notizen und Aufgaben.'],
  ['vorlagen', 'Vorlagen', 'Fertige Texte für Mail und WhatsApp. Du kannst jeden ändern oder eigene anlegen.'],
  ['anschreiben', 'Anschreiben', 'Hier schreibst du mehreren Kunden nacheinander. Jede Nachricht siehst du vorher und schickst sie selbst ab.', { f: 'anschreiben' }],
  ['pipeline', 'Pipeline', 'Jeder Kunde steht in einer Spalte. Zieh ihn weiter, wenn sich etwas tut. Spalten kannst du umbenennen, verschieben und neu anlegen.', { f: 'pipeline' }],
  ['einstellungen', 'Zum Schluss', 'Trag bei „Über dich“ deinen Namen und dein Angebot ein, beides steht in den Vorlagen. Unter „Sicherheit und Sicherung“ schützt du die App mit PIN, Passwort, Fingerabdruck oder Gesicht.'],
];
const schritte = () => S.filter(([, , , o = {}]) => !(o.mac && handy()) && !(o.f && A.s.aus[o.f]));
let i = -1, geliehen = false;
export const tourHinweis = () => (lokal.get('tour') || A.uebung ? '' : `<div class="card pad row sp wrap" id="tourstart" style="border-color:var(--p)"><div class="f1" style="min-width:220px"><h2>Neu hier?</h2><p class="mu">Die Tour zeigt dir in einer Minute die wichtigsten Seiten, mit erfundenen Firmen.</p></div><div class="row wrap">${knopf('Nein danke', 'tourNein')}${knopf('Tour starten', 'tour', { icon: 'compass', art: 'f' })}</div></div>`);
const ohneMarke = () => $$('.tour-an').forEach((x) => x.classList.remove('tour-an'));
const schliesse = () => { const e = $('#tour'); if (e) e.remove(); ohneMarke(); };
function markieren() {
  if (i < 0) return; const [seite] = schritte()[i] || []; ohneMarke();
  const z = handy() ? $(`.tabs [href="#/${seite}"]`) || $('.tabs [href="#/mehrseite"]') : $(`.side [href="#/${seite}"]`); if (z) z.classList.add('tour-an');
}
function zeigen() {
  const L = schritte(), [seite, titel, text] = L[i]; schliesse(); if (A.seite !== seite) geh(seite); else zeichne();
  const e = document.createElement('section'); e.id = 'tour'; e.setAttribute('role', 'region'); e.setAttribute('aria-label', 'Tour');
  e.innerHTML = `<div class="row sp"><span class="mu sm num">${i + 1} von ${L.length}</span><button type="button" class="link sm" data-a="tourEnde">Tour beenden</button></div><h2 tabindex="-1">${esc(titel)}</h2><p>${esc(text)}</p><div class="row end">${i ? knopf('Zurück', 'tourZu', { d: { n: i - 1 } }) : ''}${i < L.length - 1 ? knopf('Weiter', 'tourZu', { art: 'f', icon: 'chevron-right', d: { n: i + 1 } }) : knopf('Fertig', 'tourEnde', { art: 'f', icon: 'check' })}</div>`;
  document.body.append(e); $('h2', e).focus({ preventScroll: true }); setTimeout(markieren, 60);
}
akt.tour = async () => { schliessen(); if (!A.uebung && !A.L.length) { geliehen = true; await uebungAn(); } i = 0; zeigen(); };
akt.tourZu = (d) => { const n = +d.n; if (i < 0 || !(n >= 0) || n >= schritte().length) return; i = n; zeigen(); };
akt.tourNein = () => { lokal.set('tour', 1); zeichne(); };
akt.tourEnde = () => { if (i < 0) return; i = -1; schliesse(); lokal.set('tour', 1); if (geliehen) { geliehen = false; uebungAus(); } else zeichne(); };
/* Wer den Übungsmodus mitten in der Tour selbst beendet, ist auch mit der Tour fertig */
addEventListener('hashchange', () => {
  if (i < 0) return; if (geliehen && !A.uebung) { geliehen = false; i = -1; schliesse(); lokal.set('tour', 1); return; }
  setTimeout(markieren, 60);
});
