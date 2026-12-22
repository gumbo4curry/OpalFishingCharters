/*
 * GUEST PAGE: reads the private link and fills in the page. Needs catalog.js and core.js.
 */
(function () {
  'use strict';
  var C = OpalCore, el = C.el;
  var hash = /^#g=([A-Za-z0-9_-]+)$/.exec(location.hash);
  var g = C.cleanGuest(hash && C.decode(hash[1])) || C.cleanGuest({});
  var personal = !!g.r;
  var exp = OpalCatalog.experience(g.x) || OpalCatalog.experiences[0];
  var booked = g.b && OpalCatalog.option(exp, g.b.o);
  var options = booked ? [booked] : exp.options.filter(function (o) { return !g.o.length || g.o.indexOf(o.id) >= 0; });
  if (!options.length) options = exp.options;

  // the address can change to another guest's link without a reload
  window.addEventListener('hashchange', function () { if (/^#g=/.test(location.hash)) location.reload(); });

  function $(id) { return document.getElementById(id); }
  function fill(s) { return s.replace('{date}', g.d ? C.formatDate(g.d, 'friendly') : 'the day'); }
  function money(n) { return '$' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  function tel(d) { return 'tel:+1' + d; }
  function edit(tag, cls, text) { return el(tag, { class: cls, 'data-edit': true, text: text }); }

  // ---------- hero ----------
  var title = exp.hero[0] + ' ' + exp.hero[1];
  document.title = (booked ? 'Your ' + exp.trip : exp.label) + (g.n ? ' · Curated for ' + g.n : '') + ' · Opal Sands Resort';
  $('heroA').textContent = exp.hero[0];
  $('heroB').textContent = exp.hero[1] + (g.n ? ', ' + g.n : '');
  $('heroSub').textContent = [g.p ? C.capital(C.numberWord(g.p)) + ' ' + exp.people + (g.p === 1 ? '' : 's') : '', exp.setting, g.d ? C.formatDate(g.d, 'friendly') : ''].filter(Boolean).join(' · ');
  $('heroLede').textContent = booked ? "You're all set. Everything you need for the day is here: where to go, when to arrive, the forecast, and what to bring." : exp.lede;
  if (g.m) $('heroNote').append(el('p', { class: 'guest-note', 'data-edit': true, text: g.m }));
  var cta = $('heroCta');
  cta.setAttribute('href', booked ? '#tripday' : '#charters');
  cta.firstChild.textContent = booked ? 'See your trip details ' : 'View your options ';

  function row(k, v) { return el('div', { class: 'res-row' }, [el('span', { class: 'k', text: k }), edit('span', 'v', v)]); }
  var rows = $('resRows');
  if (g.n) rows.append(row('Guest', g.n));
  rows.append(row('Party', g.p ? C.people(g.p, exp.people === 'angler' ? 'Angler' : 'Guest') : 'Tell us'));
  rows.append(row('Date', g.d ? C.formatDate(g.d, 'short') : 'You choose'));
  rows.append(row('Trip', exp.trip));
  if (booked) {
    rows.append(row('With', booked.name));
    if (g.b.t) rows.append(row(exp.land ? 'Time' : 'Departs', C.formatTime(g.b.t)));
    if (g.b.c) rows.append(row('Confirmation', g.b.c));
  }

  // ---------- options ----------
  var n = options.length;
  function count(s) { return C.capital(s.replace('{count}', C.numberWord(n))); }
  if (booked) $('optKicker').textContent = 'Your Booking';
  $('optTitleA').textContent = booked ? 'Your plan,' : n === 1 ? 'One ' + exp.title[0].replace(/\{count\} (.*)s,$/, '$1') + ',' : count(exp.title[0]);
  $('optTitleB').textContent = booked ? 'confirmed' : n === 1 ? 'picked for you' : exp.title[1].replace('{count}', C.numberWord(n));
  $('optIntro').textContent = booked ? 'Booked for you by the concierge desk. If anything changes, let us know and we will take care of it.' : exp.intro;

  options.forEach(function (o, i) {
    var p = o.price, tooBig = o.max && g.p > o.max;
    var price = el('div', { class: 'ch-price' }, [
      el('div', { class: 'from', text: p.from }),
      el('div', { class: 'amt' + (p.amount ? '' : ' amt-text'), text: p.amount ? money(p.amount) : p.text }),
      p.unit && el('div', { class: 'unit', text: p.unit }),
      p.perPerson && g.p > 1 && el('div', { class: 'unit', text: '× ' + g.p + ' adults ≈ ' + money(Math.round(p.amount * g.p)) }),
      p.note && el('div', { class: 'price-note', text: p.note }),
      p.guestRate && edit('div', 'save', p.guestRate)
    ]);
    if (!booked) price.append(el('div', { class: 'ch-req' }, el('button', { type: 'button', class: 'btn btn-navy', text: exp.cta, 'data-request': o.id, on: { click: function () { openRequest(o); } } })));
    if (o.link) price.append(el('div', { class: 'ch-book' }, el('a', { href: o.link, target: '_blank', rel: 'noopener noreferrer', text: 'More about them' })));

    var ribbon = booked ? 'Confirmed' : o.featured;
    $('options').append(el('div', { class: 'charter' + (ribbon ? ' featured' : '') }, [
      ribbon && el('div', { class: 'ribbon', text: ribbon }),
      el('div', { class: 'ch-index', text: booked ? '✓' : '0' + (i + 1) }),
      el('div', { class: 'ch-body' }, [
        edit('h3', '', o.name),
        edit('div', 'ch-type' + (o.offshore ? ' offshore' : ''), o.type),
        edit('p', 'ch-desc', o.desc),
        el('div', { class: 'ch-meta' }, o.chips.map(function (c) { return el('span', { class: 'chip', text: c }); })),
        tooBig && !booked && el('p', { class: 'fit-note', text: 'This boat holds up to ' + o.max + '. For your party of ' + g.p + ', ask us about a second boat.' })
      ]),
      price
    ]));
  });
  if (options.some(function (o) { return o.price.guestRate; })) $('options').append(el('p', { class: 'rate-note', text: '* Guest rate to be confirmed by the concierge desk when we book.' }));
  if (exp.callout && !booked && (exp.id !== 'fishing' || n === exp.options.length)) {
    $('calloutText').append(el('strong', { text: exp.callout[0] }), ' ' + exp.callout[1]);
    $('callout').hidden = false;
  }

  // ---------- trip day ----------
  var days = g.d ? C.daysUntil(g.d) : null;
  function dayCard(title, kids) { return el('div', { class: 'day-card' }, [el('h3', { text: title })].concat(kids)); }
  var weather = el('div', { 'aria-live': 'polite' }, el('p', { text: g.d ? 'Checking the forecast…' : 'Once you choose a date, the forecast for your day appears here.' }));
  var marine = el('a', { class: 'day-link', href: 'https://www.weather.gov/tbw/marine', target: '_blank', rel: 'noopener noreferrer', text: 'Official marine forecast' });
  $('dayGrid').append(dayCard('The forecast', [weather, marine]));

  if (g.d) C.forecast(g.d).then(function (r) {
    var f = r.f, kids;
    if (r.state === 'ok') kids = [
      el('p', { class: 'wx-main', text: f.sky + ', ' + f.hi + '°F' }),
      el('ul', { class: 'wx' }, [
        f.rain !== null && el('li', {}, [el('span', { text: 'Rain chance' }), el('b', { text: f.rain + '%' })]),
        el('li', {}, [el('span', { text: 'Wind' }), el('b', { text: 'up to ' + f.wind + ' knots' })]),
        f.gust !== null && el('li', {}, [el('span', { text: 'Gusts' }), el('b', { text: f.gust + ' knots' })])
      ]),
      el('p', { text: exp.land ? '' : C.seaNote(f) }),
      el('p', { class: 'fine' }, ['Updated each time you open this page. Data: ', el('a', { href: 'https://open-meteo.com/', target: '_blank', rel: 'noopener noreferrer', text: 'Open-Meteo' })])
    ];
    else if (r.state === 'early') kids = [el('p', { text: "It's a little early to call. Open this page again from " + C.formatDate(r.from, 'friendly') + ' and the forecast for your day will be here.' })];
    else if (r.state === 'past') kids = [el('p', { text: 'We hope it was a wonderful day.' })];
    else kids = [el('p', { text: "The forecast isn't loading right now. Please try again shortly, or use the official forecast below." })];
    if (exp.sunset || booked) kids.splice(1, 0, el('p', { text: 'Sunset is around ' + C.formatTime(C.sunset(g.d)) + '.' }));
    weather.replaceChildren.apply(weather, kids);
  });

  var places = [];
  options.forEach(function (o) {
    [[exp.land ? o.name : o.operator, o.dock.name, o.dock.query], o.dinner && ['Dinner', o.dinner.name, o.dinner.query]].forEach(function (p) {
      if (p && !places.some(function (q) { return q[1] === p[1] && q[0] === p[0]; })) places.push(p);
    });
  });
  $('dayGrid').append(dayCard('Getting there', places.map(function (p) {
    return el('div', { class: 'place' }, [el('b', { text: p[0] }), el('span', { text: p[1] }), p[2] && el('a', { class: 'day-link', href: C.directions(p[2]), target: '_blank', rel: 'noopener noreferrer', text: 'Directions from the resort' })]);
  }).concat(booked && g.b.t ? [el('p', { class: 'arrive', text: 'Please arrive by ' + arriveBy(g.b.t, booked.arrive) + '.' })] : [])));

  function arriveBy(t, minutes) {
    var m = (+t.slice(0, 2) * 60 + +t.slice(3) - minutes + 1440) % 1440;
    return C.formatTime(('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2));
  }

  var calKids;
  if (g.d && days >= 0) {
    var ev = {
      uid: (g.r || 'PLAN') + '-trip@opal-concierge', title: booked ? booked.name : exp.label + ' (date on hold, not booked yet)', date: g.d,
      time: booked ? g.b.t : '', minutes: booked ? booked.minutes : 0, location: booked ? booked.dock.query || booked.dock.name : 'Clearwater Beach, FL',
      details: booked ? [g.b.t ? 'Please arrive by ' + arriveBy(g.b.t, booked.arrive) + '.' : 'The concierge desk will confirm your time.', g.b.c ? 'Confirmation: ' + g.b.c : '', g.cp ? 'Concierge: ' + C.fmtPhone(g.cp) : ''].filter(Boolean).join('\n') : 'Planned with the Opal Sands concierge desk.',
      alarms: booked && g.b.t ? [1440, 120] : []
    };
    calKids = [
      el('p', { text: C.formatDate(g.d) + (ev.time ? ' at ' + C.formatTime(ev.time) : '') }),
      el('button', { type: 'button', class: 'btn btn-navy', id: 'icsBtn', text: 'Add to calendar', on: { click: function () { C.download('opal-' + exp.id + '-' + g.d + '.ics', C.ics([ev]), 'text/calendar'); } } }),
      el('a', { class: 'day-link', href: C.googleCalendar(ev), target: '_blank', rel: 'noopener noreferrer', text: 'Use Google Calendar' }),
      !booked && el('p', { class: 'fine', text: 'This holds the day in your calendar. Nothing is booked until we confirm.' })
    ];
  } else calKids = [el('p', { text: g.d ? 'This date has passed. Ask us about your next trip.' : 'Choose a date with us and you can add it to your calendar here.' })];
  $('dayGrid').append(dayCard('Your calendar', calKids));
  if (booked) $('charters').before($('tripday'));

  // ---------- reel, packing list, questions ----------
  $('preview').hidden = !exp.reel;
  exp.included.forEach(function (t) { $('incl').append(el('li', {}, edit('span', '', t))); });
  exp.bring.forEach(function (t) { $('pack').append(el('li', {}, edit('span', '', t))); });
  if (exp.land) { $('packA').textContent = 'What we handle,'; $('packB').textContent = 'and what to know'; $('packKicker').textContent = 'Before You Go'; $('inclHead').textContent = 'Taken care of'; }
  exp.faq.forEach(function (f, i) {
    $('faqList').append(el('div', { class: 'faq-item' }, [
      el('button', { type: 'button', class: 'faq-q' }, [el('span', { class: 'qnum', text: 'Q' + (i + 1) }), edit('span', '', fill(f[0])), el('span', { class: 'plus' })]),
      el('div', { class: 'faq-a' }, edit('div', 'faq-a-inner', fill(f[1])))
    ]));
  });

  // ---------- concierge ----------
  $('ctaA').textContent = booked ? 'Anything else' : 'Ready to lock in';
  $('ctaB').textContent = booked ? 'we can arrange?' : g.d ? C.formatDate(g.d, 'friendly') + '?' : 'your day?';
  $('ctaText').textContent = booked ? 'A dinner table, a ride to the dock, a cooler for the catch: just ask.' : "Tell us which one feels right and we'll handle the reservation, the timing, and any plans for after.";
  // The number comes from the desk's settings. With none set, no number is shown at all.
  if (g.cp) $('contact').append(el('a', { class: 'btn btn-gold', href: tel(g.cp), id: 'callDesk', text: 'Call the concierge desk · ' + C.fmtPhone(g.cp) }));
  if (g.ct) $('contact').append(el('a', { class: 'btn btn-ghost', href: 'sms:+1' + g.ct, text: 'Text us' }));
  if (g.ce) $('contact').append(el('a', { class: 'btn btn-ghost', href: 'mailto:' + g.ce, text: 'Email us' }));
  if (!g.cp && !g.ct && !g.ce) $('contact').append(el('p', { class: 'visit', text: 'Stop by the concierge desk in the lobby and we will take it from there.' }));
  if (g.cn) $('sigName').textContent = 'With warm regards, ' + g.cn;
  $('footFor').textContent = g.n ? 'Curated for ' + g.n + (g.d ? ' · ' + C.formatDate(g.d) : '') : 'Opal Sands Concierge';

  // ---------- request dialog ----------
  var dlg = $('reqDialog'), form = $('reqForm'), current = null;
  function field(label, input) { return el('label', { class: 'rq-field' }, [el('span', { text: label }), input]); }

  function openRequest(o) {
    current = o;
    $('reqTitle').textContent = o.name;
    var min = C.today();
    $('reqFields').replaceChildren.apply($('reqFields'), [
      !g.n && field('Your name', el('input', { name: 'n', required: true, maxlength: 60, autocomplete: 'name' })),
      !g.d && field('Date', el('input', { name: 'd', type: 'date', required: true, min: min })),
      !g.p && field('Party size', el('input', { name: 'p', type: 'number', min: 1, max: 99, required: true, inputmode: 'numeric' })),
      field(exp.land ? 'Preferred time' : 'Preferred departure', el('select', { name: 's' }, o.slots.map(function (s) { return el('option', { text: s.label }); }).concat([el('option', { text: 'Flexible' })]))),
      field('Backup date (optional)', el('input', { name: 'alt', type: 'date', min: min })),
      field('Anything we should know? (optional)', el('textarea', { name: 'm', rows: 3, maxlength: 300, placeholder: exp.land ? 'Allergies, a celebration, seating' : 'Ages, experience, a celebration' }))
    ].filter(Boolean));
    $('reqDone').hidden = true;
    $('reqHow').textContent = g.ce || g.ct ? 'This opens a message to the concierge desk with everything filled in. Press send to deliver it.' : 'Copy your request and share it with the concierge desk.';
    dlg.showModal();
  }

  function compose() {
    var d = new FormData(form), r = {
      r: g.r, n: g.n || String(d.get('n') || ''), d: g.d || d.get('d') || '', p: g.p || +d.get('p'), x: exp.id, o: current.id,
      s: d.get('s') || '', alt: d.get('alt') || '', m: String(d.get('m') || '').trim(), at: Date.now()
    };
    var log = location.protocol === 'file:' ? '' : new URL('desk.html', location.href.split('#')[0].split('?')[0]).href + '#r=' + C.encode(r);
    return {
      subject: 'Request: ' + current.name + ' for ' + r.n + ', ' + C.formatDate(r.d, 'friendly'),
      body: ['Hello, I would like to request:', '', current.name, C.formatDate(r.d) + ', ' + r.s, 'Party of ' + r.p + ', ' + r.n,
        r.alt ? 'Backup date: ' + C.formatDate(r.alt) : null, r.m ? 'Note: ' + r.m : null, r.r ? 'Reference: ' + r.r : null, '',
        log ? 'For the concierge desk, open to log this request:' : null, log || null].filter(function (x) { return x !== null; }).join('\n')
    };
  }
  function done(text) { $('reqDone').textContent = text; $('reqDone').hidden = false; }

  $('reqEmail').hidden = !g.ce; $('reqText').hidden = !g.ct;
  $('reqEmail').addEventListener('click', function () {
    if (!form.reportValidity()) return;
    var m = compose();
    location.href = 'mailto:' + g.ce + '?subject=' + encodeURIComponent(m.subject) + '&body=' + encodeURIComponent(m.body.replace(/\n/g, '\r\n'));
    done('Your email app should be open. Press send there to deliver your request. If nothing opened, use Copy request.');
  });
  $('reqText').addEventListener('click', function () {
    if (!form.reportValidity()) return;
    location.href = 'sms:+1' + g.ct + '?&body=' + encodeURIComponent(compose().body);
    done('Your messages app should be open. Press send there to deliver your request. If nothing opened, use Copy request.');
  });
  $('reqCopy').addEventListener('click', function () {
    if (!form.reportValidity()) return;
    C.copy(compose().body).then(function (ok) { done(ok ? 'Copied. Share it with the concierge desk to deliver your request.' : "We couldn't copy that. Please call or visit the concierge desk."); });
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  $('reqClose').addEventListener('click', function () { dlg.close(); });

  // Page editing is for staff only: guests never see the button. Open index.html?edit to use it.
  $('editFab').hidden = !/[?&]edit\b/.test(location.search);
})();
