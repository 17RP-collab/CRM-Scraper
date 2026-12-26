/* Vorlagen, Skripte, Einwände, Bausteine. Alles davon lässt sich in der App ändern, löschen und ergänzen. */
import { terminText } from './zeit.js';

const V = (id, art, anlass, name, betreff, text) => ({ id, art, anlass, name, betreff, text, ges: '' });
const GR = '\n\nViele Grüße\n{absender}', AB = '\n\n{abmeldesatz}';
export const VORLAGEN = [
  V('erst', 'mail', 'Erstkontakt', 'Erste Anfrage', 'Kurze Frage an {firma}', `{anrede},\n\nich bin auf {firma} in {ort} aufmerksam geworden. Ich biete {mein_angebot} und unterstütze damit Unternehmen wie Ihres.\n\nDarf ich Ihnen in einem kurzen Gespräch zeigen, was das für Sie bringen kann? 10 Minuten reichen.{buchungssatz}${GR}${AB}`),
  V('erst_bew', 'mail', 'Erstkontakt', 'Aufhänger: gute Bewertungen', '{sterne} Sterne bei Google, Kompliment', `{anrede},\n\n{bewertungen} Google-Bewertungen mit {sterne} Sternen: Das spricht für die Arbeit von {firma}.\n\nIch biete {mein_angebot} und habe eine Idee, wie noch mehr Menschen in {ort} auf Sie aufmerksam werden. Passt Ihnen diese Woche ein kurzer Anruf?{buchungssatz}${GR}${AB}`),
  V('erst_wenig', 'mail', 'Erstkontakt', 'Aufhänger: wenige Bewertungen', 'Mehr Google-Bewertungen für {firma}', `{anrede},\n\nbei Google hat {firma} im Moment {bewertungen} Bewertungen. Viele Kunden vergleichen genau dort, bevor sie sich melden.\n\nIch biete {mein_angebot} und zeige Ihnen gern, was sich mit wenig Aufwand verbessern lässt.{buchungssatz}${GR}${AB}`),
  V('erst_web', 'mail', 'Erstkontakt', 'Aufhänger: keine Website', 'Ihr Auftritt im Internet', `{anrede},\n\nich habe {firma} bei Google gefunden, aber keine Website dazu. So gehen Ihnen vermutlich Anfragen verloren.\n\nIch biete {mein_angebot}. Wollen wir kurz telefonieren, was für Sie sinnvoll wäre?{buchungssatz}${GR}${AB}`),
  V('erst_ads', 'mail', 'Erstkontakt', 'Aufhänger: schaltet Facebook-Ads', 'Ihre Anzeigen auf Facebook', `{anrede},\n\nich habe gesehen, dass {firma} gerade Anzeigen auf Facebook schaltet. Das machen in {ort} noch nicht viele.\n\nIch biete {mein_angebot} und habe eine Idee, wie Sie aus Ihren Anzeigen mehr herausholen. Darf ich sie Ihnen kurz zeigen?{buchungssatz}${GR}${AB}`),
  V('erst_ohneads', 'mail', 'Erstkontakt', 'Aufhänger: keine Facebook-Ads', 'Neue Kunden für {firma}', `{anrede},\n\nin {ort} suchen täglich Menschen nach {branche}. In der Werbebibliothek von Facebook habe ich von {firma} keine laufende Anzeige gefunden.\n\nIch biete {mein_angebot} und zeige Ihnen gern, ob sich das für Sie lohnt.{buchungssatz}${GR}${AB}`),
  V('nachanruf', 'mail', 'Erstkontakt', 'Telefonisch nicht erreicht', 'Ich habe Sie leider nicht erreicht', `{anrede},\n\nich habe gerade versucht, Sie anzurufen. Es geht um {mein_angebot} für {firma}.\n\nWann erreiche ich Sie am besten? Antworten Sie mir gern mit einer Uhrzeit.{buchungssatz}${GR}`),
  V('falsch', 'mail', 'Erstkontakt', 'Falsche Nummer', 'Ihre Telefonnummer', `{anrede},\n\nich wollte Sie anrufen, unter der angegebenen Nummer erreiche ich {firma} aber leider nicht.\n\nSchicken Sie mir gern eine Nummer und eine Uhrzeit, zu der es passt.{buchungssatz}${GR}`),
  V('nachfass', 'mail', 'Nachfassen', 'Erinnerung nach 3 Tagen', 'Kurz nachgefragt', `{anrede},\n\nich wollte kurz nachfragen, ob meine Nachricht angekommen ist. Es ging um {mein_angebot} für {firma}.\n\nPasst ein kurzer Anruf in den nächsten Tagen?{buchungssatz}${GR}${AB}`),
  V('nachfass2', 'mail', 'Nachfassen', 'Letzte Nachricht', 'Soll ich mich noch einmal melden?', `{anrede},\n\nich möchte Sie nicht stören und melde mich deshalb ein letztes Mal. Falls {mein_angebot} für {firma} gerade kein Thema ist, ist das völlig in Ordnung.\n\nWenn doch, reicht eine kurze Antwort.${GR}`),
  V('bestaetigung', 'mail', 'Termin', 'Terminbestätigung', 'Bestätigung unseres Termins', `{anrede},\n\nvielen Dank für das nette Gespräch. Hiermit bestätige ich unseren Termin {termin}.\n\nFalls etwas dazwischenkommt, sagen Sie mir kurz Bescheid.${GR}`),
  V('erinnerung', 'mail', 'Termin', 'Erinnerung am Vortag', 'Erinnerung an unseren Termin', `{anrede},\n\nkurze Erinnerung an unseren Termin {termin}. Ich freue mich auf das Gespräch.\n\nFalls es doch nicht passt, sagen Sie mir kurz Bescheid.{buchungssatz}${GR}`),
  V('verpasst', 'mail', 'Termin verpasst', 'Termin verpasst', 'Wir haben uns leider verpasst', `{anrede},\n\nwir hatten einen Termin, leider haben wir uns verpasst. Das kann passieren.\n\nWann passt es Ihnen besser?{buchungssatz}${GR}`),
  V('angebot', 'mail', 'Angebot', 'Angebot schicken', 'Ihr Angebot', `{anrede},\n\nwie besprochen erhalten Sie mein Angebot für {leistung}. Am besten gehen wir es kurz am Telefon durch, dann kläre ich offene Fragen direkt.\n\nWann passt es Ihnen?{buchungssatz}${GR}`),
  V('angebot_nach', 'mail', 'Angebot', 'Angebot nachfassen', 'Haben Sie Fragen zum Angebot?', `{anrede},\n\nkonnten Sie sich mein Angebot schon ansehen? Wenn etwas nicht passt, sagen Sie es mir gern, oft finden wir eine Lösung.{buchungssatz}${GR}`),
  V('gewonnen', 'mail', 'Angebot', 'Danke für den Auftrag', 'Vielen Dank für Ihren Auftrag', `{anrede},\n\nvielen Dank für Ihr Vertrauen. Ich freue mich auf die Zusammenarbeit mit {firma} und melde mich mit den nächsten Schritten.${GR}`),
  V('rueckhol', 'mail', 'Rückhol', 'Frühere Absage', 'Hat sich etwas geändert?', `{anrede},\n\nwir hatten vor einiger Zeit Kontakt. Damals hat es nicht gepasst, und das ist völlig in Ordnung.\n\nIst {mein_angebot} für {firma} inzwischen ein Thema?{buchungssatz}${GR}${AB}`),
  V('empfehlung', 'mail', 'Sonstiges', 'Empfehlung anfragen', 'Eine kleine Bitte', `{anrede},\n\nich freue mich, dass Sie zufrieden sind. Kennen Sie ein anderes Unternehmen, für das {mein_angebot} interessant ist? Dann geben Sie gern meine Kontaktdaten weiter.\n\nVielen Dank und viele Grüße\n{absender}`),
  V('bewertung', 'mail', 'Sonstiges', 'Um Bewertung bitten', 'Wie zufrieden waren Sie?', `{anrede},\n\nvielen Dank für die Zusammenarbeit. Wenn Sie zufrieden waren, freue ich mich über eine kurze Bewertung bei Google.${GR}`),
  V('ant_kosten', 'mail', 'Antworten', 'Was kostet das?', 'Ihre Frage zu den Kosten', `{anrede},\n\nvielen Dank für Ihre Rückmeldung. Der Preis hängt davon ab, was Sie genau brauchen. In einem kurzen Gespräch kläre ich das mit Ihnen, danach bekommen Sie ein festes Angebot.{buchungssatz}${GR}`),
  V('ant_info', 'mail', 'Antworten', 'Schicken Sie mir Infos', 'Die gewünschten Infos', `{anrede},\n\ngern. Kurz gesagt: Ich biete {mein_angebot}. Was davon für {firma} passt, sehe ich am schnellsten in einem kurzen Gespräch.{buchungssatz}${GR}`),
  V('ant_woher', 'mail', 'Antworten', 'Woher haben Sie meine Daten?', 'Ihre Frage zu Ihren Daten', `{anrede},\n\nIhre Kontaktdaten stammen aus {quelle}. Ich habe sie gespeichert, um Ihrem Unternehmen ein Angebot zu machen.\n\nWenn Sie das nicht möchten, lösche ich sie sofort. Eine kurze Antwort genügt.${GR}`),
  V('wa_erst', 'wa', 'Erstkontakt', 'Nicht erreicht', '', '{anrede_kurz}, hier ist {ich}. Ich hatte versucht, Sie wegen {firma} zu erreichen. Es geht um {mein_angebot}. Wann passt Ihnen ein kurzer Anruf?'),
  V('wa_grund', 'wa', 'Nachfassen', 'Mit Grund', '', '{anrede_kurz}, hier ist {ich}. Ich habe eine Idee für {firma} und würde sie Ihnen gern kurz zeigen. Wann darf ich Sie anrufen?'),
  V('wa_link', 'wa', 'Nachfassen', 'Mit Buchungslink', '', '{anrede_kurz}, ich habe Sie leider nicht erreicht. Suchen Sie sich gern direkt einen Termin aus: {buchungslink} Viele Grüße, {ich}'),
  V('wa_wecken', 'wa', 'Nachfassen', 'Eingeschlafen, wieder melden', '', '{anrede_kurz}, hier ist {ich}. Wir hatten vor einiger Zeit Kontakt. Ist das Thema für Sie noch aktuell?{buchungssatz_kurz} Viele Grüße'),
  V('wa_bestaetigung', 'wa', 'Termin', 'Terminbestätigung', '', '{anrede_kurz}, vielen Dank für das nette Gespräch! Hiermit bestätige ich unseren Termin {termin}. Viele Grüße, {ich}'),
  V('wa_erinnerung', 'wa', 'Termin', 'Erinnerung am Vortag', '', '{anrede_kurz}, kurze Erinnerung an unseren Termin {termin}. Ich freue mich auf das Gespräch! Viele Grüße, {ich}'),
  V('wa_danke', 'wa', 'Termin', 'Danke nach dem Termin', '', '{anrede_kurz}, vielen Dank für das gute Gespräch. Wenn noch Fragen auftauchen, schreiben Sie mir gern. Viele Grüße, {ich}'),
  V('wa_verpasst', 'wa', 'Termin verpasst', 'Termin verpasst', '', '{anrede_kurz}, wir haben uns leider verpasst. Wann passt Ihnen ein neuer Termin?{buchungssatz_kurz} Viele Grüße, {ich}'),
  V('wa_angebot', 'wa', 'Angebot', 'Angebot liegt vor', '', '{anrede_kurz}, Ihr Angebot ist fertig. Wann passt es Ihnen, dass wir es kurz besprechen? Viele Grüße, {ich}'),
  V('wa_rueckhol', 'wa', 'Rückhol', 'Frühere Absage', '', '{anrede_kurz}, hier ist {ich}. Wir hatten vor einiger Zeit Kontakt, damals hat es nicht gepasst. Ist das Thema inzwischen interessant?{buchungssatz_kurz} Viele Grüße'),
  V('wa_empfehlung', 'wa', 'Sonstiges', 'Empfehlung', '', '{anrede_kurz}, schön, dass Sie zufrieden sind! Kennen Sie ein Unternehmen, für das das auch interessant ist? Dann geben Sie gern meine Nummer weiter. Viele Grüße, {ich}'),
  V('wa_ant_kosten', 'wa', 'Antworten', 'Was kostet das?', '', '{anrede_kurz}, gute Frage. Das hängt davon ab, was Sie brauchen. Nach einem kurzen Gespräch bekommen Sie ein festes Angebot.{buchungssatz_kurz} Viele Grüße, {ich}'),
  V('wa_ant_kein', 'wa', 'Antworten', 'Kein Interesse', '', '{anrede_kurz}, danke für Ihre ehrliche Rückmeldung, dann melde ich mich nicht weiter. Alles Gute, {ich}'),
  V('wa_ant_woher', 'wa', 'Antworten', 'Woher haben Sie meine Nummer?', '', '{anrede_kurz}, Ihre Nummer stammt aus {quelle}. Wenn Sie keinen Kontakt möchten, schreiben Sie mir kurz, dann lösche ich sie. Viele Grüße, {ich}'),
  V('wa_ant_spaeter', 'wa', 'Antworten', 'Melden Sie sich später', '', '{anrede_kurz}, mache ich gern. Wann passt es Ihnen besser, eher vormittags oder am späten Nachmittag? Viele Grüße, {ich}'),
  V('wa_ant_ja', 'wa', 'Antworten', 'Ja, gern ein Termin', '', '{anrede_kurz}, sehr gern!{buchungssatz_kurz} Viele Grüße, {ich}'),
];
export const ANLAESSE = ['Erstkontakt', 'Nachfassen', 'Termin', 'Termin verpasst', 'Angebot', 'Rückhol', 'Antworten', 'Sonstiges'];
export const PLATZHALTER = ['anrede', 'anrede_kurz', 'firma', 'ansprechpartner', 'vorname', 'nachname', 'branche', 'ort', 'website', 'sterne', 'bewertungen', 'leistung', 'termin', 'mein_angebot', 'ich', 'meine_firma', 'absender', 'telefon', 'buchungslink', 'buchungssatz', 'buchungssatz_kurz', 'quelle', 'abmeldesatz'];
export const PLATZNAME = { sterne: 'Sterne', bewertungen: 'Bewertungen', ort: 'Ort', branche: 'Branche', firma: 'Firma', website: 'Website', leistung: 'Produkt oder Leistung', termin: 'Termin', mein_angebot: 'Dein Angebot (Einstellungen, Über dich)', ich: 'Dein Name (Einstellungen, Über dich)', absender: 'Deine Unterschrift (Einstellungen, Über dich)', meine_firma: 'Deine Firma (Einstellungen, Über dich)', telefon: 'Deine Telefonnummer (Einstellungen, Über dich)', buchungslink: 'Dein Buchungslink (Einstellungen, Über dich)', ansprechpartner: 'Ansprechpartner', vorname: 'Vorname', nachname: 'Nachname' };

export function anrede(l, kurz) {
  const h = l.geschlecht === 'm' ? 'Herr' : l.geschlecht === 'w' ? 'Frau' : '';
  if (h && l.nach) return kurz ? `Hallo ${h} ${l.nach}` : `Sehr geehrte${h === 'Herr' ? 'r' : ''} ${h} ${l.nach}`;
  return l.person ? `Guten Tag ${l.person}` : kurz ? 'Guten Tag' : 'Guten Tag';
}
const PH = /( ?)\{\{?\s*([a-z_]+)\s*\}?\}/g;
function woerter(l, s) {
  const link = s.buchungslink || '';
  return {
    anrede: anrede(l), anrede_kurz: anrede(l, true), firma: l.firma || l.name || '', ansprechpartner: l.person || '', vorname: l.vor || '', nachname: l.nach || '', name: l.person || l.name || '',
    branche: l.branche || '', ort: l.ort || '', website: (l.web || '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), sterne: l.sterne ? l.sterne.toLocaleString('de-DE', { maximumFractionDigits: 1 }) : '', bewertungen: l.sterne ? l.bewertungen.toLocaleString('de-DE') : '', leistung: l.leistung || '', termin: l.termin ? terminText(l.termin) : '',
    mein_angebot: s.angebot || '', ich: s.name || '', meine_firma: s.firma || '', absender: s.signatur || [s.name, s.firma].filter(Boolean).join('\n'), telefon: s.telefon || '', buchungslink: link,
    buchungssatz: link ? `\n\nHier können Sie sich direkt einen passenden Termin aussuchen: ${link}` : '', buchungssatz_kurz: link ? ` Hier können Sie direkt einen Termin wählen: ${link}` : '',
    quelle: l.vonMaps ? 'Ihrem öffentlichen Google-Eintrag' : l.quelle ? `dieser Quelle: ${l.quelle}` : 'öffentlichen Angaben Ihres Unternehmens', abmeldesatz: 'Wenn Sie keine weiteren Nachrichten von mir möchten, antworten Sie kurz mit „Nein danke“.',
  };
}
export function fuellen(text, l, s) { const w = woerter(l, s); return String(text || '').replace(PH, (m, sp, k) => (Object.hasOwn(w, k) ? (w[k] ? sp + w[k] : '') : m)).replace(/[ \t]+([,.])(?=\s|$)/g, '$1').trim(); }
/* Platzhalter, für die bei diesem Kunden nichts da ist. Der Satz hätte sonst eine Lücke. */
export const luecken = (text, l, s) => { const w = woerter(l, s); return [...new Set([...String(text || '').matchAll(PH)].map((m) => m[2]).filter((k) => PLATZNAME[k] && !w[k]))].map((k) => PLATZNAME[k]); };
/* Prüfung eigener Vorlagen */
export function textPruefen(v) { const w = []; for (const m of `${v.betreff || ''}\n${v.text || ''}`.matchAll(/\{\{?\s*([^{}]*?)\s*\}?\}/g)) if (!PLATZHALTER.includes(m[1]) && m[1] !== 'name') w.push(`Unbekannter Platzhalter {${m[1]}}.`); return [...new Set(w)]; }

export const EINWAENDE = [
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

export const SKRIPTE = [
  ['neu', 'Erstkontakt', 'Begrüßung: {anrede}, hier ist {ich}. Spreche ich mit der Person, die bei {firma} dafür zuständig ist?\nGrund: Ich biete {mein_angebot} und habe mir Ihren Auftritt angesehen.\nFragen: Wie machen Sie das bisher? Was klappt gut, was fehlt? Wer entscheidet darüber?\nAbschluss: Lassen Sie uns das in einem kurzen Termin genau anschauen. Passt Ihnen eher morgen oder übermorgen?'],
  ['ne', 'Endlich erreicht', 'Begrüßung: {anrede}, hier ist {ich}. Schön, dass es jetzt klappt, ich hatte es schon ein paarmal versucht.\nGrund: Es geht um {mein_angebot} für {firma}.\nFrage: Passt es gerade fünf Minuten, oder sollen wir einen festen Termin machen?\nAbschluss: Dann trage ich uns fest ein. Welche Uhrzeit ist Ihnen lieber?'],
  ['rueckruf', 'Rückruf', 'Begrüßung: {anrede}, hier ist {ich}, wie besprochen melde ich mich wieder.\nAnknüpfen: Letztes Mal ging es um {mein_angebot}. Was hat sich seitdem getan?\nAbschluss: Dann machen wir direkt den nächsten Schritt.'],
  ['verpasst', 'Termin verpasst', 'Begrüßung: {anrede}, hier ist {ich}. Wir hatten uns leider verpasst, das kann passieren.\nFrage: Wann passt es Ihnen besser?\nAbschluss: Ich schicke Ihnen den neuen Termin gleich als Bestätigung.'],
  ['angebot', 'Angebot besprechen', 'Begrüßung: {anrede}, hier ist {ich}. Ich wollte mit Ihnen kurz das Angebot durchgehen.\nKern: Was davon passt schon gut, wo haben Sie Fragen?\nFrage: Was spricht für Sie dagegen, das so umzusetzen?\nAbschluss: Dann bereite ich alles vor. Wann wollen wir starten?'],
  ['rueckhol', 'Rückhol', 'Begrüßung: {anrede}, hier ist {ich}. Wir hatten vor einiger Zeit Kontakt, damals hat es nicht gepasst.\nGrund: Ich wollte fragen, ob {mein_angebot} jetzt wieder interessant ist.\nAbschluss: Ein kurzer Blick ist unverbindlich. Wann passt es Ihnen?'],
].map(([id, titel, text]) => ({ id, titel, text }));

export const ERGEBNISSE = [['ne', 'Nicht erreicht', 'phone-missed'], ['er', 'Erreicht', 'phone'], ['te', 'Termin', 'calendar-check'], ['rr', 'Rückruf', 'clock'], ['ki', 'Kein Interesse', 'x'], ['fn', 'Falsche Nummer', 'phone-off']];
export const ergName = (k) => (ERGEBNISSE.find((e) => e[0] === k) || [])[1] || k;
export const BAUSTEINE = {
  ne: ['Mailbox besprochen', 'Klingelt durch', 'Besetzt', 'Zuständige Person nicht da'],
  er: ['Hat Interesse, möchte Infos', 'Bespricht es intern', 'Wünscht ein Angebot', 'Hat schon einen Anbieter'],
  te: ['Entscheider ist beim Termin dabei', 'Termin per Video'],
  rr: ['Hat gerade keine Zeit', 'Nachmittags besser erreichbar', 'Ist im Urlaub, danach anrufen'],
  ki: ['Hat schon einen Anbieter', 'Kein Budget', 'Kein Bedarf', 'Möchte keine Anrufe mehr'],
};
export const GRUENDE = ['Kein Bedarf', 'Hat schon einen Anbieter', 'Kein Budget', 'Zu teuer', 'Keine Zeit', 'Falscher Ansprechpartner', 'Später wieder', 'Sonstiges'];
export const STIMMUNGEN = ['freundlich', 'skeptisch', 'eilig', 'genervt'];
export const BEDARF = [['heute', 'Wie wird es heute gelöst?'], ['wichtig', 'Was ist am wichtigsten?'], ['budget', 'Budget'], ['wann', 'Bis wann?'], ['wer', 'Wer entscheidet mit?']];
export const CHECKLISTE = ['Ansprechpartner geklärt', 'Bedarf geklärt', 'Budget geklärt', 'Angebot geschickt', 'Angebot besprochen'];
export const TIPPS = ['Lächeln beim Wählen. Man hört es am Telefon.', 'Frag früh nach dem Termin: „Passt Ihnen eher morgen oder übermorgen?“', 'Nenne den Grund im ersten Satz.', 'Schau dir vor dem Anruf kurz die Google-Bewertungen an. Das ist ein guter Einstieg.', 'Steh beim Telefonieren auf. Die Stimme klingt wacher.', 'Notiere direkt nach dem Gespräch zwei Stichpunkte.', 'Ein Einwand ist oft eine Frage. Erst verstehen, dann antworten.', 'Ruf neue Leads schnell an. Dann weißt du noch, warum du sie ausgesucht hast.'];
