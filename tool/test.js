// Run: node --test tool/test.js
const test = require('node:test'), assert = require('node:assert');
const C = require('./core.js'), K = require('./kpi.js'), Cat = require('./catalog.js');

test('weekday comes from the date', () => {
  assert.equal(C.formatDate('2026-07-07'), 'Tuesday, July 7, 2026');
  assert.equal(C.formatDate('2026-07-07', 'short'), 'Tue · Jul 7');
  assert.equal(C.formatDate('2027-01-22', 'friendly'), 'January 22nd');
  assert.equal(C.parseDate('2026-02-30'), null);
});
test('links survive accents and emoji, and bad ones are rejected', () => {
  const g = { r: 'ABC234', n: 'Zoë & José 🎣', d: '2027-01-05', p: 3, x: 'fishing' };
  assert.equal(C.cleanGuest(C.decode(C.encode(g))).n, g.n);
  for (const bad of ['', '%%%', 'abc', C.encode([1]), C.encode('x')]) assert.equal(C.decode(bad), null);
  const c = C.cleanGuest({ r: '<b>', p: 'x', d: 'soon', cp: 'javascript:1', ce: 'a@b.com?bcc=x@y.com', o: 'no', b: 5 });
  assert.deepEqual([c.r, c.p, c.d, c.cp, c.ce, c.o, c.b], ['', 0, '', '', '', [], null]);
});
test('calendar times convert from Clearwater time, winter and summer', () => {
  const ics = (d) => C.ics([{ uid: '1', title: 'Trip, boat; two', date: d, time: '08:00', minutes: 300 }]);
  assert.match(ics('2027-01-05'), /DTSTART:20270105T130000Z\r\nDTEND:20270105T180000Z/);
  assert.match(ics('2026-07-07'), /DTSTART:20260707T120000Z/);
  assert.match(ics('2026-07-07'), /SUMMARY:Trip\\, boat\\; two/);
  assert.equal(C.easternOffset('2027-03-13'), -5); assert.equal(C.easternOffset('2027-03-14'), -4);
  assert.equal(C.easternOffset('2027-10-31'), -4); assert.equal(C.easternOffset('2027-11-07'), -5);
  const long = C.ics([{ uid: '1', title: 'é'.repeat(200), date: '2027-01-31' }]);
  assert.ok(long.split('\r\n').every((l) => Buffer.byteLength(l) <= 75));
  assert.match(long, /DTEND;VALUE=DATE:20270201/);
});
test('forecast reads the right day, converts units and copes with missing data', () => {
  assert.equal(C.readForecast({}, '2026-12-23'), null);
  assert.equal(C.readForecast({ properties: {} }, '2026-12-23'), null);
  const v = (uom, ...values) => ({ uom: 'wmoUnit:' + uom, values: values.map(([validTime, value]) => ({ validTime, value })) });
  const day = '2026-12-23T12:00:00+00:00/PT13H', before = '2026-12-22T12:00:00+00:00/PT13H';
  const properties = {
    maxTemperature: v('degC', [before, 30], [day, 20]), windSpeed: v('km_h-1', [before, 90], [day, 18.52], ['2026-12-23T18:00:00+00:00/PT1H', 27.78]),
    skyCover: v('percent', [day, 10]), weather: { values: [{ validTime: before, value: [{ weather: 'thunderstorms' }] }, { validTime: day, value: [{ weather: null }] }] }
  };
  assert.deepEqual(C.readForecast({ properties }, '2026-12-23'), { sky: 'Mostly sunny', hi: 68, rain: null, wind: 15, gust: null, storm: false });
  assert.equal(C.readForecast({ properties }, '2026-12-22').storm, true);
  assert.equal(C.readForecast({ properties }, '2026-12-24'), null);
  properties.windSpeed.uom = 'wmoUnit:m_s-1';
  assert.equal(C.readForecast({ properties }, '2026-12-23'), null, 'an unknown unit is never shown as knots');
});
test('KPIs', () => {
  const H = 36e5, now = 1.8e12, g = (t, operator) => ({ t, operator, seconds: 600 });
  const s = K.summary([g({ asked: now - H, sent: now }), g({ asked: now - 3 * H, sent: now, requested: now + H, booked: now + 3 * H }, 'A'), g({ sent: 5 })], now - 1);
  assert.deepEqual([s.sent, s.booked, s.conversion, s.reply, s.confirm, s.minutes], [2, 1, 0.5, 2 * H, 2 * H, 10]);
  assert.deepEqual(s.funnel.map((x) => x.count), [2, 1, 1, 1, 0]);
  assert.equal(K.summary([], 0).conversion, null);
  const m = K.setStage(g({ sent: 1, requested: 2, booked: 3 }), 'viewed', 9);
  assert.deepEqual(m.t, { sent: 1, viewed: 9 });
});
test('reminders', () => {
  const now = 1.8e12, base = { id: 'A', name: 'A', t: { sent: now }, done: {} };
  const keys = (g) => K.reminders([{ ...base, ...g }], '2027-01-10', now, C.addDays).map((r) => r.key + ' ' + r.due);
  assert.deepEqual(keys({ status: 'booked', date: '2027-01-11' }), ['reconfirm 2027-01-10', 'tripday 2027-01-10', 'followup 2027-01-12']);
  assert.deepEqual(keys({ status: 'sent', date: '2027-01-20' }), []);
  assert.deepEqual(keys({ status: 'completed', date: '2027-01-01' }), []);
  assert.deepEqual(keys({ status: 'booked', date: '2027-01-11', done: { followup: true, tripday: true } }), ['reconfirm 2027-01-10']);
});
test('catalog is complete', () => {
  assert.equal(C.phone(Cat.deskPhone), Cat.deskPhone);
  assert.ok(!Cat.operatorPhones()[Cat.deskPhone], 'the desk number must not be an operator number');
  const ids = new Set();
  for (const e of Cat.experiences) for (const o of e.options) {
    assert.ok(!ids.has(o.id), o.id); ids.add(o.id);
    assert.ok(o.name && o.operator && o.desc && o.slots.length && o.minutes && o.dock.name && (o.price.amount || o.price.text), o.id);
    for (const s of o.slots) assert.ok(!s.time || C.validTime(s.time));
  }
});
