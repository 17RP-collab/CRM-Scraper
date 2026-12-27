/* Kunden-Projekte: ein Projekt und seine Teile (Aufgaben, Ideen, Stimmen, Dateien, Kommentare, Kosten, Personen).
 * Jeder Teil ist ein eigener Datensatz { id, p: Projekt, art, … }. So können zwei Leute gleichzeitig arbeiten, ohne sich etwas zu überschreiben. */
export const PHASEN = [['idee', 'Idee'], ['briefing', 'Briefing'], ['dreh', 'Dreh'], ['schnitt', 'Schnitt'], ['freigabe', 'Freigabe'], ['live', 'Online'], ['fertig', 'Abgeschlossen']];
export const STAENDE = [['offen', 'Offen'], ['arbeit', 'In Arbeit'], ['fertig', 'Fertig']];
export const FREI = { '': 'Noch nicht geschickt', warten: 'Wartet auf den Kunden', ok: 'Freigegeben', aendern: 'Änderung gewünscht' };
export const ROLLEN = { besitzer: 'Besitzer', bearbeiten: 'Kann bearbeiten', lesen: 'Kann nur ansehen' };
/* Die üblichen Schritte bei einem UGC-Auftrag: Text, Tage nach dem Start */
export const UGC = [['Briefing und Wünsche vom Kunden einholen', 1], ['Produkt zuschicken lassen', 3], ['Ideen und Skript schreiben', 5], ['Drehen', 9], ['Schneiden, Untertitel und Formate', 12], ['Freigabe vom Kunden holen', 14], ['Fertige Videos übergeben', 16], ['Nutzungsrechte eintragen und Rechnung schreiben', 16]];
export const MAX_DATEI = 2e8;
const t = (v, n = 200) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n), tag = (v) => (/^\d{4}-\d\d-\d\d$/.test(v || '') ? v : ''), z = (v, a = -1e9, b = 1e9) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : 0), von = (L, v, sonst) => (L.some(([k]) => k === v) ? v : sonst), kenn = (v) => (/^[\w|-]{1,120}$/.test(v || '') ? v : '');
/* Vorschaubild: nur ein kleines JPEG, sonst nichts */
export const bildOk = (v) => (typeof v === 'string' && v.length < 40000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(v) ? v : '');
/* Was von anderen kommt, wird auf bekannte Felder in erwarteter Form gebracht */
const ART = {
  aufgabe: (r) => ({ t: t(r.t, 300), n: t(r.n, 2000), st: von(STAENDE, r.st, 'offen'), wer: kenn(r.wer), am: tag(r.am), pos: z(r.pos) }),
  idee: (r) => ({ t: t(r.t, 200), n: t(r.n, 4000), farbe: z(r.farbe, 0, 5) }), stimme: (r) => ({ i: kenn(r.i), w: r.w === 1 ? 1 : 0 }),
  datei: (r) => ({ n: t(r.n, 160), frei: Object.hasOwn(FREI, r.frei || '') ? r.frei || '' : '', freiAm: z(r.freiAm, 0, 1e14), freiN: t(r.freiN, 1000) }),
  version: (r) => ({ d: kenn(r.d), n: t(r.n, 160), typ: t(r.typ, 80), g: z(r.g, 0, 1e10), note: t(r.note, 500), th: bildOk(r.th) }),
  komm: (r) => ({ t: t(r.t, 4000), zu: kenn(r.zu) }), person: (r) => ({ n: t(r.n, 60), uid: kenn(r.uid), rolle: Object.hasOwn(ROLLEN, r.rolle) ? r.rolle : 'bearbeiten', ab: r.ab ? 1 : 0 }), kosten: (r) => ({ t: t(r.t, 200), b: z(r.b), am: tag(r.am) }),
};
export function teilRein(r) { if (!r || typeof r !== 'object' || !kenn(r.id) || !kenn(r.p) || !Number.isFinite(r.u)) return null; if (r.x) return { id: r.id, p: r.p, x: 1, u: r.u, ...(r.alt && Object.hasOwn(ART, r.alt.art) ? { am: z(r.am, 0, 1e14), alt: { id: r.id, p: r.p, art: r.alt.art, von: kenn(r.alt.von), ts: z(r.alt.ts, 0, 1e14), ...ART[r.alt.art](r.alt) } } : {}) }; if (!Object.hasOwn(ART, r.art)) return null; if (r.art === 'version' && r.id !== `dat_${r.id.slice(4)}`) return null; return { id: r.id, p: r.p, art: r.art, von: kenn(r.von), ts: z(r.ts, 0, 1e14), ...ART[r.art](r), u: r.u }; }
export function projektRein(r) { if (!r || typeof r !== 'object' || !kenn(r.id) || !Number.isFinite(r.u)) return null; if (r.x) return { id: r.id, x: 1, u: r.u }; return { id: r.id, name: t(r.name, 120), kn: t(r.kn, 120), phase: von(PHASEN, r.phase, 'idee'), info: t(r.info, 8000), ab: tag(r.ab), bis: tag(r.bis), ts: z(r.ts, 0, 1e14), u: r.u, ...(r.budget != null ? { budget: z(r.budget, 0) } : {}) }; }
export const gueltig = (p) => !!(p && !p.x && typeof p.name === 'string');
export const projekte = (S) => Object.values(S.projekte).filter(gueltig).sort((a, b) => (a.phase === 'fertig') - (b.phase === 'fertig') || (a.bis || '9').localeCompare(b.bis || '9') || (b.ts || 0) - (a.ts || 0));
const teile = (S) => Object.values(S.pteile).filter((r) => !r.x && Object.hasOwn(ART, r.art));
/* Alles zu einem Projekt, fertig sortiert. ich: eigene Kennung */
export function lies(S, id, ich = '') {
  const T = teile(S).filter((r) => r.p === id), art = (a) => T.filter((r) => r.art === a), st = art('stimme').filter((s) => s.w), ver = art('version').sort((a, b) => b.ts - a.ts), komm = art('komm').sort((a, b) => a.ts - b.ts), aufgaben = art('aufgabe').sort((a, b) => (a.pos || 0) - (b.pos || 0) || (a.am || '9').localeCompare(b.am || '9') || a.ts - b.ts);
  return { p: S.projekte[id], aufgaben, ideen: art('idee').map((i) => ({ ...i, stimmen: st.filter((s) => s.i === i.id).length, meine: st.some((s) => s.i === i.id && s.von === ich) })).sort((a, b) => b.stimmen - a.stimmen || b.ts - a.ts), dateien: art('datei').map((d) => ({ ...d, V: ver.filter((v) => v.d === d.id), komm: komm.filter((k) => k.zu === d.id) })).sort((a, b) => ((b.V[0] || b).ts || 0) - ((a.V[0] || a).ts || 0)), komm, personen: art('person').filter((x) => !x.ab).map((x) => ({ ...x, id: x.von })), kosten: art('kosten').sort((a, b) => String(b.am).localeCompare(String(a.am))), anteil: aufgaben.length ? Math.round((aufgaben.filter((a) => a.st === 'fertig').length / aufgaben.length) * 100) : 0 };
}
/* Offene Aufgaben mit Termin aus allen laufenden Projekten, für „Heute“ */
export function faellig(S, bis, ich) { return teile(S).filter((r) => r.art === 'aufgabe' && r.st !== 'fertig' && r.am && r.am <= bis && (!r.wer || r.wer === ich) && gueltig(S.projekte[r.p]) && S.projekte[r.p].phase !== 'fertig').sort((a, b) => a.am.localeCompare(b.am)); }
export const bild = (typ) => /^image\/(png|jpe?g|webp|gif|avif)$/.test(typ || ''), video = (typ) => /^video\/(mp4|webm|quicktime|ogg)$/.test(typ || '');
