/*
 * CATALOG: every experience and operator, in one place.
 * Prices change? Edit them here, then run:  python3 tool/build.py
 *
 * FAQ text can use {date}, and titles can use {count}. Both are filled in per guest.
 * verify: what the desk should double-check before sending. Shown to the concierge, never to guests.
 */
var OpalCatalog = (function () {
  'use strict';

  var MARINA = 'Clearwater Beach Marina, 25 Causeway Blvd, Clearwater Beach, FL 33767';

  // The concierge desk's own number. Settings on the desk page can override it.
  var DESK_PHONE = '7274506265';

  // ---------- operators' options ----------
  var happyHour = {
    id: 'happyhour', operator: 'Happy Hour Charter', name: 'Happy Hour Charter', featured: 'Concierge pick',
    type: 'Private Inshore Charter · Up to 4 anglers', max: 4,
    desc: "Our go-to for a relaxed, private morning on the water. Local captains, a premium boat that's yours alone, and calm inshore waters: the easy, comfortable choice for a group that wants the experience without the long offshore run. All permits, gear, and bait handled.",
    chips: ['Half-day departures', 'Private · your group only', 'Permits + gear + bait'],
    price: { from: 'Private, from', amount: 749, unit: 'per charter', guestRate: 'Guest rate: $637 *' },
    slots: [{ label: 'Morning' }, { label: 'Afternoon' }], minutes: 240, arrive: 20,
    dock: { name: '69 Bay Esplanade, Clearwater Beach', query: '69 Bay Esplanade, Clearwater Beach, FL 33767' },
    phone: '7276152972', verify: 'Confirm the $749 price, the 15% guest rate and departure times by phone. No public rate page was found.'
  };
  var wish = {
    id: 'wish', operator: 'Wish Upon A Fish Charters', name: 'Wish Upon A Fish Charters',
    type: 'Private Inshore / Nearshore · Capt. Ethan · Up to 6', max: 6,
    desc: 'A family-focused, high-action private trip aboard a 22′ Tidewater with Captain Ethan. A light-tackle half day for redfish, snook, and trout on the flats, or a push nearshore for Spanish mackerel. License, live bait, and tackle all included.',
    chips: ['4-hr half day · AM or PM', 'Up to 6 anglers', 'License + bait + tackle'],
    price: { from: 'Half day, from', amount: 600, unit: 'per charter' },
    slots: [{ label: 'Morning' }, { label: 'Afternoon' }], minutes: 240, arrive: 15,
    dock: { name: 'Clearwater-area ramp. The captain sends a GPS pin after booking', query: '' },
    link: 'https://www.wishuponafish.com/clearwater-fl-fishing-charter-rates', verify: 'Confirm the $600 price. Their rate page shows prices only in an image.'
  };
  var hubbards = {
    id: 'hubbards', operator: "Hubbard's Marina", name: "Hubbard's Marina", offshore: true,
    type: 'True Deep Sea · Offshore Party Boat · Since 1928',
    desc: "The real offshore option. The 5-hour half day runs 9 to 12 miles out for grey snapper, porgies, and black sea bass, with about 3 hours of fishing on a big, stable party boat out of John's Pass. Per-person pricing (not a private buyout), so it's the value pick for deep water. About 40 minutes from the resort.",
    chips: ['5-hr half day · ~3 hrs fishing', '9–12 miles offshore', 'Rod rental $9.95', 'Food aboard'],
    price: { from: 'Per adult', amount: 84.95, unit: 'per person', perPerson: true, note: 'Ages 3–11 $44.95 · 65+ $76.46' },
    slots: [{ label: '8:00 AM', time: '08:00' }, { label: '1:00 PM (busy season only)', time: '13:00' }], minutes: 300, arrive: 60,
    dock: { name: "Hubbard's Marina, John's Pass", query: '170 Johns Pass Boardwalk, Madeira Beach, FL 33708' },
    phone: '7273931947', link: 'https://www.hubbardsmarina.com/half-day-fishing-trip/', verify: 'The 1:00 PM trip only opens when the morning boat fills.'
  };

  var saltCracker = 'Salt Cracker Fish Camp, 25 Causeway Blvd, Clearwater Beach';
  function withDinner(o, boatLine) {
    var c = {}; for (var k in o) c[k] = o[k];
    c.id = o.id + '-cook';
    c.name = o.name + ' + Salt Cracker dinner';
    c.desc = boatLine + ' Afterwards, bring your cleaned catch to Salt Cracker Fish Camp at the marina and the kitchen will cook it for you.';
    c.chips = o.chips.slice(0, 2).concat(['Dinner at Salt Cracker Fish Camp']);
    c.price = { from: o.price.from, amount: o.price.amount, unit: o.price.unit, perPerson: o.price.perPerson, note: 'Trip only · dinner billed by the restaurant', guestRate: o.price.guestRate };
    c.dinner = { name: 'Salt Cracker Fish Camp', phone: '7274426910', query: saltCracker };
    c.verify = o.verify + ' Call Salt Cracker at (727) 442-6910 to confirm they will cook the catch that day, and the preparation fee.';
    return c;
  }

  // ---------- shared page copy ----------
  var boatPack = ["Reef-safe sunscreen and a hat, since the Gulf sun is stronger on the water", 'Polarized sunglasses and a light layer for the ride out', 'Soft-soled, non-marking shoes', 'Cash for crew gratuity and any onboard extras'];
  var weatherFaq = ['What if the weather turns on {date}?', "All trips are weather-dependent. If a captain decides conditions are unsafe, trips are typically rescheduled or refunded, and each operator's own cancellation terms apply. We'll watch the forecast with you as the day nears."];

  var experiences = [
    {
      id: 'fishing', label: 'Deep sea fishing', trip: 'Half Day', people: 'angler', reel: true, cta: 'Request this boat',
      hero: ['Deep Sea', 'Awaits'], setting: 'A half day on the Gulf',
      lede: "You asked about a half-day charter, so we've done the legwork. Here are the boats we trust for guests of Opal properties, with honest notes on which one fits the day you're picturing. Tell us your favorite and we'll handle the rest.",
      title: ['{count} boats,', '{count} kinds of day'],
      intro: "Not every \"fishing charter\" means the same water. We've sorted these by what you'll actually experience: a private, relaxed trip close to shore, or true offshore deep sea miles out.",
      callout: ['A quick, honest note on "deep sea":', "True deep-sea (offshore) fishing means running 9 or more miles into the Gulf for snapper, grouper, and larger species. Hubbard's Marina runs genuine offshore trips. Happy Hour and Wish Upon A Fish are private inshore and nearshore charters: calmer water, closer in. Both are wonderful; they're just different days."],
      included: ['Fishing license and permits, covered by the boat', "Bait (Hubbard's provides cut squid)", "Rods, reels and tackle on private charters; Hubbard's rents rods at $9.95", 'Experienced local captain and crew to bait, net, and guide'],
      bring: boatPack.concat(['Snacks and water, plus a small cooler for your catch']),
      faq: [
        ['What\'s the real difference between "inshore" and "deep sea"?', 'Inshore and nearshore trips stay in calmer bay and coastal waters, great for redfish, snook, trout, and an easy ride. Offshore runs 9 or more miles into the Gulf for snapper, grouper, and larger species on bigger boats. It means more travel time and potentially bigger swells.'],
        ['Do we need fishing licenses?', 'No. The boat covers the required saltwater fishing license. You just show up ready to fish.'],
        ['How does the hotel-guest rate work?', "Happy Hour Charter has offered a special rate to guests of partner hotels. Rates marked * are confirmed by the concierge desk when we book for you."],
        ['Can we keep a grouper?', 'It depends on the date. Several species, gag grouper included, have short open seasons. Your captain will know exactly what can be kept that day.'],
        weatherFaq,
        ['Can we get our catch cooked?', 'Yes. Ask us and we\'ll arrange a "hook-and-cook" dinner for the evening after your trip.']
      ],
      options: [happyHour, wish, hubbards]
    },
    {
      id: 'dolphin', label: 'Dolphin cruise', trip: 'Dolphin Cruise', people: 'guest', cta: 'Request this cruise',
      hero: ['Dolphins', 'Await'], setting: 'An easy cruise on the water',
      lede: "The bottlenose dolphins off Clearwater Beach are wild, playful, and close by. We've picked the cruises that suit different kinds of days, so all you have to do is choose.",
      title: ['{count} boats,', 'one very good view'],
      intro: 'From a gentle narrated ride to a fast run with dolphins jumping in the wake. Both public boats leave from the marina, a short walk or trolley ride up the beach.',
      included: ['Captain and crew who know where the dolphins feed', 'A narrated ride on Little Toot', 'Bottled water on Sea Screamer'],
      bring: ["Sunscreen, a hat and sunglasses", 'A light layer for the breeze', 'A camera or phone with a wrist strap', 'Cash for drinks and crew gratuity'],
      faq: [
        ['Are we sure to see dolphins?', "They're wild animals, so no one can promise, but sightings here are very common. Ask us about each boat's policy if none appear."],
        ['Is it good for young children?', 'Little Toot is the gentler ride. Sea Screamer is a speed boat, so expect wind, spray, and excitement.'],
        ['When should we arrive?', 'Plan on 45 minutes before departure. Marina parking and ticketing take time.'],
        weatherFaq
      ],
      options: [
        { id: 'littletoot', operator: 'Little Toot Dolphin Adventure', name: 'Little Toot Dolphin Adventure', featured: 'Family favorite',
          type: 'Narrated tugboat cruise · 1 hr 15 min', desc: 'A cheerful tugboat with a narrated ride through the harbor and out along the beach. The boat throws a rolling wake that dolphins love to surf.',
          chips: ['1 hr 15 min', 'Narrated tour', 'Drinks for sale (cash)'], price: { from: 'Listed from', amount: 37, unit: 'per person', perPerson: true },
          slots: [{ label: '11:00 AM', time: '11:00' }, { label: '1:00 PM', time: '13:00' }, { label: '3:00 PM', time: '15:00' }, { label: '5:00 PM (varies by season)', time: '17:00' }], minutes: 75, arrive: 45,
          dock: { name: 'Clearwater Beach Marina', query: MARINA }, link: 'https://www.visitstpeteclearwater.com/profile/little-toot-dolphin-adventure/139598', verify: 'Listings show both $27 and $37 as the starting price. Confirm price and seasonal times.' },
        { id: 'seascreamer', operator: 'Sea Screamer', name: 'Sea Screamer',
          type: 'Speed boat cruise · About 1 hour', desc: 'The lively choice. A big, bright speed boat that runs out into the Gulf, with dolphins often leaping in the wake behind it. Expect spray.',
          chips: ['About 1 hour', 'Fast and splashy', 'Bottled water included'], price: { from: 'Listed from', amount: 40, unit: 'per person', perPerson: true },
          slots: [{ label: '10:00 AM', time: '10:00' }, { label: '12:00 PM', time: '12:00' }, { label: '2:00 PM', time: '14:00' }, { label: '4:00 PM', time: '16:00' }], minutes: 60, arrive: 45,
          dock: { name: 'Clearwater Beach Marina', query: MARINA }, verify: 'Listings show both $30 and $40 as the starting price. Confirm before quoting.' },
        { id: 'wish-dolphin', operator: 'Wish Upon A Fish Charters', name: 'Private dolphin tour with Capt. Ethan', max: 6,
          type: 'Private boat · Up to 6 guests', desc: "Your own boat and captain, following the dolphins' daily routes through the bay and estuaries at your pace.",
          chips: ['Private · your group only', 'Bay and estuaries'], price: { from: 'Private', text: 'On request' },
          slots: [{ label: 'Morning' }, { label: 'Afternoon' }], minutes: 120, arrive: 15,
          dock: { name: 'Clearwater-area ramp. The captain sends a GPS pin after booking', query: '' }, link: 'https://www.wishuponafish.com/clearwater-fl-fishing-charter-rates', verify: 'Get the price, length and party limit from Capt. Ethan.' }
      ]
    },
    {
      id: 'sunset', label: 'Sunset sail', trip: 'Sunset Sail', people: 'guest', cta: 'Request this sail', sunset: true,
      hero: ['A Gulf Sunset', 'Awaits'], setting: 'An evening under sail',
      lede: "The best seat for a Clearwater sunset is on the water. We've chosen the sails we'd pick for ourselves, so you can settle in and watch the sky do the work.",
      title: ['{count} sails,', 'one golden hour'],
      intro: 'Departure times follow the sun, so they shift through the year. We confirm the exact time when we book.',
      included: ['Captain and crew', 'About two hours on the water aboard the schooner', 'The sunset, weather permitting'],
      bring: ['A light jacket, since it cools quickly after sunset', 'Flat, soft-soled shoes', 'Sunglasses for the first hour', 'Cash for crew gratuity'],
      faq: [
        ['What time do we leave?', 'Usually around an hour or more before sunset. It changes through the year, so we confirm the exact time for {date} when we book.'],
        ['What if it is cloudy?', 'Some of the best color comes with a few clouds. Boats still sail unless it is unsafe.'],
        ['Can we plan something special?', "Of course. Tell us if it's an anniversary, a birthday, or a proposal and we'll plan around it."],
        weatherFaq
      ],
      options: [
        { id: 'schooner', operator: 'Schooner Clearwater', name: 'Schooner Clearwater', featured: 'Concierge pick',
          type: 'Classic schooner · 2-hour sunset sail', desc: 'A tall, classic sailing ship and an unhurried two hours along the coast as the sun goes down. The romantic choice.',
          chips: ['2 hours', 'Sails daily', 'Classic tall ship'], price: { from: 'Sunset sail', text: 'On request', note: 'Afternoon sail from $60 adult, $45 ages 5–12' },
          slots: [{ label: 'Sunset departure' }], minutes: 120, arrive: 30,
          dock: { name: 'Clearwater Beach Marina, west-end ticket booth', query: MARINA }, phone: '7273663667', link: 'https://schoonerclearwater.com', verify: 'Confirm the sunset fare and departure time. Online booking closes 2 hours before.' },
        { id: 'kailani', operator: 'Kai Lani Catamaran', name: 'Kai Lani Catamaran',
          type: 'Sailing catamaran · Public or private', desc: 'A wide, steady catamaran that slips under the Sand Key bridge and out along Clearwater Beach. Easygoing and family-friendly.',
          chips: ['1 to 2 hours', 'Stable and roomy', 'Private trips available'], price: { from: 'Sunset cruise', text: 'On request' },
          slots: [{ label: 'Sunset departure' }], minutes: 120, arrive: 30,
          dock: { name: 'Clearwater Beach Marina', query: MARINA }, link: 'https://www.visitstpeteclearwater.com/profile/kai-lani-catamaran/138919', verify: 'Confirm fare, length and departure time.' },
        { id: 'wish-sunset', operator: 'Wish Upon A Fish Charters', name: 'Private sunset cruise with Capt. Ethan', max: 6,
          type: 'Private boat · Up to 6 guests', desc: "A quiet, private cruise through Clearwater's coastal waterways as the sun sets. Your group only.",
          chips: ['Private · your group only', 'Coastal waterways'], price: { from: 'Private', text: 'On request' },
          slots: [{ label: 'Sunset departure' }], minutes: 120, arrive: 15,
          dock: { name: 'Clearwater-area ramp. The captain sends a GPS pin after booking', query: '' }, link: 'https://www.wishuponafish.com/clearwater-fl-fishing-charter-rates', verify: 'Get the price, length and party limit from Capt. Ethan.' }
      ]
    },
    {
      id: 'dining', label: 'Dining', trip: 'Dinner', people: 'guest', cta: 'Request this table', land: true,
      hero: ['Your Table', 'Awaits'], setting: 'An evening by the Gulf',
      lede: "From white-tablecloth Gulf views to fresh fish by the marina, these are the tables we recommend most. Pick one and a time, and we'll take care of the reservation.",
      title: ['{count} tables,', '{count} kinds of evening'],
      intro: 'Sorted by the kind of evening you have in mind. All are on Clearwater Beach.',
      included: ['Your reservation, arranged by the concierge desk', 'Seating requests passed to the restaurant', 'Allergies and celebrations noted ahead of time'],
      bring: ['Smart casual dress for SeaGuini and Caretta', 'A light layer for terrace seating', 'Any dietary notes, so we can tell the kitchen'],
      faq: [
        ['Can we sit outside?', "We'll always ask. Terrace tables depend on the weather and how busy the evening is."],
        ['Do you handle allergies?', "Yes. Add them to your request and we'll pass them to the restaurant. Please mention them again to your server."],
        ['Is there parking?', "Ask us about valet, the trolley, or a car, and we'll arrange what suits you."]
      ],
      options: [
        { id: 'seaguini', operator: 'SeaGuini', name: 'SeaGuini at Opal Sands', featured: 'Right downstairs',
          type: 'Gulf seafood · Italian and Mediterranean', desc: 'Our own restaurant, with housemade pasta, fresh Gulf seafood and big water views. No car needed.',
          chips: ['Dinner 5–10 PM daily', 'On property'], price: { from: 'À la carte', text: 'See menu' },
          slots: dinnerSlots(['17:30', '18:30', '19:30', '20:30']), minutes: 120, arrive: 5,
          dock: { name: 'Opal Sands Resort, 430 S Gulfview Blvd', query: 'SeaGuini, 430 S Gulfview Blvd, Clearwater Beach, FL 33767' }, phone: '7274506236', link: 'https://www.opalcollection.com/opal-sands/restaurants/seaguini', verify: '' },
        { id: 'caretta', operator: 'Caretta on the Gulf', name: 'Caretta on the Gulf',
          type: 'American and Continental · At Sandpearl Resort', desc: 'A polished Gulf-front dining room at our sister resort, suited to anniversaries and long dinners.',
          chips: ['Dinner 5:30–10 PM daily', 'Smart casual'], price: { from: 'À la carte', text: '$31–50', unit: 'typical per person' },
          slots: dinnerSlots(['17:30', '18:30', '19:30', '20:30']), minutes: 120, arrive: 5,
          dock: { name: 'Sandpearl Resort, 500 Mandalay Ave', query: 'Caretta on the Gulf, 500 Mandalay Ave, Clearwater Beach, FL 33767' }, link: 'https://www.opentable.com/r/caretta-on-the-gulf-at-the-sandpearl-resort', verify: 'OpenTable does not take bookings for Caretta. Call Sandpearl.' },
        { id: 'saltcracker', operator: 'Salt Cracker Fish Camp', name: 'Salt Cracker Fish Camp',
          type: 'Casual seafood · At the marina', desc: 'Relaxed, friendly and right by the boats. Fresh fish, oysters and easy seating for families.',
          chips: ['Closes 9 PM Sun–Thu', 'Casual', 'Family friendly'], price: { from: 'À la carte', text: 'See menu' },
          slots: dinnerSlots(['17:00', '18:00', '19:00', '20:00']), minutes: 90, arrive: 5,
          dock: { name: '25 Causeway Blvd, Clearwater Beach', query: saltCracker }, phone: '7274426910', link: 'https://www.saltcrackerfishcamp.com/', verify: 'Check whether they take reservations for this party size.' }
      ]
    },
    {
      id: 'hookcook', label: 'Hook-and-cook dinner', trip: 'Hook & Cook', people: 'angler', reel: true, cta: 'Request this plan',
      hero: ['Catch It.', 'We\'ll Plate It'], setting: 'Fish by day, feast by night',
      lede: "Catch it in the morning, enjoy it at dinner. Choose your boat, and we'll line up a local kitchen to cook your catch the same evening.",
      title: ['{count} boats,', 'one fresh dinner'],
      intro: 'Each plan pairs a fishing trip with dinner at Salt Cracker Fish Camp, right by the marina on Clearwater Beach.',
      callout: ['How it works:', "The crew can tell you what you're allowed to keep that day. Pack your catch in a cooler with ice, and bring it to the restaurant at the time we arrange. We confirm with the kitchen before your trip."],
      included: ['Fishing license, covered by the boat', "Tackle on private charters; Hubbard's rents rods at $9.95", 'Your dinner table, arranged by the concierge desk'],
      bring: boatPack.concat(['A cooler with ice to keep your catch fresh', 'A change of clothes for dinner']),
      faq: [
        ["What if we don't catch anything to keep?", 'Dinner still happens. The restaurant has its own fresh fish on the menu.'],
        ['Can we keep a grouper?', 'It depends on the date. Several species have short open seasons, and your captain will know what can be kept.'],
        ['What does the kitchen charge?', "Restaurants usually charge a preparation fee. We'll confirm it for you before the day."],
        weatherFaq
      ],
      options: [
        withDinner(happyHour, 'A relaxed, private inshore trip with a boat of your own.'),
        withDinner(wish, 'A light-tackle private half day with Captain Ethan for redfish, snook, and trout.'),
        withDinner(hubbards, "A 5-hour offshore trip from John's Pass, 9 to 12 miles out. Best on the 8:00 AM boat to leave time before dinner.")
      ]
    }
  ];

  function dinnerSlots(times) {
    return times.map(function (t) {
      var h = +t.slice(0, 2);
      return { label: (h > 12 ? h - 12 : h) + t.slice(2) + ' PM', time: t };
    });
  }
  function experience(id) { return experiences.filter(function (e) { return e.id === id; })[0] || null; }
  function option(exp, id) { return exp ? exp.options.filter(function (o) { return o.id === id; })[0] || null : null; }
  function operatorPhones() {
    var out = {};
    experiences.forEach(function (e) { e.options.forEach(function (o) { if (o.phone) out[o.phone] = o.operator; if (o.dinner) out[o.dinner.phone] = o.dinner.name; }); });
    return out;
  }
  return { deskPhone: DESK_PHONE, experiences: experiences, experience: experience, option: option, operatorPhones: operatorPhones };
})();
if (typeof module !== 'undefined') module.exports = OpalCatalog;
