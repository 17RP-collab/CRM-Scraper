/* Vorlagen, Skripte, Einwände, Bausteine. Alles davon lässt sich in der App ändern, löschen und ergänzen. */
import { terminText, fmtIn } from './zeit.js';
import { VORLAGEN_EN, EINWAENDE_EN, SKRIPTE_EN, BAUSTEINE_EN } from './texte-en.js';
import { ideen, ARTEN } from './ugc.js';
import { summe, eur, dat, letzteMahnung, offenerBetrag } from './beleg.js';
import { eigene, zeige } from './formular.js';

const V = (id, art, anlass, name, betreff, text) => ({ id, art, anlass, name, betreff, text, ges: '' });
const GR = '\n\nViele Grüße\n{absender}', AB = '\n\n{abmeldesatz}';
const V_DE = [
  V('erst', 'mail', 'Erstkontakt', 'Erste Anfrage', 'Kurze Frage an {firma}', `{anrede},\n\nich bin auf {firma} in {ort} aufmerksam geworden. Ich biete {mein_angebot} und unterstütze damit Unternehmen wie Ihres.\n\nDarf ich Ihnen in einem kurzen Gespräch zeigen, was das für Sie bringen kann? 10 Minuten reichen.{buchungssatz}${GR}${AB}`),
  V('erst_bew', 'mail', 'Erstkontakt', 'Aufhänger: gute Bewertungen', '{sterne} Sterne bei Google, Kompliment', `{anrede},\n\n{bewertungen} Google-Bewertungen mit {sterne} Sternen: Das spricht für die Arbeit von {firma}.\n\nIch biete {mein_angebot} und habe eine Idee, wie noch mehr Menschen in {ort} auf Sie aufmerksam werden. Passt Ihnen diese Woche ein kurzer Anruf?{buchungssatz}${GR}${AB}`),
  V('erst_wenig', 'mail', 'Erstkontakt', 'Aufhänger: wenige Bewertungen', 'Mehr Google-Bewertungen für {firma}', `{anrede},\n\nbei Google hat {firma} im Moment {bewertungen} Bewertungen. Viele Kunden vergleichen genau dort, bevor sie sich melden.\n\nIch biete {mein_angebot} und zeige Ihnen gern, was sich mit wenig Aufwand verbessern lässt.{buchungssatz}${GR}${AB}`),
  V('erst_web', 'mail', 'Erstkontakt', 'Aufhänger: keine Website', 'Ihr Auftritt im Internet', `{anrede},\n\nich habe {firma} bei Google gefunden, aber keine Website dazu. So gehen Ihnen vermutlich Anfragen verloren.\n\nIch biete {mein_angebot}. Wollen wir kurz telefonieren, was für Sie sinnvoll wäre?{buchungssatz}${GR}${AB}`),
  V('erst_ads', 'mail', 'Erstkontakt', 'Aufhänger: schaltet Facebook-Ads', 'Ihre Anzeigen auf Facebook', `{anrede},\n\nich habe gesehen, dass {firma} gerade Anzeigen auf Facebook schaltet. Das machen in {ort} noch nicht viele.\n\nIch biete {mein_angebot} und habe eine Idee, wie Sie aus Ihren Anzeigen mehr herausholen. Darf ich sie Ihnen kurz zeigen?{buchungssatz}${GR}${AB}`),
  V('erst_pitch', 'mail', 'Erstkontakt', 'Video-Pitch zur laufenden Anzeige', 'Eine Idee für Ihre Anzeige', `{anrede},\n\nmir ist Ihre Anzeige „{anzeige_titel}“ auf Facebook aufgefallen. Sie läuft seit dem {anzeige_seit}. Nach einer Weile kennt die Zielgruppe jede Anzeige, dann hilft ein neues Video.\n\nMeine Idee für {firma}:\n{video_idee}\n\nIch biete {mein_angebot}. Darf ich Ihnen dazu ein kurzes Konzept schicken?{buchungssatz}${GR}${AB}`),
  V('erst_idee', 'mail', 'Erstkontakt', 'Video-Pitch mit Idee', 'Eine Video-Idee für {firma}', `{anrede},\n\nich habe mir {firma} angesehen und hatte sofort eine Idee für ein kurzes Video:\n\n{video_idee}\n\nIch biete {mein_angebot}. Darf ich Ihnen dazu ein kurzes Konzept schicken?{buchungssatz}${GR}${AB}`),
  V('erst_ohneads', 'mail', 'Erstkontakt', 'Aufhänger: keine Facebook-Ads', 'Neue Kunden für {firma}', `{anrede},\n\nin {ort} suchen täglich Menschen nach {branche}. In der Werbebibliothek von Facebook habe ich von {firma} keine laufende Anzeige gefunden.\n\nIch biete {mein_angebot} und zeige Ihnen gern, ob sich das für Sie lohnt.{buchungssatz}${GR}${AB}`),
  V('nachanruf', 'mail', 'Erstkontakt', 'Telefonisch nicht erreicht', 'Ich habe Sie leider nicht erreicht', `{anrede},\n\nich habe gerade versucht, Sie anzurufen. Es geht um {mein_angebot} für {firma}.\n\nWann erreiche ich Sie am besten? Antworten Sie mir gern mit einer Uhrzeit.{buchungssatz}${GR}`),
  V('falsch', 'mail', 'Erstkontakt', 'Falsche Nummer', 'Ihre Telefonnummer', `{anrede},\n\nich wollte Sie anrufen, unter der angegebenen Nummer erreiche ich {firma} aber leider nicht.\n\nSchicken Sie mir gern eine Nummer und eine Uhrzeit, zu der es passt.{buchungssatz}${GR}`),
  V('nachfass', 'mail', 'Nachfassen', 'Erinnerung nach 3 Tagen', 'Kurz nachgefragt', `{anrede},\n\nich wollte kurz nachfragen, ob meine Nachricht angekommen ist. Es ging um {mein_angebot} für {firma}.\n\nPasst ein kurzer Anruf in den nächsten Tagen?{buchungssatz}${GR}${AB}`),
  V('nachfass2', 'mail', 'Nachfassen', 'Letzte Nachricht', 'Soll ich mich noch einmal melden?', `{anrede},\n\nich möchte Sie nicht stören und melde mich deshalb ein letztes Mal. Falls {mein_angebot} für {firma} gerade kein Thema ist, ist das völlig in Ordnung.\n\nWenn doch, reicht eine kurze Antwort.${GR}`),
  V('bestaetigung', 'mail', 'Termin', 'Terminbestätigung', 'Bestätigung unseres Termins', `{anrede},\n\nvielen Dank für das nette Gespräch. Hiermit bestätige ich unseren Termin {termin}.\n\nFalls etwas dazwischenkommt, sagen Sie mir kurz Bescheid.${GR}`),
  V('erinnerung', 'mail', 'Termin', 'Erinnerung am Vortag', 'Erinnerung an unseren Termin', `{anrede},\n\nkurze Erinnerung an unseren Termin {termin}. Ich freue mich auf das Gespräch.\n\nFalls es doch nicht passt, sagen Sie mir kurz Bescheid.{buchungssatz}${GR}`),
  V('verpasst', 'mail', 'Termin verpasst', 'Termin verpasst', 'Wir haben uns leider verpasst', `{anrede},\n\nwir hatten einen Termin, leider haben wir uns verpasst. Das kann passieren.\n\nWann passt es Ihnen besser?{buchungssatz}${GR}`),
  V('angebot', 'mail', 'Angebot', 'Angebot schicken', 'Ihr Angebot', `{anrede},\n\nwie besprochen erhalten Sie mein Angebot für {leistung}. Am besten gehen wir es kurz am Telefon durch, dann kläre ich offene Fragen direkt.\n\nWann passt es Ihnen?{buchungssatz}${GR}`),
  V('pakete', 'mail', 'Angebot', 'Pakete und Preise', 'Meine Pakete für {firma}', `{anrede},\n\nwie gewünscht finden Sie hier meine Pakete:\n\n{pakete}\n\nWelches passt am besten zu {firma}? Gern stelle ich Ihnen auch etwas Eigenes zusammen.{buchungssatz}${GR}`),
  V('angebot_nach', 'mail', 'Angebot', 'Angebot nachfassen', 'Haben Sie Fragen zum Angebot?', `{anrede},\n\nkonnten Sie sich mein Angebot schon ansehen? Wenn etwas nicht passt, sagen Sie es mir gern, oft finden wir eine Lösung.{buchungssatz}${GR}`),
  V('rechnung', 'mail', 'Rechnung', 'Rechnung schicken', 'Ihre Rechnung {beleg_nr}', `{anrede},\n\nvielen Dank für die gute Zusammenarbeit. Anbei erhalten Sie meine Rechnung {beleg_nr} über {beleg_betrag}, zahlbar bis zum {beleg_bis}.\n\nWenn Sie Fragen haben, melden Sie sich gern.${GR}`),
  V('mahnung1', 'mail', 'Rechnung', '1. Mahnung', '1. Mahnung zur Rechnung {beleg_nr}', `{anrede},\n\nleider ist meine Rechnung {beleg_nr} trotz meiner Erinnerung noch offen. Sie war am {beleg_bis} fällig.\n\nBitte überweisen Sie {beleg_offen} bis zum {beleg_frist}. Rechnung und Mahnung hängen an.\n\nHaben Sie inzwischen bezahlt? Dann ist diese Mail erledigt.${GR}`),
  V('mahnung2', 'mail', 'Rechnung', 'Letzte Mahnung', 'Letzte Mahnung zur Rechnung {beleg_nr}', `{anrede},\n\nmeine Rechnung {beleg_nr} vom {beleg_datum} ist trotz mehrerer Schreiben noch offen. Bitte überweisen Sie {beleg_offen} bis spätestens {beleg_frist}.\n\nGeht bis dahin nichts ein, behalte ich mir ein gerichtliches Mahnverfahren vor. Falls etwas unklar ist, melden Sie sich bitte vorher bei mir.${GR}`),
  V('zahlung', 'mail', 'Rechnung', 'An Zahlung erinnern', 'Erinnerung an die Rechnung {beleg_nr}', `{anrede},\n\nsicher ist es nur untergegangen: Für meine Rechnung {beleg_nr} über {beleg_betrag} habe ich noch keinen Zahlungseingang gefunden. Sie war bis zum {beleg_bis} fällig, die Rechnung hängt noch einmal an.\n\nHaben Sie schon überwiesen? Dann ist alles erledigt.${GR}`),
  V('gewonnen', 'mail', 'Angebot', 'Danke für den Auftrag', 'Vielen Dank für Ihren Auftrag', `{anrede},\n\nvielen Dank für Ihr Vertrauen. Ich freue mich auf die Zusammenarbeit mit {firma} und melde mich mit den nächsten Schritten.${GR}`),
  V('rueckhol', 'mail', 'Rückhol', 'Frühere Absage', 'Hat sich etwas geändert?', `{anrede},\n\nwir hatten vor einiger Zeit Kontakt. Damals hat es nicht gepasst, und das ist völlig in Ordnung.\n\nIst {mein_angebot} für {firma} inzwischen ein Thema?{buchungssatz}${GR}${AB}`),
  V('empfehlung', 'mail', 'Sonstiges', 'Empfehlung anfragen', 'Eine kleine Bitte', `{anrede},\n\nich freue mich, dass Sie zufrieden sind. Kennen Sie ein anderes Unternehmen, für das {mein_angebot} interessant ist? Dann geben Sie gern meine Kontaktdaten weiter.\n\nVielen Dank und viele Grüße\n{absender}`),
  V('bewertung', 'mail', 'Sonstiges', 'Um Bewertung bitten', 'Wie zufrieden waren Sie?', `{anrede},\n\nvielen Dank für die Zusammenarbeit. Wenn Sie zufrieden waren, freue ich mich über eine kurze Bewertung bei Google. Das dauert keine Minute und hilft mir sehr.{bewertungssatz}${GR}`),
  V('ant_kosten', 'mail', 'Antworten', 'Was kostet das?', 'Ihre Frage zu den Kosten', `{anrede},\n\nvielen Dank für Ihre Rückmeldung. Der Preis hängt davon ab, was Sie genau brauchen. In einem kurzen Gespräch kläre ich das mit Ihnen, danach bekommen Sie ein festes Angebot.{buchungssatz}${GR}`),
  V('ant_info', 'mail', 'Antworten', 'Schicken Sie mir Infos', 'Die gewünschten Infos', `{anrede},\n\ngern. Kurz gesagt: Ich biete {mein_angebot}. Was davon für {firma} passt, sehe ich am schnellsten in einem kurzen Gespräch.{buchungssatz}${GR}`),
  V('ant_woher', 'mail', 'Antworten', 'Woher haben Sie meine Daten?', 'Ihre Frage zu Ihren Daten', `{anrede},\n\nIhre Kontaktdaten stammen aus {quelle}. Ich habe sie gespeichert, um Ihrem Unternehmen ein Angebot zu machen.\n\nWenn Sie das nicht möchten, lösche ich sie sofort. Eine kurze Antwort genügt.${GR}`),
  V('wa_erst', 'wa', 'Erstkontakt', 'Nicht erreicht', '', '{anrede_kurz}, hier ist {ich}. Ich hatte versucht, Sie wegen {firma} zu erreichen. Es geht um {mein_angebot}. Wann passt Ihnen ein kurzer Anruf?'),
  V('wa_grund', 'wa', 'Nachfassen', 'Mit Grund', '', '{anrede_kurz}, hier ist {ich}. Ich habe eine Idee für {firma} und würde sie Ihnen gern kurz zeigen. Wann darf ich Sie anrufen?'),
  V('wa_termin_link', 'wa', 'Termin', 'Termin selbst aussuchen', '', '{anrede_kurz}, danke für Ihr Interesse! Hier sehen Sie meine freien Zeiten und können direkt buchen: {buchungslink} Viele Grüße, {ich}'),
  V('wa_portfolio', 'wa', 'Nachfassen', 'Mit Portfolio-Link', '', '{anrede_kurz}, wie versprochen, hier sind Beispiele meiner Arbeit: {portfolio} Was davon würde zu {firma} passen? Viele Grüße, {ich}'),
  V('wa_rueckruf_link', 'wa', 'Nachfassen', 'Verpasst, mit Buchungslink', '', '{anrede_kurz}, wir haben uns gerade verpasst. Rufen Sie mich gern zurück: {telefon} Oder Sie buchen einfach eine Zeit, die passt: {buchungslink} Viele Grüße, {ich}'),
  V('wa_website', 'wa', 'Erstkontakt', 'Zu ihrer Website', '', '{anrede_kurz}, hier ist {ich}. Ich habe mir {website} angesehen und eine konkrete Idee für {firma}. Beispiele von mir: {portfolio} Darf ich Ihnen die Idee kurz zeigen?'),
  V('wa_bewertung2', 'wa', 'Sonstiges', 'An Bewertung erinnern', '', '{anrede_kurz}, falls Sie noch eine Minute haben: Über diesen Link landen Sie direkt bei der Bewertung: {bewertungslink} Das hilft mir sehr. Danke und viele Grüße, {ich}'),
  V('wa_link', 'wa', 'Nachfassen', 'Mit Buchungslink', '', '{anrede_kurz}, ich habe Sie leider nicht erreicht. Suchen Sie sich gern direkt einen Termin aus: {buchungslink} Viele Grüße, {ich}'),
  V('wa_wecken', 'wa', 'Nachfassen', 'Eingeschlafen, wieder melden', '', '{anrede_kurz}, hier ist {ich}. Wir hatten vor einiger Zeit Kontakt. Ist das Thema für Sie noch aktuell?{buchungssatz_kurz} Viele Grüße'),
  V('wa_bestaetigung', 'wa', 'Termin', 'Terminbestätigung', '', '{anrede_kurz}, vielen Dank für das nette Gespräch! Hiermit bestätige ich unseren Termin {termin}. Viele Grüße, {ich}'),
  V('wa_erinnerung', 'wa', 'Termin', 'Erinnerung am Vortag', '', '{anrede_kurz}, kurze Erinnerung an unseren Termin {termin}. Ich freue mich auf das Gespräch! Viele Grüße, {ich}'),
  V('wa_danke', 'wa', 'Termin', 'Danke nach dem Termin', '', '{anrede_kurz}, vielen Dank für das gute Gespräch. Wenn noch Fragen auftauchen, schreiben Sie mir gern. Viele Grüße, {ich}'),
  V('wa_verpasst', 'wa', 'Termin verpasst', 'Termin verpasst', '', '{anrede_kurz}, wir haben uns leider verpasst. Wann passt Ihnen ein neuer Termin?{buchungssatz_kurz} Viele Grüße, {ich}'),
  V('wa_angebot', 'wa', 'Angebot', 'Angebot liegt vor', '', '{anrede_kurz}, Ihr Angebot ist fertig. Wann passt es Ihnen, dass wir es kurz besprechen? Viele Grüße, {ich}'),
  V('wa_rueckhol', 'wa', 'Rückhol', 'Frühere Absage', '', '{anrede_kurz}, hier ist {ich}. Wir hatten vor einiger Zeit Kontakt, damals hat es nicht gepasst. Ist das Thema inzwischen interessant?{buchungssatz_kurz} Viele Grüße'),
  V('wa_empfehlung', 'wa', 'Sonstiges', 'Empfehlung', '', '{anrede_kurz}, schön, dass Sie zufrieden sind! Kennen Sie ein Unternehmen, für das das auch interessant ist? Dann geben Sie gern meine Nummer weiter. Viele Grüße, {ich}'),
  V('wa_bewertung', 'wa', 'Sonstiges', 'Um Bewertung bitten', '', '{anrede_kurz}, vielen Dank für die gute Zusammenarbeit! Wenn Sie zufrieden sind, freue ich mich über eine kurze Bewertung bei Google. {bewertungslink} Viele Grüße, {ich}'),
  V('geburtstag', 'mail', 'Sonstiges', 'Zum Geburtstag', 'Alles Gute zum Geburtstag', `{anrede},\n\nherzlichen Glückwunsch zum Geburtstag! Ich wünsche Ihnen einen schönen Tag und ein gutes neues Lebensjahr.${GR}`),
  V('wa_geburtstag', 'wa', 'Sonstiges', 'Zum Geburtstag', '', '{anrede_kurz}, herzlichen Glückwunsch zum Geburtstag! Ich wünsche Ihnen einen schönen Tag. Viele Grüße, {ich}'),
  V('jubilaeum', 'mail', 'Sonstiges', 'Zum Firmenjubiläum', 'Glückwunsch zum Jubiläum', `{anrede},\n\nherzlichen Glückwunsch zum Jubiläum von {firma}! Ich wünsche Ihnen und Ihrem Team weiterhin viel Erfolg.${GR}`),
  V('anlass', 'mail', 'Sonstiges', 'Zu einem Anlass', 'Alles Gute', `{anrede},\n\nheute denke ich an Sie und {firma} und wünsche Ihnen alles Gute.${GR}`),
  V('wa_anlass', 'wa', 'Sonstiges', 'Zu einem Anlass', '', '{anrede_kurz}, heute denke ich an Sie und wünsche Ihnen alles Gute. Viele Grüße, {ich}'),
  V('wa_jubilaeum', 'wa', 'Sonstiges', 'Zum Firmenjubiläum', '', '{anrede_kurz}, herzlichen Glückwunsch zum Jubiläum von {firma}! Weiterhin viel Erfolg für Sie und Ihr Team. Viele Grüße, {ich}'),
  V('wa_ant_kosten', 'wa', 'Antworten', 'Was kostet das?', '', '{anrede_kurz}, gute Frage. Das hängt davon ab, was Sie brauchen. Nach einem kurzen Gespräch bekommen Sie ein festes Angebot.{buchungssatz_kurz} Viele Grüße, {ich}'),
  V('wa_ant_kein', 'wa', 'Antworten', 'Kein Interesse', '', '{anrede_kurz}, danke für Ihre ehrliche Rückmeldung, dann melde ich mich nicht weiter. Alles Gute, {ich}'),
  V('wa_ant_woher', 'wa', 'Antworten', 'Woher haben Sie meine Nummer?', '', '{anrede_kurz}, Ihre Nummer stammt aus {quelle}. Wenn Sie keinen Kontakt möchten, schreiben Sie mir kurz, dann lösche ich sie. Viele Grüße, {ich}'),
  V('wa_ant_spaeter', 'wa', 'Antworten', 'Melden Sie sich später', '', '{anrede_kurz}, mache ich gern. Wann passt es Ihnen besser, eher vormittags oder am späten Nachmittag? Viele Grüße, {ich}'),
  V('wa_ant_ja', 'wa', 'Antworten', 'Ja, gern ein Termin', '', '{anrede_kurz}, sehr gern!{buchungssatz_kurz} Viele Grüße, {ich}'),
];
export const ANLAESSE = ['Erstkontakt', 'Nachfassen', 'Termin', 'Termin verpasst', 'Angebot', 'Rechnung', 'Rückhol', 'Antworten', 'Sonstiges'];
export const PLATZHALTER = ['anrede', 'anrede_kurz', 'firma', 'ansprechpartner', 'vorname', 'nachname', 'branche', 'ort', 'website', 'sterne', 'bewertungen', 'leistung', 'termin', 'mein_angebot', 'ich', 'meine_firma', 'absender', 'telefon', 'buchungslink', 'buchungssatz', 'buchungssatz_kurz', 'quelle', 'abmeldesatz', 'anzeige_titel', 'anzeige_seit', 'anzeige_art', 'video_idee', 'pakete', 'portfolio', 'bewertungslink', 'bewertungssatz', 'beleg_nr', 'beleg_betrag', 'beleg_bis', 'beleg_datum', 'beleg_frist', 'beleg_offen'];
export const PLATZNAME = { sterne: 'Sterne', bewertungen: 'Bewertungen', ort: 'Ort', branche: 'Branche', firma: 'Firma', website: 'Website', leistung: 'Produkt oder Leistung', termin: 'Termin', mein_angebot: 'Dein Angebot (Einstellungen, Über dich)', ich: 'Dein Name (Einstellungen, Über dich)', absender: 'Deine Unterschrift (Einstellungen, Unterschrift)', meine_firma: 'Deine Firma (Einstellungen, Über dich)', telefon: 'Deine Telefonnummer (Einstellungen, Über dich)', buchungslink: 'Dein Buchungslink (Einstellungen, Über dich)', ansprechpartner: 'Ansprechpartner', vorname: 'Vorname', nachname: 'Nachname', anzeige_titel: 'Titel der Facebook-Anzeige', anzeige_seit: 'Start der Facebook-Anzeige', anzeige_art: 'Art der Facebook-Anzeige', pakete: 'Deine Pakete (Einstellungen, Pakete und Portfolio)', portfolio: 'Dein Portfolio (Einstellungen, Pakete und Portfolio)', bewertungslink: 'Dein Bewertungslink (Einstellungen, Über dich)', beleg_nr: 'Nummer der Rechnung', beleg_betrag: 'Betrag der Rechnung', beleg_bis: 'Datum der Rechnung' };

export function anrede(l, kurz, en) {
  if (en) { const t = l.geschlecht === 'm' ? 'Mr' : l.geschlecht === 'w' ? 'Ms' : ''; return t && l.nach ? `${kurz ? 'Hello' : 'Dear'} ${t} ${l.nach}` : l.person ? `Hello ${l.person}` : 'Hello'; }
  const h = l.geschlecht === 'm' ? 'Herr' : l.geschlecht === 'w' ? 'Frau' : '';
  if (h && l.nach) return kurz ? `Hallo ${h} ${l.nach}` : `Sehr geehrte${h === 'Herr' ? 'r' : ''} ${h} ${l.nach}`;
  return l.person ? `Guten Tag ${l.person}` : 'Guten Tag';
}
/* Die Anzeige, die am längsten läuft, ist der beste Aufhänger */
const anzeige = (l) => (l.ads && l.ads.status === 'ja' ? [...l.ads.liste].sort((a, b) => (a.start || 9e15) - (b.start || 9e15) || !!b.titel - !!a.titel)[0] : null) || {}, zeile = (t) => { const x = String(t || '').split('\n')[0].replace(/\s+/g, ' ').trim(); return x.length > 70 ? x.slice(0, 69).trim() + '…' : x; }, euroText = (n, en) => { const z = (+n || 0).toLocaleString(en ? 'en-GB' : 'de-DE', { minimumFractionDigits: +n % 1 ? 2 : 0, maximumFractionDigits: 2 }); return en ? `€${z}` : `${z} €`; };
export const paketText = (s) => (s.pakete || []).map((p) => `${p.name}: ${euroText(p.preis, s.sprache === 'en')}${p.text ? `\n${p.text}` : ''}`).join('\n\n');
const PH = /( ?)\{\{?\s*([a-z_][a-z0-9_]*)\s*\}?\}/g;
/* Alle Platzhalter samt den eigenen Feldern, mit Namen für Menschen */
export const platzhalter = () => [...PLATZHALTER, ...eigene().map((f) => f.platz)];
const platzName = (k) => PLATZNAME[k] || (eigene().find((f) => f.platz === k) || {}).lang;
function woerter(l, s) {
  const en = s.sprache === 'en', ort = en ? 'en-GB' : 'de-DE', L = (de, e) => (en ? e : de), link = s.buchungslink || '', ad = anzeige(l), idee = () => { if (l.idee) return l.idee; const x = ideen(l, 0, en)[0]; return x ? `${x.titel}: ${x.text}` : ''; };
  return {
    anrede: anrede(l, false, en), anrede_kurz: anrede(l, true, en), firma: l.firma || l.name || '', ansprechpartner: l.person || '', vorname: l.vor || '', nachname: l.nach || '', name: l.person || l.name || '',
    branche: l.branche || '', ort: l.ort || '', website: (l.web || '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), sterne: l.sterne ? l.sterne.toLocaleString(ort, { maximumFractionDigits: 1 }) : '', bewertungen: l.sterne ? l.bewertungen.toLocaleString(ort) : '', leistung: l.leistung || (l.beleg ? l.beleg.pos.map((p) => p.t).join(', ') : ''), beleg_nr: l.beleg ? l.beleg.nr : '', beleg_betrag: l.beleg ? eur(summe(l.beleg).brutto, en) : '', beleg_bis: l.beleg ? dat(l.beleg.bis, en) : '', beleg_datum: l.beleg ? dat(l.beleg.datum, en) : '', beleg_frist: l.beleg ? dat((letzteMahnung(l.beleg) || l.beleg).bis, en) : '', beleg_offen: l.beleg ? eur(offenerBetrag(l.beleg), en) : '', termin: l.termin ? terminText(l.termin, en) : '',
    mein_angebot: s.angebot || '', ich: s.name || '', meine_firma: s.firma || '', absender: [s.signatur || [s.name, s.firma].filter(Boolean).join('\n'), s.portfolio && `${L('Beispiele meiner Arbeit', 'Examples of my work')}: ${s.portfolio}`].filter(Boolean).join('\n'), portfolio: s.portfolio || '', pakete: paketText(s),
    ...Object.fromEntries(eigene().map((f) => { const w = (l.f || {})[f.k]; return [f.platz, !w ? '' : f.art === 'geld' ? euroText(+w, en) : f.art === 'datum' && en ? fmtIn(en, 'dj', +new Date(w + 'T12:00')) : zeige(f.k, w)]; })), anzeige_titel: zeile(ad.titel || ad.text), anzeige_seit: ad.start ? fmtIn(en, 'dj', ad.start) : '', anzeige_art: (en ? { video: 'video', bild: 'image', karussell: 'carousel' } : ARTEN)[ad.art] || '', get video_idee() { return idee(); }, telefon: s.telefon || '', buchungslink: link, bewertungslink: s.bewertungslink || '', bewertungssatz: s.bewertungslink ? `\n\n${L('Hier geht es direkt zur Bewertung', 'This link takes you straight to the review')}: ${s.bewertungslink}` : '',
    buchungssatz: link ? `\n\n${L('Hier können Sie sich direkt einen passenden Termin aussuchen', 'You can pick a suitable time directly here')}: ${link}` : '', buchungssatz_kurz: link ? ` ${L('Hier können Sie direkt einen Termin wählen', 'You can choose a time directly here')}: ${link}` : '',
    quelle: l.vonMaps ? L('Ihrem öffentlichen Google-Eintrag', 'your public Google listing') : l.quelle ? `${L('dieser Quelle', 'this source')}: ${l.quelle}` : L('öffentlichen Angaben Ihres Unternehmens', 'public information about your company'), abmeldesatz: L('Wenn Sie keine weiteren Nachrichten von mir möchten, antworten Sie kurz mit „Nein danke“.', 'If you do not want any more messages from me, just reply with “No thanks”.'),
  };
}
export function fuellen(text, l, s) { const w = woerter(l, s); return String(text || '').replace(PH, (m, sp, k) => (Object.hasOwn(w, k) ? (w[k] ? sp + w[k] : '') : m)).replace(/[ \t]+([,.])(?=\s|$)/g, '$1').trim(); }
/* Platzhalter, für die bei diesem Kunden nichts da ist. Der Satz hätte sonst eine Lücke. */
export const luecken = (text, l, s) => { const w = woerter(l, s); return [...new Set([...String(text || '').matchAll(PH)].map((m) => m[2]).filter((k) => platzName(k) && !w[k]))].map(platzName); };
/* Prüfung eigener Vorlagen */
export function textPruefen(v) { const w = []; for (const m of `${v.betreff || ''}\n${v.text || ''}`.matchAll(/\{\{?\s*([^{}]*?)\s*\}?\}/g)) if (!platzhalter().includes(m[1]) && m[1] !== 'name') w.push(`Unbekannter Platzhalter {${m[1]}}.`); return [...new Set(w)]; }

const E_DE = [
  ['Kein Interesse', 'Verstehe ich gut, Sie kennen mich ja noch nicht. Darf ich trotzdem kurz fragen: Wie lösen Sie das im Moment?'],
  ['Keine Zeit', 'Kein Problem. Wann passt es Ihnen besser? Es dauert nur 10 Minuten, und ich richte mich nach Ihnen.'],
  ['Zu teuer', 'Verstehe ich. Womit vergleichen Sie das gerade? Dann schauen wir, ob ein kleinerer Umfang für den Anfang reicht.'],
  ['Schicken Sie mir was per E-Mail', 'Mache ich gern. Damit es wirklich zu Ihnen passt: Was ist Ihnen dabei am wichtigsten?'],
  ['Wir haben schon jemanden', 'Sehr gut. Womit sind Sie besonders zufrieden, und was dürfte noch besser laufen?'],
  ['Dafür haben wir kein Budget', 'Danke für die offene Antwort. Wann planen Sie das nächste Budget? Dann melde ich mich rechtzeitig.'],
  ['Woher haben Sie meine Nummer?', 'Aus {quelle}. Wenn Sie nicht angerufen werden möchten, lösche ich Ihre Daten sofort.'],
  ['Ich überlege es mir', 'Sehr gern. Was genau möchten Sie sich noch überlegen? Dann kann ich Ihnen gezielt die passenden Infos geben.'],
  ['Das entscheidet jemand anderes', 'Danke für den Hinweis. Mit wem spreche ich am besten, und wann ist die Person erreichbar?'],
  ['Das bringt bei uns nichts', 'Das höre ich öfter. Haben Sie es schon einmal ausprobiert, oder ist das eher ein Gefühl?'],
  ['Rufen Sie später an', 'Mache ich. Wann erreiche ich Sie am besten, eher vormittags oder am späten Nachmittag?'],
].map(([titel, text]) => ({ id: 'e_' + titel.toLowerCase().replace(/[^a-zäöüß]+/g, '_'), titel, text }));

const S_DE = [
  ['neu', 'Erstkontakt', 'Begrüßung: {anrede}, hier ist {ich}. Spreche ich mit der Person, die bei {firma} dafür zuständig ist?\nGrund: Ich biete {mein_angebot} und habe mir Ihren Auftritt angesehen.\nFragen: Wie machen Sie das bisher? Was klappt gut, was fehlt? Wer entscheidet darüber?\nAbschluss: Lassen Sie uns das in einem kurzen Termin genau anschauen. Passt Ihnen eher morgen oder übermorgen?'],
  ['ne', 'Endlich erreicht', 'Begrüßung: {anrede}, hier ist {ich}. Schön, dass es jetzt klappt, ich hatte es schon ein paarmal versucht.\nGrund: Es geht um {mein_angebot} für {firma}.\nFrage: Passt es gerade fünf Minuten, oder sollen wir einen festen Termin machen?\nAbschluss: Dann trage ich uns fest ein. Welche Uhrzeit ist Ihnen lieber?'],
  ['rueckruf', 'Rückruf', 'Begrüßung: {anrede}, hier ist {ich}, wie besprochen melde ich mich wieder.\nAnknüpfen: Letztes Mal ging es um {mein_angebot}. Was hat sich seitdem getan?\nAbschluss: Dann machen wir direkt den nächsten Schritt.'],
  ['verpasst', 'Termin verpasst', 'Begrüßung: {anrede}, hier ist {ich}. Wir hatten uns leider verpasst, das kann passieren.\nFrage: Wann passt es Ihnen besser?\nAbschluss: Ich schicke Ihnen den neuen Termin gleich als Bestätigung.'],
  ['angebot', 'Angebot besprechen', 'Begrüßung: {anrede}, hier ist {ich}. Ich wollte mit Ihnen kurz das Angebot durchgehen.\nKern: Was davon passt schon gut, wo haben Sie Fragen?\nFrage: Was spricht für Sie dagegen, das so umzusetzen?\nAbschluss: Dann bereite ich alles vor. Wann wollen wir starten?'],
  ['rueckhol', 'Rückhol', 'Begrüßung: {anrede}, hier ist {ich}. Wir hatten vor einiger Zeit Kontakt, damals hat es nicht gepasst.\nGrund: Ich wollte fragen, ob {mein_angebot} jetzt wieder interessant ist.\nAbschluss: Ein kurzer Blick ist unverbindlich. Wann passt es Ihnen?'],
].map(([id, titel, text]) => ({ id, titel, text }));

export const ERGEBNISSE = [['ne', 'Nicht erreicht', 'phone-missed'], ['er', 'Erreicht', 'phone'], ['te', 'Termin', 'calendar-check'], ['rr', 'Rückruf', 'clock'], ['ki', 'Kein Interesse', 'x'], ['fn', 'Falsche Nummer', 'phone-off']];
export const ergName = (k) => (ERGEBNISSE.find((e) => e[0] === k) || [])[1] || k;
const B_DE = {
  ne: ['Mailbox besprochen', 'Klingelt durch', 'Besetzt', 'Zuständige Person nicht da'],
  er: ['Hat Interesse, möchte Infos', 'Bespricht es intern', 'Wünscht ein Angebot', 'Hat schon einen Anbieter'],
  te: ['Entscheider ist beim Termin dabei', 'Termin per Video'],
  rr: ['Hat gerade keine Zeit', 'Nachmittags besser erreichbar', 'Ist im Urlaub, danach anrufen'],
  ki: ['Hat schon einen Anbieter', 'Kein Budget', 'Kein Bedarf', 'Möchte keine Anrufe mehr'],
};
/* Vorlagen in der gewählten Sprache. Die Kennungen bleiben gleich, nur die mitgelieferten Texte wechseln. */
const V_EN = V_DE.map((v) => { const [name, betreff, text] = VORLAGEN_EN[v.id]; return { ...v, name, betreff, text }; }), E_EN = E_DE.map((e, i) => ({ ...e, titel: EINWAENDE_EN[i][0], text: EINWAENDE_EN[i][1] })), S_EN = S_DE.map((x) => ({ ...x, titel: SKRIPTE_EN[x.id][0], text: SKRIPTE_EN[x.id][1] }));
export let VORLAGEN = V_DE, EINWAENDE = E_DE, SKRIPTE = S_DE, BAUSTEINE = B_DE;
export function vorlagenSprache(en) { [VORLAGEN, EINWAENDE, SKRIPTE, BAUSTEINE] = en ? [V_EN, E_EN, S_EN, BAUSTEINE_EN] : [V_DE, E_DE, S_DE, B_DE]; }
export const GRUENDE = ['Kein Bedarf', 'Hat schon einen Anbieter', 'Kein Budget', 'Zu teuer', 'Keine Zeit', 'Falscher Ansprechpartner', 'Später wieder', 'Sonstiges'];
export const STIMMUNGEN = ['freundlich', 'skeptisch', 'eilig', 'genervt'];
export const BEDARF = [['heute', 'Wie wird es heute gelöst?'], ['wichtig', 'Was ist am wichtigsten?'], ['budget', 'Budget'], ['wann', 'Bis wann?'], ['wer', 'Wer entscheidet mit?']];
export const CHECKLISTE = ['Ansprechpartner geklärt', 'Bedarf geklärt', 'Budget geklärt', 'Angebot geschickt', 'Angebot besprochen'];
export const TIPPS = ['Lächeln beim Wählen. Man hört es am Telefon.', 'Frag früh nach dem Termin: „Passt Ihnen eher morgen oder übermorgen?“', 'Nenne den Grund im ersten Satz.', 'Schau dir vor dem Anruf kurz die Google-Bewertungen an. Das ist ein guter Einstieg.', 'Steh beim Telefonieren auf. Die Stimme klingt wacher.', 'Notiere direkt nach dem Gespräch zwei Stichpunkte.', 'Ein Einwand ist oft eine Frage. Erst verstehen, dann antworten.', 'Ruf neue Leads schnell an. Dann weißt du noch, warum du sie ausgesucht hast.'];
