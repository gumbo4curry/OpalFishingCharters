/*
 * CORE: dates, private links, calendar files and forecast. Shared by the guest page and the desk.
 */
var OpalCore = (function () {
  'use strict';
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  var LAT = 27.97, LON = -82.83; // Clearwater Beach

  // ---------- dates ----------
  // The weekday is always worked out from the date, never typed, so the two can't disagree.
  function parseDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3], 12);
    return d.getMonth() === +m[2] - 1 && d.getDate() === +m[3] ? d : null;
  }
  function toISO(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  // "Today" at the resort, whatever time zone the viewer's phone is in.
  function today() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  }
  function addDays(iso, n) { var d = parseDate(iso); d.setDate(d.getDate() + n); return toISO(d); }
  function daysUntil(iso) { return Math.round((parseDate(iso) - parseDate(today())) / 864e5); }
  function ordinal(n) { var t = n % 100; return n + (t > 10 && t < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }
  function formatDate(iso, style) {
    var d = parseDate(iso);
    if (!d) return '';
    var day = DAYS[d.getDay()], month = MONTHS[d.getMonth()];
    if (style === 'short') return day.slice(0, 3) + ' · ' + month.slice(0, 3) + ' ' + d.getDate();
    if (style === 'friendly') return month + ' ' + ordinal(d.getDate());
    return day + ', ' + month + ' ' + d.getDate() + ', ' + d.getFullYear();
  }
  function formatTime(t) {
    if (!validTime(t)) return '';
    var h = +t.slice(0, 2);
    return ((h % 12) || 12) + t.slice(2) + (h < 12 ? ' AM' : ' PM');
  }
  function validTime(t) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(t || ''); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function numberWord(n) { return NUMBERS[n] || String(n); }
  function capital(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function people(n, noun) { return n + ' ' + noun + (n === 1 ? '' : 's'); }

  // US Eastern offset in hours: second Sunday of March to first Sunday of November is daylight time.
  function easternOffset(iso) {
    var d = parseDate(iso), y = d.getFullYear();
    var start = new Date(y, 2, 1, 12); start.setDate(1 + (7 - start.getDay()) % 7 + 7);
    var end = new Date(y, 10, 1, 12); end.setDate(1 + (7 - end.getDay()) % 7);
    return d >= start && d < end ? -4 : -5;
  }
  // Sunset at Clearwater Beach (NOAA's short equation), within a minute or two.
  function sunset(iso) {
    var d = parseDate(iso);
    if (!d) return '';
    var n = Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 1)) / 864e5);
    var g = 2 * Math.PI / 365 * (n + 0.25), r = Math.PI / 180;
    var eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    var dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    var ha = Math.acos(Math.cos(90.833 * r) / (Math.cos(LAT * r) * Math.cos(dec)) - Math.tan(LAT * r) * Math.tan(dec)) / r;
    var min = Math.round(720 - 4 * LON + 4 * ha - eq + 60 * easternOffset(iso));
    return pad(Math.floor(min / 60)) + ':' + pad(min % 60);
  }

  // ---------- private links ----------
  // Guest details travel after the "#". Browsers never send that part to the web server,
  // so nothing about the guest is stored online. Anyone holding the link can still read it.
  function encode(obj) {
    var bytes = new TextEncoder().encode(JSON.stringify(obj)), s = '';
    bytes.forEach(function (b) { s += String.fromCharCode(b); });
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decode(text) {
    try {
      var s = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
      var o = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(s, function (c) { return c.charCodeAt(0); })));
      return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
    } catch (e) { return null; }
  }
  // Links can be edited by anyone, so every field is checked before it is used.
  function str(v, max) { return typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max) : ''; }
  function phone(v) { var d = String(v == null ? '' : v).replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return /^[2-9]\d{9}$/.test(d) ? d : ''; }
  function email(v) { v = str(v, 120); return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(v) ? v : ''; }
  function party(v) { v = Math.floor(+v); return v >= 1 && v <= 99 ? v : 0; }
  function ref(v) { return typeof v === 'string' && /^[A-Z0-9]{6}$/.test(v) ? v : ''; }
  function isoDate(v) { return typeof v === 'string' && parseDate(v) ? v : ''; }

  function cleanGuest(o) {
    if (!o) return null;
    var b = o.b && typeof o.b === 'object' ? { o: str(o.b.o, 30), t: validTime(o.b.t) ? o.b.t : '', c: str(o.b.c, 40) } : null;
    return {
      r: ref(o.r), n: str(o.n, 60), d: isoDate(o.d), p: party(o.p), x: str(o.x, 20),
      o: Array.isArray(o.o) ? o.o.map(function (x) { return str(x, 30); }).slice(0, 10) : [],
      m: str(o.m, 400), cn: str(o.cn, 60), cp: phone(o.cp), ct: phone(o.ct), ce: email(o.ce), b: b && b.o ? b : null
    };
  }
  function cleanRequest(o) {
    if (!o) return null;
    var at = typeof o.at === 'number' && o.at > 1.7e12 && o.at < Date.now() + 864e5 ? Math.min(o.at, Date.now()) : Date.now();
    return { r: ref(o.r), n: str(o.n, 60), d: isoDate(o.d), p: party(o.p), x: str(o.x, 20), o: str(o.o, 30), s: str(o.s, 40), alt: isoDate(o.alt), m: str(o.m, 400), at: at };
  }
  function newRef() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', out = '';
    crypto.getRandomValues(new Uint8Array(6)).forEach(function (b) { out += chars[b % 32]; });
    return out;
  }
  function fmtPhone(d) { return '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6); }

  // ---------- maps ----------
  function directions(query) {
    return 'https://www.google.com/maps/dir/?api=1&origin=' + encodeURIComponent('Opal Sands Resort, 430 S Gulfview Blvd, Clearwater Beach, FL 33767') + '&destination=' + encodeURIComponent(query);
  }

  // ---------- calendar ----------
  // ev: {uid, title, date, time?, minutes?, location?, details?, alarms?: [minutes before]}. No time = all-day event.
  function icsText(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  function fold(line) { // calendar files allow at most 75 bytes per line
    var out = '', len = 0, enc = new TextEncoder();
    Array.from(line).forEach(function (ch) {
      var n = enc.encode(ch).length;
      if (len + n > 73) { out += '\r\n '; len = 1; }
      out += ch; len += n;
    });
    return out;
  }
  function utcStamp(date, time, plus) {
    var d = parseDate(date);
    var ms = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), +time.slice(0, 2) - easternOffset(date), +time.slice(3) + (plus || 0));
    return new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
  }
  function span(ev) {
    if (ev.time) return [utcStamp(ev.date, ev.time), utcStamp(ev.date, ev.time, ev.minutes || 60)];
    return [ev.date.replace(/-/g, ''), addDays(ev.date, 1).replace(/-/g, '')];
  }
  function ics(events) {
    var now = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
    var out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Opal Concierge//Guest Pages//EN', 'CALSCALE:GREGORIAN'];
    events.forEach(function (ev) {
      var s = span(ev), kind = ev.time ? ':' : ';VALUE=DATE:';
      out.push('BEGIN:VEVENT', 'UID:' + ev.uid, 'DTSTAMP:' + now, 'DTSTART' + kind + s[0], 'DTEND' + kind + s[1], 'SUMMARY:' + icsText(ev.title));
      if (ev.location) out.push('LOCATION:' + icsText(ev.location));
      if (ev.details) out.push('DESCRIPTION:' + icsText(ev.details));
      (ev.alarms || []).forEach(function (m) { out.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText(ev.title), 'TRIGGER:-PT' + m + 'M', 'END:VALARM'); });
      out.push('END:VEVENT');
    });
    out.push('END:VCALENDAR');
    return out.map(fold).join('\r\n') + '\r\n';
  }
  function googleCalendar(ev) {
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(ev.title) + '&dates=' + span(ev).join('/') +
      '&location=' + encodeURIComponent(ev.location || '') + '&details=' + encodeURIComponent(ev.details || '');
  }
  function download(name, text, type) {
    var a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: type }));
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  // ---------- forecast (US National Weather Service: free, public, no key; only the beach's coordinates are sent) ----------
  var FORECAST_DAYS = 7; // the service looks about a week ahead
  var POINT_URL = 'https://api.weather.gov/points/' + LAT + ',' + LON;
  // "2026-12-22T12:00:00+00:00/PT13H" -> [start, end] in milliseconds
  function interval(text) {
    var p = String(text).split('/'), start = Date.parse(p[0]), d = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/.exec(p[1] || '');
    return isNaN(start) || !d ? null : [start, start + ((+d[1] || 0) * 1440 + (+d[2] || 0) * 60 + (+d[3] || 0)) * 6e4];
  }
  // Boils the service's hour-by-hour data down to one day, 6 AM to 8 PM at the resort.
  function readForecast(json, iso) {
    var props = json && json.properties, d = parseDate(iso);
    if (!props || !d) return null;
    var midnight = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), -easternOffset(iso)), from = midnight + 6 * 36e5, to = midnight + 20 * 36e5;
    function during(name) {
      var list = props[name] && Array.isArray(props[name].values) ? props[name].values : [];
      return list.filter(function (v) { var t = v && interval(v.validTime); return t && t[0] < to && t[1] > from; }).map(function (v) { return v.value; });
    }
    function numbers(name, unit) {
      return props[name] && props[name].uom === 'wmoUnit:' + unit ? during(name).filter(function (v) { return typeof v === 'number'; }) : [];
    }
    function max(a, scale) { return a.length ? Math.round(scale(Math.max.apply(null, a))) : null; }
    function f(c) { return c * 9 / 5 + 32; }
    function knots(k) { return k / 1.852; }
    function same(n) { return n; }
    var hi = max(numbers('maxTemperature', 'degC'), f), wind = max(numbers('windSpeed', 'km_h-1'), knots), rain = max(numbers('probabilityOfPrecipitation', 'percent'), same);
    if (hi === null) hi = max(numbers('temperature', 'degC'), f);
    if (hi === null || wind === null) return null;
    var kinds = [].concat.apply([], during('weather')).map(function (w) { return w && w.weather || ''; }).join(' ');
    var clouds = numbers('skyCover', 'percent'), cover = clouds.length ? clouds.reduce(function (s, n) { return s + n; }, 0) / clouds.length : null;
    var storm = /thunder/.test(kinds), wet = /rain|drizzle/.test(kinds) && rain !== null && rain >= 30;
    var sky = storm ? 'Chance of storms' : wet ? 'Chance of rain' : /fog/.test(kinds) ? 'Some fog' : cover === null ? 'Forecast' : cover < 25 ? 'Mostly sunny' : cover < 65 ? 'Partly cloudy' : 'Mostly cloudy';
    return { sky: sky, hi: hi, rain: rain, wind: wind, gust: max(numbers('windGust', 'km_h-1'), knots), storm: storm };
  }
  // A plain-English reading, not a go/no-go call. The captain always decides.
  function seaNote(f) {
    if (f.storm) return 'Storms are possible. Your captain makes the final call.';
    if (f.wind >= 20) return 'Windy. Small boats may stay in or reschedule.';
    if (f.wind >= 14) return 'Breezy, so expect some chop on open water.';
    return 'Light to moderate wind. Good conditions for most trips.';
  }
  function forecast(iso) {
    var n = daysUntil(iso);
    if (n < 0) return Promise.resolve({ state: 'past' });
    if (n >= FORECAST_DAYS) return Promise.resolve({ state: 'early', from: addDays(iso, 1 - FORECAST_DAYS) });
    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 12000);
    function get(url) {
      return fetch(url, { signal: ctl.signal, referrerPolicy: 'no-referrer' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    }
    return get(POINT_URL)
      .then(function (p) {
        var url = String(p.properties.forecastGridData);
        if (url.indexOf('https://api.weather.gov/') !== 0) throw new Error('Unexpected address');
        return get(url);
      })
      .then(function (j) { var f = readForecast(j, iso); return f ? { state: 'ok', f: f } : { state: 'error' }; })
      .catch(function () { return { state: 'error' }; })
      .finally(function () { clearTimeout(timer); });
  }

  // ---------- page building ----------
  function el(tag, props, kids) { // text always goes in as text, never as HTML
    var n = document.createElement(tag);
    for (var k in props || {}) {
      if (props[k] == null || props[k] === false) continue;
      if (k === 'text') n.textContent = props[k];
      else if (k === 'on') for (var e in props.on) n.addEventListener(e, props.on[e]);
      else if (k === 'value') n.value = props[k];
      else n.setAttribute(k, props[k] === true ? '' : props[k]);
    }
    [].concat(kids || []).forEach(function (c) { if (c != null && c !== false) n.append(c); });
    return n;
  }
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return oldCopy(text); });
    return Promise.resolve(oldCopy(text));
  }
  function oldCopy(text) {
    var t = el('textarea', { style: 'position:fixed;opacity:0' }); t.value = text;
    (document.querySelector('dialog[open]') || document.body).append(t); t.select();
    var ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* reported by the caller */ }
    t.remove(); return ok;
  }

  return {
    parseDate: parseDate, toISO: toISO, today: today, addDays: addDays, daysUntil: daysUntil, formatDate: formatDate, formatTime: formatTime, validTime: validTime,
    numberWord: numberWord, capital: capital, people: people, sunset: sunset, easternOffset: easternOffset,
    encode: encode, decode: decode, cleanGuest: cleanGuest, cleanRequest: cleanRequest, newRef: newRef, phone: phone, email: email, party: party, fmtPhone: fmtPhone,
    directions: directions, ics: ics, googleCalendar: googleCalendar, download: download,
    forecast: forecast, readForecast: readForecast, seaNote: seaNote, el: el, copy: copy
  };
})();
if (typeof module !== 'undefined') module.exports = OpalCore;
