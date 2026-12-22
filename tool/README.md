# Guest charter tool

Two pages that work together. Both are plain files, so GitHub Pages hosts them for free.

| Page | Who it's for |
|---|---|
| `desk.html` | You. Build guest pages, track requests, see reminders and KPIs. |
| `index.html` | The guest. Fills itself in from the private link you send. |

## How a request flows

1. Guest asks. You fill in **New guest page** and send the message it writes for you.
2. Guest opens the link, picks an option, and taps **Request this boat**. Their email or text app opens with everything filled in, and they press send.
3. You open the link at the bottom of their message. The desk logs the request on the right guest.
4. You book it and press **Mark as booked**. Send the new link: it is now their trip-day page.

## Why it's built this way

- **No server or database.** Guest details sit after the `#` in the link. Browsers never send that part to a web server,
  so nothing about the guest is stored online. Anyone who has the link can still read it, so send it only to the guest.
- **The tracker lives in your browser** (`localStorage`). It isn't shared between devices. Use **Settings > Save backup**.
- **"Viewed" is marked by hand.** Knowing it automatically would need a server that watches guests open pages.
- **The weekday is calculated** from the date, so the two can never disagree.
- **Your phone number is never written in the code.** It comes from Settings, which refuses any number belonging to an operator.
- **This repository is public.** Never put real guest details in these files.

## Files

| File | What it does |
|---|---|
| `catalog.js` | Every experience, operator, price and FAQ. **Edit this when prices change.** |
| `core.js` | Dates, links, calendar files, forecast |
| `guest.js` | Fills in the guest page |
| `kpi.js` | KPI and reminder rules |
| `desk.js` | The concierge desk |
| `build.py` | Copies the code into the two pages |
| `test.js` | Automatic checks |

After any edit: `python3 tool/build.py`, then `node --test tool/test.js`.
To hand-edit wording on a page before saving it as a PDF, open `index.html?edit`.

## KPI definitions

- **Conversion:** guests booked, out of pages sent in the period.
- **Response time:** guest asks, to page sent. Median, so one slow day doesn't distort it.
- **Time to book:** guest requests, to booked. Median.
- **Your time per guest:** time in the builder plus the timer in each guest's record. Average.
