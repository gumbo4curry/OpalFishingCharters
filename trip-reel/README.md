# Grouper Trip Reel: what we built and why

A 10 second, 9:16 (1080×1920) hand-drawn stop motion reel that plays inside the charter page.
It's drawn live by code in the browser, so there's no video file to download.

## The files

| File | What it is |
|---|---|
| `reel.js` | All the drawing and animation code. **Edit this one.** |
| `preview.html` | Opens the reel by itself, full screen. Good for checking changes. |
| `inline.py` | Copies `reel.js` into `index.html`. Run `python3 trip-reel/inline.py` after every edit. |

Why the copy step? `index.html` is shared as one self-contained file (even its photos are embedded),
so the reel's code has to live inside it too. Keeping the code in `reel.js` makes it easier to read and edit.

## The storyboard (shot list)

| Time | Frames | Shot |
|---|---|---|
| 0–2.5s | 0–29 | The 34' Crusader motors out of Clearwater Marina |
| 2.5–4.5s | 30–53 | Underwater: a gag grouper fights the hook |
| 4.5–7.5s | 54–89 | Teen cranks the reel, rod bends harder, Dad cheers behind him |
| 7.5–10s | 90–119 | Camera flash: the catch held up, back ashore |

To change timing, edit the `SHOTS` list near the top of `reel.js`.

## Key ideas (VFX vocabulary)

- **Canvas**: an HTML element you can draw pixels on with JavaScript. Every frame here is a fresh drawing.
- **Real-time vs pre-rendered**: real-time is drawn on the viewer's device as it plays; pre-rendered is a video made ahead of time.
  Real-time means no download, so it starts almost instantly and stays sharp on any screen.
- **Frame rate and "on twos"**: screens refresh about 60 times a second, but hand animation traditionally uses 12 drawings per second.
  We only redraw 12 times a second (`FPS = 12`), which gives the stop motion feel and saves battery.
- **Line boil**: each frame, every pencil line is redrawn with a tiny random wobble, like a new drawing on paper. See `sketch()`.
- **Seeded randomness**: the wobble comes from a random number generator started from the frame number (`mulberry32`),
  so frame 42 always looks the same. That makes the reel repeatable and testable.
- **Hatching**: shading with parallel pencil strokes instead of solid color. See `hatch()`.
- **Puppet rigging**: people are drawn from a few joint points (head, shoulders, hips, hands, feet). Moving a hand point
  moves the whole arm. The teen's hand follows the reel's crank knob, which is how he "cranks". See `person()` and `rod()`.
- **Easing**: `ease()` makes motion start and stop gently instead of at constant speed (the boat pulling out).
- **Gate weave and vignette**: the whole frame jiggles a few pixels and the corners are darkened, like old film.
- **Aspect ratio 9:16**: portrait, like Reels and TikTok. CSS `aspect-ratio: 9/16` keeps that shape on any screen.

## Performance (measured in a headless Chrome)

- The reel's first frame draws within about 20 ms of its code running. No images or video to wait for.
- Each frame takes about 20–25 ms to draw, well inside the 83 ms budget at 12 fps.
- It pauses when scrolled off screen, pauses on tap, and shows a still frame for visitors who turn on "reduce motion".
- The whole page (with its embedded photos and Google Fonts) took about 0.3–0.6 s to become ready in testing, so that,
  not the reel, sets how fast the page appears.

## Ideas for next time

- Add a sound bed (reel clicks, gulls) behind a tap-to-unmute button. Browsers block sound until the viewer taps.
- Export an MP4 for Instagram Reels: render each frame to an image and join them with `ffmpeg` at 12 fps.
- Swap names and captions per guest so each curated page gets its own reel.
