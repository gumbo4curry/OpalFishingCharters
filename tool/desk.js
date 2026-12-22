/*
 * CONCIERGE DESK: page builder, request tracker, reminders and KPIs.
 * Everything is saved in this browser only (localStorage). Nothing is uploaded.
 */
(function () {
  'use strict';
  var C = OpalCore, K = OpalKpi, Cat = OpalCatalog, el = C.el;
  var KEY = 'opal-desk-v1', PUBLIC = 'https://gumbo4curry.github.io/OpalFishingCharters/';
  var main = document.getElementById('main'), dlg = document.getElementById('dlg');
  var tab = 'today', draft = null, built = null, filter = { q: '', status: '' }, period = 30, storageOk = true;

  // ---------- saved data ----------
  function blank() { return { v: 1, settings: { name: 'Opal Sands Concierge', phone: Cat.deskPhone, text: '', email: '' }, guests: [], timer: null, backup: 0 }; }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      return raw ? tidy(JSON.parse(raw)) : blank();
    } catch (e) { storageOk = false; return blank(); }
  }
  // Used for saved data and for imported backups, so a damaged file can't break the desk.
  function tidy(s) {
    if (!s || s.v !== 1 || !Array.isArray(s.guests)) throw new Error('Not a desk backup');
    var out = blank(), set = s.settings || {};
    out.settings = { name: String(set.name || '').slice(0, 60), phone: C.phone(set.phone) || Cat.deskPhone, text: C.phone(set.text), email: C.email(set.email) };
    out.guests = s.guests.filter(function (g) { return g && /^[A-Z0-9]{6}$/.test(g.id) && g.t && typeof g.t.sent === 'number' && Cat.experience(g.exp) && K.LABELS[g.status]; });
    out.timer = s.timer && typeof s.timer.start === 'number' ? s.timer : null;
    out.backup = +s.backup || 0;
    return out;
  }
  var state = load();
  // Read again before every change: a guest's request opens in a second tab that shares this data.
  function update(fn) {
    var now = load(), previous = state;
    if (!storageOk) now = previous;
    fn(now);
    try { localStorage.setItem(KEY, JSON.stringify(now)); state = now; }
    catch (e) { toast("This couldn't be saved. Your browser may be blocking storage or out of space."); state = previous; return false; }
    return true;
  }
  function find(s, id) { return s.guests.filter(function (g) { return g.id === id; })[0]; }
  function change(id, fn) { return update(function (s) { var g = find(s, id); if (g) fn(g); }); }
  window.addEventListener('storage', function (e) { if (e.key === KEY) { state = load(); if (tab !== 'new' && tab !== 'settings' && !dlg.open) render(); } });

  // ---------- helpers ----------
  var toastTimer;
  function toast(t) { var n = document.getElementById('toast'); n.textContent = t; n.hidden = false; if (dlg.open) dlg.append(n); else document.body.append(n); clearTimeout(toastTimer); toastTimer = setTimeout(function () { n.hidden = true; }, 4500); }
  function btn(text, fn, cls, more) { var p = { type: 'button', class: 'btn ' + (cls || ''), text: text, on: { click: fn } }; for (var k in more) p[k] = more[k]; return el('button', p); }
  function f(label, input, help, full) { return el('label', { class: 'f' + (full ? ' full' : '') }, [el('span', { text: label }), input, help && el('small', { text: help })]); }
  function select(props, items, value) { var s = el('select', props, items.map(function (i) { return el('option', { value: i[0], text: i[1] }); })); s.value = value; return s; }
  function canReceive(s) { return !!(s.text || s.email); }
  function copied(what) { return function (ok) { toast(ok ? what + ' copied.' : "That couldn't be copied. Select the text and copy it by hand."); }; }
  function optOf(g, id) { return Cat.option(Cat.experience(g.exp), id); }
  function plain(iso) { return iso ? C.formatDate(iso) : 'No date yet'; }

  // ---------- links and messages ----------
  function base() { return location.protocol === 'file:' ? PUBLIC : new URL('./', location.href.split('#')[0]).href; }
  // Only what the page needs goes in the link. The last name and private notes stay on this device.
  function link(g) {
    var s = state.settings, o = { r: g.id, n: g.name, d: g.date, p: g.party, x: g.exp, o: g.opts, m: g.note, cn: s.name, cp: s.phone, ct: s.text, ce: s.email };
    if (g.booking && (g.status === 'booked' || g.status === 'completed')) o.b = { o: g.booking.o, t: g.booking.t, c: g.booking.c };
    for (var k in o) if (!o[k] || (Array.isArray(o[k]) && !o[k].length)) delete o[k];
    return base() + '#g=' + C.encode(o);
  }
  function message(g) {
    var e = Cat.experience(g.exp), when = g.date ? ' for ' + C.formatDate(g.date) : '', sign = '\n\nWarm regards,\n' + (state.settings.name || 'Opal Sands Concierge');
    if (g.status === 'booked') return 'Hello ' + g.name + ',\n\nYou are confirmed with ' + optOf(g, g.booking.o).name + when + (g.booking.t ? ' at ' + C.formatTime(g.booking.t) : '') + '. Directions, the forecast, and what to bring are all here:\n' + link(g) + sign;
    return 'Hello ' + g.name + ',\n\nI put together your ' + e.label.toLowerCase() + ' options' + when + '. Have a look, and tap the request button on your favorite:\n' + link(g) + sign;
  }
  function shareButtons(g) {
    return el('div', { class: 'row' }, [
      btn('Copy message', function () { C.copy(message(g)).then(copied('Message and link')); }),
      btn('Copy link only', function () { C.copy(link(g)).then(copied('Link')); }, 'line'),
      el('a', { class: 'btn line', href: 'mailto:?subject=' + encodeURIComponent('Your ' + Cat.experience(g.exp).label.toLowerCase() + ' at Clearwater Beach') + '&body=' + encodeURIComponent(message(g).replace(/\n/g, '\r\n')), text: 'Open in email' }),
      el('a', { class: 'btn line', href: link(g), target: '_blank', rel: 'noopener', text: 'View page' })
    ]);
  }

  // ---------- page builder ----------
  function newDraft(g) {
    return g ? { edit: g.id, name: g.name, last: g.last, date: g.date, party: g.party, exp: g.exp, opts: g.opts.slice(), note: g.note, start: Date.now() }
      : { name: '', last: '', date: '', party: 2, exp: 'fishing', opts: null, note: '', ago: 0, start: Date.now() };
  }
  function viewNew() {
    if (!draft) draft = newDraft();
    var d = draft, exp = Cat.experience(d.exp), err = el('p', { class: 'err full', role: 'alert', hidden: true });
    if (!d.opts) d.opts = exp.options.map(function (o) { return o.id; });
    var weekday = el('small', { text: d.date ? C.formatDate(d.date) : 'The weekday is worked out for you.' });
    var warn = el('div', { class: 'full' });
    function checks() {
      var big = exp.options.filter(function (o) { return d.opts.indexOf(o.id) >= 0 && o.max && d.party > o.max; });
      warn.replaceChildren(big.length ? el('p', { class: 'small err', text: big.map(function (o) { return o.name + ' holds up to ' + o.max; }).join('. ') + '. Remove it or plan a second boat.' }) : '');
    }
    function set(k, num) { return { input: function (e) { d[k] = num ? +e.target.value : e.target.value; checks(); } }; }
    var date = el('input', { type: 'date', min: C.today(), value: d.date, on: { input: function (e) { d.date = e.target.value; weekday.textContent = d.date && C.parseDate(d.date) ? C.formatDate(d.date) : 'The weekday is worked out for you.'; } } });

    var form = el('form', { class: 'panel form', novalidate: true, on: { submit: submit } }, [
      f('Guest name on the page', el('input', { value: d.name, maxlength: 60, autocomplete: 'off', on: set('name') }), 'As you would greet them: Marla, or Ms. Butler'),
      f('Last name or private note (optional)', el('input', { value: d.last, maxlength: 80, autocomplete: 'off', on: set('last') }), 'Stays on this device, never in the link'),
      el('label', { class: 'f' }, [el('span', { text: 'Date' }), date, weekday]),
      f('Party size', el('input', { type: 'number', min: 1, max: 99, inputmode: 'numeric', value: d.party, on: set('party', true) })),
      f('Trip type', select({ on: { change: function (e) { d.exp = e.target.value; d.opts = null; render(); document.getElementById('tripType').focus(); } }, id: 'tripType' }, Cat.experiences.map(function (x) { return [x.id, x.label]; }), d.exp)),
      d.edit ? el('span') : f('When did they ask?', select({ on: { change: function (e) { d.ago = +e.target.value; } } }, [[0, 'Just now'], [15, '15 minutes ago'], [60, '1 hour ago'], [240, '4 hours ago'], [1440, 'Yesterday']], d.ago), 'Used for your response-time KPI'),
      el('fieldset', { class: 'full' }, [el('legend', { text: 'Options to include' })].concat(exp.options.map(function (o) {
        return el('label', { class: 'pick' }, [
          el('input', { type: 'checkbox', checked: d.opts.indexOf(o.id) >= 0, on: { change: function (e) { d.opts = exp.options.map(function (x) { return x.id; }).filter(function (id) { return id === o.id ? e.target.checked : d.opts.indexOf(id) >= 0; }); checks(); } } }),
          el('span', { text: o.name }), o.verify && el('small', { text: 'Before you send: ' + o.verify })
        ]);
      }))),
      f('Personal note (optional)', el('textarea', { rows: 3, maxlength: 400, value: d.note, on: set('note') }), 'Shown at the top of their page', true),
      warn, err,
      el('div', { class: 'row full' }, [el('button', { class: 'btn', type: 'submit', text: d.edit ? 'Save and update page' : 'Create page' }), d.edit && btn('Cancel', function () { draft = null; go('guests'); }, 'line')])
    ]);
    checks();

    function submit(e) {
      e.preventDefault();
      var name = d.name.trim(), problem = !name ? 'Add the guest name.' : !C.parseDate(d.date) ? 'Choose a date.' : !d.edit && d.date < C.today() ? 'That date has passed. Choose a new one.' : !C.party(d.party) ? 'Party size should be between 1 and 99.' : !d.opts.length ? 'Include at least one option.' : '';
      if (problem) { err.textContent = problem; err.hidden = false; return; }
      var now = Date.now(), id = d.edit || C.newRef(), spent = Math.min(3600, Math.round((now - d.start) / 1000));
      var ok = update(function (s) {
        var g = d.edit ? find(s, id) : null;
        if (!g) { g = { id: id, t: { asked: Math.min(d.start, now - d.ago * 6e4), sent: now }, status: 'sent', seconds: 0, done: {} }; s.guests.unshift(g); }
        if (g.exp !== d.exp || g.date !== d.date) g.done = {};
        if (g.exp !== d.exp && g.booking) { delete g.booking; delete g.operator; delete g.request; delete g.requestName; K.setStage(g, 'sent', now); }
        g.name = name; g.last = d.last.trim(); g.date = d.date; g.party = C.party(d.party); g.exp = d.exp; g.opts = d.opts.slice(); g.note = d.note.trim(); g.seconds += spent;
      });
      if (!ok) return;
      built = id; draft = null; render();
      var r = document.getElementById('ready'); r.scrollIntoView({ block: 'nearest' }); r.focus();
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    }

    var g = built && find(state, built);
    var side = el('div', { class: 'panel ready', id: 'ready', tabindex: '-1' }, g ? [
      el('h3', { text: g.name + "'s page is ready" }), el('p', { class: 'mute', text: plain(g.date) + ', ' + C.people(g.party, 'guest') }),
      el('div', { class: 'linkbox', text: link(g) }), shareButtons(g),
      el('p', { class: 'small mute', text: 'Anyone with this link can open the page, so send it only to the guest.' })
    ] : [el('h3', { text: 'The finished page appears here' }), el('p', { class: 'mute', text: "You'll get a private link and a ready-to-send message. The guest is added to your tracker at the same time." })]);
    return [el('div', { class: 'head' }, el('h2', { text: d.edit ? 'Edit guest page' : 'New guest page' })), contactNotice(), el('div', { class: 'build' }, [form, side])];
  }
  function contactNotice() {
    return canReceive(state.settings) ? null : el('div', { class: 'notice' }, [el('p', { text: 'Add an email or text number so requests from guest pages reach you. Until then, guests can only call.' }), btn('Add contact details', function () { go('settings'); }, 'small')]);
  }

  // ---------- today ----------
  function viewToday() {
    var today = C.today(), all = K.reminders(state.guests, today, Date.now(), C.addDays), last = C.addDays(today, 7);
    var now = all.filter(function (r) { return r.due <= today; }), next = all.filter(function (r) { return r.due > today && r.due <= last; });
    function list(items) {
      return el('ul', { class: 'tasks' }, items.map(function (r) {
        var due = r.due < today ? 'Overdue' : r.due === today ? 'Today' : C.formatDate(r.due, 'short');
        return el('li', {}, [
          el('div', { class: 'what' }, [el('button', { type: 'button', class: 'name', text: r.name, on: { click: function () { openGuest(r.id); } } }), el('div', { text: r.text })]),
          el('span', { class: 'due' + (r.due <= today ? ' now' : ''), text: due }),
          btn('Done', function () { change(r.id, function (g) { g.done = g.done || {}; g.done[r.key] = true; }); render(); }, 'line small', { 'aria-label': 'Mark done: ' + r.text + ', ' + r.name })
        ]);
      }));
    }
    var parts = [el('div', { class: 'head' }, [el('h2', { text: C.formatDate(today) }), btn('New guest page', function () { draft = null; built = null; go('new'); })]), contactNotice(), backupNotice()];
    if (!state.guests.length) return parts.concat(emptyState());
    parts.push(now.length ? list(now) : el('div', { class: 'panel' }, el('p', { text: 'Nothing due right now.' })));
    if (next.length) parts.push(el('div', { class: 'sect' }, [el('h3', { text: 'Coming up this week' }), list(next)]));
    if (all.length) parts.push(el('div', { class: 'sect row' }, [btn('Add reminders to my calendar', function () { calendar(all); }, 'line'), el('span', { class: 'mute small', text: 'Downloads a calendar file with a 9:00 AM alert for each.' })]));
    return parts;
  }
  function calendar(all) {
    var today = C.today();
    C.download('concierge-reminders.ics', C.ics(all.map(function (r) {
      return { uid: r.id + '-' + r.key + '@opal-concierge', title: r.text + ' (' + r.name + ')', date: r.due < today ? today : r.due, time: '09:00', minutes: 15, alarms: [0] };
    })), 'text/calendar');
  }
  function emptyState() {
    return el('div', { class: 'panel empty' }, [el('h3', { text: 'No guests yet' }), el('p', { class: 'mute', text: 'Create a guest page to start tracking, or load made-up guests to see how everything works.' }),
      el('div', { class: 'row' }, [btn('New guest page', function () { go('new'); }), btn('Load sample guests', samples, 'line')])]);
  }
  function backupNotice() {
    var real = state.guests.filter(function (g) { return !g.sample; });
    if (!real.length) return null;
    var oldest = Math.min.apply(null, real.map(function (g) { return g.t.sent; }));
    if (Date.now() - Math.max(state.backup, oldest) < 7 * K.DAY) return null;
    return el('div', { class: 'notice' }, [el('p', { text: 'Your tracker lives only in this browser. Save a backup so you never lose it.' }), btn('Save backup', backup, 'small')]);
  }

  // ---------- guests ----------
  function viewGuests() {
    var body = el('div');
    function draw() {
      var q = filter.q.toLowerCase();
      var rows = state.guests.filter(function (g) { return (!filter.status || g.status === filter.status) && (!q || (g.name + ' ' + (g.last || '') + ' ' + g.id).toLowerCase().indexOf(q) >= 0); });
      body.replaceChildren(rows.length ? el('div', { class: 'tablewrap' }, el('table', {}, [
        el('thead', {}, el('tr', {}, ['Guest', 'Trip', 'Date', 'Stage', ''].map(function (h) { return el('th', { scope: 'col', text: h }); }))),
        el('tbody', {}, rows.map(function (g) {
          return el('tr', {}, [
            el('td', {}, [el('button', { type: 'button', class: 'name', text: g.name, on: { click: function () { openGuest(g.id); } } }), g.sample && el('span', { class: 'small mute', text: ' sample' })]),
            el('td', { text: Cat.experience(g.exp).label + ', ' + g.party }), el('td', { text: g.date ? C.formatDate(g.date, 'short') : '' }),
            el('td', {}, el('span', { class: 'tag ' + g.status, text: K.LABELS[g.status] })), el('td', {}, nextStep(g))
          ]);
        }))
      ])) : el('div', { class: 'panel' }, el('p', { text: 'No guests match.' })));
    }
    if (!state.guests.length) return [el('div', { class: 'head' }, [el('h2', { text: 'Guests' }), btn('Paste a request', pasteRequest, 'line')]), emptyState()];
    draw();
    return [
      el('div', { class: 'head' }, [el('h2', { text: 'Guests' }), el('div', { class: 'row' }, [btn('Paste a request', pasteRequest, 'line'), btn('Download spreadsheet', csv, 'line')])]),
      el('div', { class: 'filters' }, [
        el('input', { type: 'search', placeholder: 'Find a guest', 'aria-label': 'Find a guest', value: filter.q, on: { input: function (e) { filter.q = e.target.value; draw(); } } }),
        select({ 'aria-label': 'Stage', on: { change: function (e) { filter.status = e.target.value; draw(); } } }, [['', 'All stages']].concat(Object.keys(K.LABELS).map(function (k) { return [k, K.LABELS[k]]; })), filter.status)
      ]), body];
  }
  function nextStep(g) {
    function to(s) { return function () { change(g.id, function (x) { K.setStage(x, s, Date.now()); }); render(); }; }
    if (g.status === 'sent') return btn('Mark viewed', to('viewed'), 'line small');
    if (g.status === 'viewed' || g.status === 'requested') return btn('Book', function () { openGuest(g.id, true); }, 'line small');
    if (g.status === 'booked') return btn('Mark completed', to('completed'), 'line small');
    return null;
  }

  function openGuest(id, toBooking) {
    var g = find(state, id); if (!g) return;
    var exp = Cat.experience(g.exp);
    function redo() { render(); openGuest(id); }
    var chosen = (g.booking && g.booking.o) || (g.request && g.request.o) || g.opts[0], req = g.request;
    var opt = select({}, exp.options.map(function (o) { return [o.id, o.name]; }), chosen);
    var reqSlot = req && optOf(g, req.o) && optOf(g, req.o).slots.filter(function (s) { return s.label === req.s; })[0];
    var time = el('input', { type: 'time', value: g.booking ? g.booking.t : reqSlot && reqSlot.time || '' });
    var conf = el('input', { maxlength: 40, value: g.booking ? g.booking.c : '' });
    var isBooked = g.status === 'booked' || g.status === 'completed';
    var ticking = state.timer && state.timer.id === id;
    var bookForm = el('form', { class: 'form', on: { submit: function (e) {
      e.preventDefault();
      if (!change(id, function (x) { x.booking = { o: opt.value, t: C.validTime(time.value) ? time.value : '', c: conf.value.trim() }; x.operator = optOf(x, opt.value).operator; if (!isBooked) K.setStage(x, 'booked', Date.now()); })) return;
      redo(); toast(isBooked ? 'Booking updated. Send the guest the new link.' : 'Booked. Their page is now a trip-day page, so send the new link.');
    } } }, [f('Booked with', opt, '', true), f(exp.land ? 'Table time' : 'Departure time', time), f('Confirmation number (optional)', conf), el('div', { class: 'row full' }, el('button', { class: 'btn', type: 'submit', text: isBooked ? 'Update booking' : 'Mark as booked' }))]);

    dlg.replaceChildren(el('div', { class: 'dl' }, [
      el('div', { class: 'top' }, [el('div', {}, [el('h2', { id: 'dlgTitle', text: g.name }), el('p', { class: 'mute', text: [g.last, exp.label, plain(g.date), C.people(g.party, 'guest'), 'Ref ' + g.id].filter(Boolean).join(' · ') })]), btn('Close', function () { dlg.close(); }, 'line small')]),
      req && el('section', {}, [el('h3', { text: 'Their request' }), el('p', { text: [(optOf(g, req.o) || {}).name, req.s, req.alt && 'Backup date: ' + C.formatDate(req.alt)].filter(Boolean).join(' · ') }), req.m && el('p', { text: '“' + req.m + '”' })]),
      el('section', { id: 'bookSect' }, [el('h3', { text: 'Booking' }), bookForm]),
      el('section', {}, [el('h3', { text: isBooked ? 'Trip-day page' : 'Guest page' }), shareButtons(g), el('div', { class: 'row' }, btn('Edit details', function () { dlg.close(); draft = newDraft(g); built = null; go('new'); }, 'line small'))]),
      el('section', { class: 'form' }, [
        f('Stage', select({ on: { change: function (e) {
          var v = e.target.value;
          if (v === 'booked' && !g.booking) { e.target.value = g.status; toast('Fill in the booking above first.'); opt.focus(); return; }
          change(id, function (x) { K.setStage(x, v, Date.now()); }); redo();
        } } }, Object.keys(K.LABELS).filter(function (k) { return k !== 'completed' || g.booking; }).map(function (k) { return [k, K.LABELS[k]]; }), g.status)),
        el('div', { class: 'f' }, [el('span', { text: 'Time spent: ' + Math.round(g.seconds / 60) + ' min' }), el('div', { class: 'row' }, [
          btn(ticking ? 'Stop timer' : 'Start timer', function () { update(function (s) { stopTimer(s); if (!ticking) s.timer = { id: id, start: Date.now() }; }); redo(); }, 'line small'),
          btn('Add 5 min', function () { change(id, function (x) { x.seconds += 300; }); redo(); }, 'line small')])])
      ]),
      el('section', {}, el('div', { class: 'row' }, btn('Delete guest', function () { if (confirm('Delete ' + g.name + ' and their history from this device? This cannot be undone.')) { update(function (s) { s.guests = s.guests.filter(function (x) { return x.id !== id; }); if (s.timer && s.timer.id === id) s.timer = null; }); dlg.close(); render(); } }, 'danger small')))
    ]));
    if (!dlg.open) dlg.showModal();
    if (toBooking) opt.focus();
  }
  function stopTimer(s) {
    if (!s.timer) return;
    var g = find(s, s.timer.id);
    if (g) g.seconds += Math.min(7200, Math.max(0, Math.round((Date.now() - s.timer.start) / 1000)));
    s.timer = null;
  }

  // ---------- guest requests ----------
  function pasteRequest() {
    var box = el('textarea', { rows: 6 }), err = el('p', { class: 'err', role: 'alert' });
    dlg.replaceChildren(el('div', { class: 'dl' }, [el('div', { class: 'top' }, [el('h2', { id: 'dlgTitle', text: 'Paste a request' }), btn('Close', function () { dlg.close(); }, 'line small')]),
      f('The whole message, including the link at the end', box), err,
      el('div', { class: 'row' }, btn('Read request', function () {
        var m = /#r=([A-Za-z0-9_-]+)/.exec(box.value), r = m && C.cleanRequest(C.decode(m[1]));
        if (r) review(r); else err.textContent = 'No request link found. Paste the full message the guest sent.';
      }))]));
    if (!dlg.open) dlg.showModal();
  }
  function review(r) {
    var exp = Cat.experience(r.x), o = Cat.option(exp, r.o), g = r.r && find(state, r.r);
    if (!o || (!g && (!r.n || !r.d || !r.p))) { toast("This request link is incomplete, so it wasn't logged."); return; }
    var settled = g && (g.status === 'booked' || g.status === 'completed');
    dlg.replaceChildren(el('div', { class: 'dl' }, [
      el('div', { class: 'top' }, [el('h2', { id: 'dlgTitle', text: 'New request from ' + (g ? g.name : r.n) }), btn('Close', function () { dlg.close(); }, 'line small')]),
      el('p', { text: [o.name, r.d && C.formatDate(r.d), r.s, r.p && 'Party of ' + r.p].filter(Boolean).join(' · ') }),
      r.alt && el('p', { text: 'Backup date: ' + C.formatDate(r.alt) }), r.m && el('p', { text: '“' + r.m + '”' }),
      el('p', { class: 'mute', text: settled ? g.name + ' is already booked, so this will not replace the booking.' : g ? 'This matches ' + g.name + ' in your tracker.' : 'This guest is not in your tracker yet. Logging the request adds them.' }),
      !settled && el('div', { class: 'row' }, btn('Log this request', function () {
        var id = g ? g.id : r.r || C.newRef();
        var ok = update(function (s) {
          var x = find(s, id);
          if (!x) { x = { id: id, name: r.n, last: '', date: r.d, party: r.p, exp: r.x, opts: exp.options.map(function (q) { return q.id; }), note: '', t: { sent: r.at }, status: 'sent', seconds: 0, done: {} }; s.guests.unshift(x); }
          if (x.exp !== r.x) { x.exp = r.x; x.opts = exp.options.map(function (q) { return q.id; }); }
          x.request = { o: r.o, s: r.s, alt: r.alt, m: r.m }; x.requestName = o.name;
          delete x.t.requested; K.setStage(x, 'requested', Math.max(r.at, x.t.sent));
        });
        if (ok) { tab = 'guests'; render(); openGuest(id, true); }
      }))
    ]));
    if (!dlg.open) dlg.showModal();
  }
  function readHash() {
    var m = /^#r=([A-Za-z0-9_-]+)$/.exec(location.hash);
    if (!m) return;
    history.replaceState(null, '', location.pathname + location.search); // so a refresh doesn't log it twice
    var r = C.cleanRequest(C.decode(m[1]));
    if (r) review(r); else toast("This request link couldn't be read.");
  }
  window.addEventListener('hashchange', readHash);

  // ---------- KPIs ----------
  function viewKpis() {
    var k = K.summary(state.guests, period ? Date.now() - period * K.DAY : 0);
    function tile(label, value, help) { return el('div', { class: 'tile' }, [el('div', { class: 'k', text: label }), el('div', { class: 'v', text: value }), el('p', { text: help })]); }
    function bars(items, none) {
      var max = Math.max.apply(null, [1].concat(items.map(function (i) { return i.count; })));
      return items.length ? el('div', { class: 'bars' }, items.map(function (i) {
        return el('div', { class: 'b', title: i.label + ': ' + i.count }, [el('div', { text: i.label }), el('div', { class: 'track' }, [el('div', { class: 'fill', style: 'width:' + i.count / max * 82 + '%' }), el('span', { text: i.count })])]);
      })) : el('p', { class: 'mute', style: 'margin-top:14px', text: none });
    }
    var parts = [el('div', { class: 'head' }, [el('h2', { text: 'KPIs' }), el('div', { class: 'row' }, [select({ 'aria-label': 'Period', style: 'width:auto', on: { change: function (e) { period = +e.target.value; render(); } } }, [[7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days'], [0, 'All time']], period), btn('Download spreadsheet', csv, 'line')])])];
    if (!state.guests.length) return parts.concat(emptyState());
    if (state.guests.some(function (g) { return g.sample; })) parts.push(el('div', { class: 'notice' }, [el('p', { text: 'These numbers include made-up sample guests.' }), btn('Remove samples', clearSamples, 'small')]));
    return parts.concat([
      el('div', { class: 'tiles' }, [
        tile('Conversion', k.conversion === null ? '–' : Math.round(k.conversion * 100) + '%', k.booked + ' booked of ' + k.sent + ' sent'),
        tile('Pages sent', String(k.sent), 'In this period'),
        tile('Response time', K.duration(k.reply), 'Guest asks to page sent, median'),
        tile('Time to book', K.duration(k.confirm), 'Request to booked, median'),
        tile('Your time per guest', k.minutes === null ? '–' : Math.max(1, Math.round(k.minutes)) + ' min', 'Builder time plus the timer, average')
      ]),
      el('div', { class: 'charts' }, [
        el('div', { class: 'panel' }, [el('h3', { text: 'How far guests get' }), bars(k.funnel, '')]),
        el('div', { class: 'panel' }, [el('h3', { text: 'Bookings by operator' }), bars(k.operators, 'No bookings in this period yet.')])
      ])
    ]);
  }

  // ---------- settings ----------
  function viewSettings() {
    var s = state.settings, err = el('p', { class: 'err full', role: 'alert' });
    var name = el('input', { value: s.name, maxlength: 60 }), phone = el('input', { type: 'tel', value: s.phone ? C.fmtPhone(s.phone) : '' }), text = el('input', { type: 'tel', value: s.text ? C.fmtPhone(s.text) : '' }), email = el('input', { type: 'email', value: s.email });
    function save(e) {
      e.preventDefault(); err.textContent = '';
      var owners = Cat.operatorPhones(), out = { name: name.value.trim(), phone: '', text: '', email: '' };
      [[phone, 'phone'], [text, 'text']].forEach(function (p) {
        if (!p[0].value.trim()) return;
        var d = C.phone(p[0].value);
        if (!d) err.textContent = 'Enter a 10-digit US phone number.';
        else if (owners[d]) err.textContent = C.fmtPhone(d) + ' belongs to ' + owners[d] + '. Enter your own desk number.';
        out[p[1]] = d;
      });
      if (email.value.trim() && !(out.email = C.email(email.value))) err.textContent = 'Check the email address.';
      out.phone = out.phone || Cat.deskPhone;
      if (err.textContent) return;
      if (update(function (x) { x.settings = out; })) { render(); toast('Saved. New links will use these details. Send guests a fresh link if theirs is older.'); }
    }
    var file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, on: { change: restore } });
    return [el('div', { class: 'head' }, el('h2', { text: 'Settings' })),
      el('form', { class: 'panel form', novalidate: true, on: { submit: save } }, [
        el('h3', { class: 'full', text: 'What guests see' }),
        f('Signed by', name), f('Desk phone', phone, 'Used by the call button'), f('Requests by text (optional)', text, 'A number that can receive texts'), f('Requests by email', email, 'Where guest requests arrive'),
        err, el('div', { class: 'full' }, el('button', { type: 'submit', class: 'btn', text: 'Save' }))]),
      el('div', { class: 'panel sect ready' }, [el('h3', { text: 'Your data' }), el('p', { text: 'Guests are saved in this browser on this device, and nowhere else. Clearing browser data erases them, so keep a backup. Use the backup to move to another computer.' }),
        el('div', { class: 'row' }, [btn('Save backup', backup), btn('Restore backup', function () { file.click(); }, 'line'), file, state.guests.some(function (g) { return g.sample; }) ? btn('Remove sample guests', clearSamples, 'line') : btn('Load sample guests', samples, 'line')])])];
  }
  function backup() {
    update(function (s) { s.backup = Date.now(); });
    C.download('concierge-desk-backup-' + C.today() + '.json', JSON.stringify(state, null, 1), 'application/json'); render();
  }
  function restore(e) {
    var file = e.target.files[0]; if (!file) return;
    file.text().then(function (t) {
      var s = tidy(JSON.parse(t));
      if (state.guests.length && !confirm('Replace the ' + state.guests.length + ' guests on this device with the ' + s.guests.length + ' in this backup?')) return;
      if (update(function (x) { for (var k in s) x[k] = s[k]; })) { render(); toast(s.guests.length + ' guests restored.'); }
    }).catch(function () { toast("That file isn't a desk backup."); });
    e.target.value = '';
  }
  function csv() {
    function cell(v) { v = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; } // the ' stops a spreadsheet from running text as a formula
    function at(ms) { return ms ? new Date(ms).toLocaleString('en-US', { timeZone: 'America/New_York' }) : ''; }
    var rows = [['Reference', 'Guest', 'Private note', 'Experience', 'Trip date', 'Party', 'Stage', 'Operator', 'Confirmation', 'Asked', 'Sent', 'Viewed', 'Requested', 'Booked', 'Completed', 'Minutes spent', 'Sample']];
    state.guests.forEach(function (g) { rows.push([g.id, g.name, g.last, Cat.experience(g.exp).label, g.date, g.party, K.LABELS[g.status], g.operator, g.booking && g.booking.c, at(g.t.asked), at(g.t.sent), at(g.t.viewed), at(g.t.requested), at(g.t.booked), at(g.t.completed), Math.round(g.seconds / 60), g.sample ? 'yes' : '']); });
    C.download('concierge-guests-' + C.today() + '.csv', '\ufeff' + rows.map(function (r) { return r.map(cell).join(','); }).join('\r\n'), 'text/csv');
  }

  // ---------- made-up guests, for trying things out ----------
  function samples() {
    var now = Date.now(), H = 36e5, today = C.today();
    // name, experience, party, days until trip, sent hours ago, reply min, stage, option, request->book hours, minutes spent
    var rows = [
      ['Avery', 'fishing', 3, 9, 3, 12, 'requested', 'happyhour', 0, 6], ['The Ellison family', 'dolphin', 5, 1, 50, 25, 'booked', 'littletoot', 1.5, 9],
      ['Jordan', 'sunset', 2, 4, 30, 18, 'viewed', '', 0, 5], ['Priya', 'dining', 2, 2, 5, 9, 'sent', '', 0, 4],
      ['Sam', 'hookcook', 4, 6, 74, 40, 'booked', 'wish-cook', 3, 14], ['Morgan', 'fishing', 6, -3, 200, 35, 'completed', 'hubbards', 2, 11],
      ['Casey', 'sunset', 2, -8, 320, 15, 'completed', 'schooner', 1, 7], ['Riley', 'fishing', 2, -12, 430, 22, 'closed', '', 0, 6]
    ];
    update(function (s) {
      rows.forEach(function (r) {
        var sent = now - r[4] * H, o = r[7] && Cat.option(Cat.experience(r[1]), r[7]);
        var g = { id: C.newRef(), name: r[0], last: '', date: C.addDays(today, r[3]), party: r[2], exp: r[1], opts: Cat.experience(r[1]).options.map(function (x) { return x.id; }), note: '', t: { asked: sent - r[5] * 6e4, sent: sent }, status: 'sent', seconds: r[9] * 60, done: {}, sample: true };
        if (r[6] !== 'sent') g.t.viewed = sent + H;
        if (o) { g.t.requested = sent + 1.5 * H; g.request = { o: o.id, s: o.slots[0].label, alt: '', m: '' }; g.requestName = o.name; }
        if (r[6] === 'booked' || r[6] === 'completed') { g.t.booked = g.t.requested + r[8] * H; g.booking = { o: o.id, t: o.slots[0].time || (r[1] === 'sunset' ? '16:30' : '08:00'), c: 'SAMPLE' }; g.operator = o.operator; }
        if (r[6] === 'completed') g.t.completed = now - 24 * H;
        if (r[6] === 'closed') g.t.closed = now - 24 * H;
        g.status = r[6]; s.guests.push(g);
      });
    });
    render(); toast('Sample guests loaded. None of them are real.');
  }
  function clearSamples() { update(function (s) { s.guests = s.guests.filter(function (g) { return !g.sample; }); }); render(); }

  // ---------- navigation ----------
  var views = { today: viewToday, new: viewNew, guests: viewGuests, kpis: viewKpis, settings: viewSettings };
  function go(t) { tab = t; render(); window.scrollTo(0, 0); }
  function render() {
    document.querySelectorAll('#nav button').forEach(function (b) { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    main.replaceChildren.apply(main, views[tab]().filter(Boolean));
  }
  document.getElementById('nav').addEventListener('click', function (e) {
    var t = e.target.dataset.tab; if (!t) return;
    if (t === 'new' && tab !== 'new') { draft = null; built = null; }
    go(t);
  });
  render();
  if (!storageOk) toast("Saved guests couldn't be read. Don't add new ones yet: restore a backup from Settings.");
  readHash();
})();
