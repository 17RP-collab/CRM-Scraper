/* Datum und Zeit, deutsche Feiertage */
export const TAG = 864e5;
export const tagStart = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const plusTage = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const gleicherTag = (a, b) => !!a && !!b && new Date(a).toDateString() === new Date(b).toDateString();
export const tagDiff = (t, now = Date.now()) => Math.round((tagStart(t) - tagStart(now)) / TAG);
export const wocheStart = (d = new Date()) => plusTage(tagStart(d), -((new Date(d).getDay() + 6) % 7));
export const monatStart = (d = new Date()) => new Date(new Date(d).getFullYear(), new Date(d).getMonth(), 1);
export const minuten = (s) => { const [h, m] = String(s || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
export const lokalIso = (d) => { const x = new Date(d); return new Date(x - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
export const tagKey = (d = new Date()) => lokalIso(d).slice(0, 10);

export function feiertage(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, L = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * L) / 451), mo = Math.floor((h + L - 7 * m + 114) / 31), da = ((h + L - 7 * m + 114) % 31) + 1;
  const o = (n) => new Date(y, mo - 1, da + n);
  return [new Date(y, 0, 1), o(-2), o(1), new Date(y, 4, 1), o(39), o(50), new Date(y, 9, 3), new Date(y, 11, 25), new Date(y, 11, 26)].map((x) => x.toDateString());
}
export const istFeiertag = (d) => feiertage(new Date(d).getFullYear()).includes(new Date(d).toDateString());
export const istFrei = (d) => { const w = new Date(d).getDay(); return w === 0 || w === 6 || istFeiertag(d); };
export const naechsterWerktag = (d = new Date()) => { let x = plusTage(tagStart(d), 1); while (istFrei(x)) x = plusTage(x, 1); return x; };
export const abWerktag = (d) => { let x = tagStart(d); while (istFrei(x)) x = plusTage(x, 1); return x; };

/* Sprache der Oberfläche. Texte an Kunden richten sich nach der Vorlagensprache (terminText und fmtIn mit eigener Angabe). */
export const sprache = { en: false, ort: 'de-DE' };
export function zeitSprache(en) { sprache.en = !!en; sprache.ort = en ? 'en-GB' : 'de-DE'; }
const formate = (ort) => { const f = (o) => new Intl.DateTimeFormat(ort, o); return { d: f({ day: '2-digit', month: '2-digit' }), dj: f({ day: '2-digit', month: '2-digit', year: 'numeric' }), t: f({ hour: '2-digit', minute: '2-digit' }), wl: f({ weekday: 'long', day: 'numeric', month: 'long' }), wk: f({ weekday: 'short', day: '2-digit', month: '2-digit' }), w: f({ weekday: 'long' }), m: f({ month: 'long', year: 'numeric' }) }; }, F = { de: formate('de-DE'), en: formate('en-GB') };
export const fmtIn = (en, k, d) => { const t = d ? new Date(d) : NaN; return Number.isNaN(+t) ? '' : F[en ? 'en' : 'de'][k].format(t); };
export const fmt = Object.fromEntries(Object.keys(F.de).map((k) => [k, (d) => fmtIn(sprache.en, k, d)]));
const w = (de, en) => (sprache.en ? en : de);
export const wann = (t, now = Date.now()) => { const n = tagDiff(t, now), u = fmt.t(t); return n === 0 ? `${w('heute', 'today')} ${u}` : n === 1 ? `${w('morgen', 'tomorrow')} ${u}` : n === -1 ? `${w('gestern', 'yesterday')} ${u}` : `${n > 1 && n < 7 ? fmt.w(t) : fmt.d(t)} ${u}`; };
export const vor = (t, now = Date.now()) => { const n = -tagDiff(t, now); return n <= 0 ? w('heute', 'today') : n === 1 ? w('gestern', 'yesterday') : w(`vor ${n} Tagen`, `${n} days ago`); };
export const terminText = (t, en = sprache.en) => { const x = (k) => fmtIn(en, k, t); return !t ? '' : en ? `on ${x('w')}, ${x('dj')} at ${x('t')}` : `am ${x('w')}, ${x('dj')} um ${x('t')} Uhr`; };
export const ohneAm = (t) => t.replace(/^(am|on) /, '');

/* Anrufzeiten: leer = passt, sonst der Grund */
export function ruhezeit(s, d = new Date()) {
  const m = d.getHours() * 60 + d.getMinutes();
  if (d.getDay() === 0) return 'Heute ist Sonntag.';
  if (istFeiertag(d)) return 'Heute ist ein Feiertag.';
  if (m < minuten(s.anrufVon)) return `Es ist vor ${s.anrufVon} Uhr.`;
  if (m >= minuten(s.anrufBis)) return `Es ist nach ${s.anrufBis} Uhr.`;
  return '';
}
/* Rückruf mit einem Tipp: nur Zeiten, an denen man anrufen darf */
export function rueckrufZeiten(s, now = new Date()) {
  const um = (d, h) => { const x = new Date(d); x.setHours(h, 0, 0, 0); return x; }, r = [];
  const ok = (d) => d.getDay() !== 0 && !istFeiertag(d);
  const bald = new Date(+now + 36e5); bald.setMinutes(Math.ceil(bald.getMinutes() / 5) * 5, 0, 0);
  const inZeit = (d) => { const m = d.getHours() * 60 + d.getMinutes(); return m >= minuten(s.anrufVon) && m < minuten(s.anrufBis); };
  if (ok(now) && gleicherTag(bald, now) && inZeit(bald)) r.push(['In 1 Stunde', +bald]);
  if (ok(now) && +um(now, 17) > +now + 15 * 6e4) r.push(['Heute 17 Uhr', +um(now, 17)]);
  let n = 1; while (!ok(plusTage(now, n))) n++;
  const x = plusTage(now, n), name = n === 1 ? 'Morgen' : fmt.w(x);
  r.push([`${name} 10 Uhr`, +um(x, 10)], [`${name} 17 Uhr`, +um(x, 17)]);
  let m = 1; while (plusTage(now, m).getDay() !== 1 || !ok(plusTage(now, m))) m++;
  if (m !== n) r.push([`${m > 6 ? fmt.wk(plusTage(now, m)) : 'Montag'} 10 Uhr`, +um(plusTage(now, m), 10)]);
  return r;
}
/* freie Zeiten eines Tages */
export function freieZeiten(tag, belegt, { von = '09:00', bis = '18:00', schritt = 30, dauer = 30, puffer = 0 } = {}, now = Date.now()) {
  const out = [], t0 = +tagStart(tag);
  for (let m = minuten(von); m + dauer <= minuten(bis); m += schritt) {
    const s = new Date(t0); s.setMinutes(m); const e = +s + dauer * 6e4;
    if (+s < now || belegt.some((b) => b.s - puffer * 6e4 < e && b.e + puffer * 6e4 > +s)) continue;
    out.push(+s);
  }
  return out;
}
