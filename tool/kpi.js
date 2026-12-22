/*
 * KPIs and reminders. Pure functions: guests in, numbers out, so they are easy to test.
 */
var OpalKpi = (function () {
  'use strict';
  var STAGES = ['sent', 'viewed', 'requested', 'booked', 'completed'];
  var LABELS = { sent: 'Sent', viewed: 'Viewed', requested: 'Requested', booked: 'Booked', completed: 'Completed', closed: "Didn't book" };
  var HOUR = 36e5, DAY = 24 * HOUR;

  function median(a) {
    if (!a.length) return null;
    a = a.slice().sort(function (x, y) { return x - y; });
    var m = a.length >> 1;
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  // Furthest stage a guest reached. A guest who booked counts as viewed and requested too.
  function reached(g) {
    for (var i = STAGES.length - 1; i > 0; i--) if (g.t[STAGES[i]]) return i;
    return 0;
  }
  // Moves a guest to a stage. Going back clears the later stamps, so a mis-click can't skew the numbers.
  function setStage(g, stage, now) {
    if (stage === 'closed') { g.t.closed = now; g.status = stage; return g; }
    delete g.t.closed;
    var i = STAGES.indexOf(stage);
    STAGES.forEach(function (s, j) { if (j > i) delete g.t[s]; });
    if (!g.t[stage]) g.t[stage] = now;
    g.status = stage;
    return g;
  }
  function gaps(list, from, to) {
    return list.filter(function (g) { return g.t[from] && g.t[to] && g.t[to] >= g.t[from]; }).map(function (g) { return g.t[to] - g.t[from]; });
  }
  function summary(guests, since) {
    var list = guests.filter(function (g) { return g.t.sent >= (since || 0); });
    var booked = list.filter(function (g) { return g.t.booked; });
    var ops = {};
    booked.forEach(function (g) { var k = g.operator || 'Not recorded'; ops[k] = (ops[k] || 0) + 1; });
    var timed = list.filter(function (g) { return g.seconds > 0; });
    return {
      sent: list.length, booked: booked.length,
      conversion: list.length ? booked.length / list.length : null,
      reply: median(gaps(list, 'asked', 'sent')),       // guest asked -> page sent
      confirm: median(gaps(list, 'requested', 'booked')), // guest requested -> booked
      minutes: timed.length ? timed.reduce(function (s, g) { return s + g.seconds; }, 0) / timed.length / 60 : null,
      funnel: STAGES.map(function (s, i) { return { stage: s, label: LABELS[s], count: list.filter(function (g) { return reached(g) >= i; }).length }; }),
      operators: Object.keys(ops).map(function (k) { return { label: k, count: ops[k] }; }).sort(function (a, b) { return b.count - a.count || (a.label < b.label ? -1 : 1); })
    };
  }

  // What needs doing. today is YYYY-MM-DD at the resort; addDays comes from core.js.
  function reminders(guests, today, now, addDays) {
    var out = [];
    guests.forEach(function (g) {
      function add(key, due, text) { if (!(g.done && g.done[key])) out.push({ id: g.id, key: key, due: due, name: g.name, text: text }); }
      var op = g.operator || 'the operator';
      if (g.status === 'requested') add('confirm-' + g.t.requested, today, 'Book ' + (g.requestName || 'their request') + ' and confirm with the guest');
      if ((g.status === 'sent' || g.status === 'viewed')) {
        if (g.date && g.date < today) add('passed', today, 'Trip date has passed without a booking. Close it out');
        else if (now - g.t.sent > DAY) add('nudge', today, 'No request yet. Check in with the guest');
      }
      if (g.status === 'booked' && g.date) {
        if (g.date >= today) {
          add('reconfirm', addDays(g.date, -1), 'Reconfirm with ' + op);
          add('tripday', addDays(g.date, -1), 'Send the guest their trip-day link');
        }
        add('followup', addDays(g.date, 1), 'Ask how it went, then mark completed');
      }
    });
    return out.sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : a.name < b.name ? -1 : 1; });
  }
  function duration(ms) {
    if (ms === null) return '–';
    var m = Math.round(ms / 6e4);
    if (m < 60) return m + ' min';
    if (m < 1440) return Math.floor(m / 60) + ' hr' + (m % 60 ? ' ' + m % 60 + ' min' : '');
    var h = Math.round(m / 60);
    return Math.floor(h / 24) + ' d' + (h % 24 ? ' ' + h % 24 + ' hr' : '');
  }
  return { STAGES: STAGES, LABELS: LABELS, DAY: DAY, median: median, reached: reached, setStage: setStage, summary: summary, reminders: reminders, duration: duration };
})();
if (typeof module !== 'undefined') module.exports = OpalKpi;
