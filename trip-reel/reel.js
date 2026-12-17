/*!
 * Opal Sands · Grouper Trip Reel
 * A 10 second, 9:16 (1080x1920) hand-drawn stop motion reel drawn live in the browser.
 *
 * HOW IT WORKS (the short version)
 * - Nothing is downloaded: every frame is drawn with code on a <canvas>, so the first
 *   frame appears as soon as this script runs (well under 200 ms).
 * - "Stop motion" look: we only draw 12 new frames per second ("on twos" in animation
 *   speak) instead of the screen's 60, and every frame re-wobbles each pencil line a
 *   little (animators call this "line boil").
 * - The wobble comes from a seeded random number generator: the same frame number always
 *   gives the same wobble, so the reel looks identical every time it plays.
 *
 * USAGE: put <canvas data-trip-reel></canvas> on a page and load this script.
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ *
   * 1. SETTINGS
   * ------------------------------------------------------------------ */
  var W = 1080, H = 1920;      // 9:16 portrait, "1080p" vertical
  var FPS = 12;                // stop motion frame rate
  var DUR = 10;                // seconds
  var TOTAL = FPS * DUR;       // 120 frames

  // Palette: "light black" ink and soft grays on warm paper
  var INK = '#3a3a3a', INK_SOFT = '#5c5c5c';
  var G1 = '#8c8c8c', G2 = '#a9a9a9', G3 = '#c4c4c4', G4 = '#dcdcdc', G5 = '#eaeaea';
  var PAPER = '#f1efea';
  var HAND = "'Caveat','Segoe Print','Bradley Hand','Chalkboard SE','Comic Sans MS','Marker Felt',cursive";

  // Shot list: [start frame, end frame, draw function]
  //   0.0s – 2.5s  Boat leaves Clearwater Marina
  //   2.5s – 4.5s  Underwater: gag grouper on the hook
  //   4.5s – 7.5s  Teen cranks the reel, rod bends, Dad smiles behind him
  //   7.5s – 10s   Fish landed, back ashore, photo moment
  var SHOTS = [
    [0, 30, shotMarina],
    [30, 54, shotUnderwater],
    [54, 90, shotFight],
    [90, 120, shotLanded]
  ];

  // Pencil background "plates" (AI-generated, then run through plates/pencil.py).
  // On the charter page they are embedded by inline.py; standalone they load from plates/.
  // Plates arrive through TripReel.setPlates({name: url}). Until each one has decoded,
  // its shot uses the code-drawn scenery, so the reel never waits on a download.
  var plates = {};
  function setPlates(src) {
    Object.keys(src).forEach(function (k) {
      var im = new Image();
      im.decoding = 'async';
      im.onload = function () { plates[k] = im; };
      im.src = src[k];
    });
  }

  // Draw a plate like a photographed drawing on an animation stand:
  // a slow push-in over the shot, plus a tiny shake and twist every frame (stop motion "boil").
  function plate(c, name, t, o) {
    var im = plates[name];
    if (!im) return false;                // not decoded yet: the shot falls back to code-drawn scenery
    o = o || {};
    var z = (o.zoom || 1.02) + (o.push == null ? 0.05 : o.push) * ease(t);
    c.save();
    c.translate(W / 2 + jit(4) + (o.panX || 0) * t, H / 2 + jit(4) + (o.panY || 0) * t);
    c.rotate(jit(0.003));
    c.scale(z, z);
    c.drawImage(im, -W / 2, -H / 2, W, H);
    c.restore();
    return true;
  }

  /* ------------------------------------------------------------------ *
   * 2. RANDOMNESS THAT REPEATS (seeded RNG)
   * ------------------------------------------------------------------ */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rnd = mulberry32(1);
  function jit(n) { return (rnd() - 0.5) * 2 * n; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function ease(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

  /* ------------------------------------------------------------------ *
   * 3. PENCIL TOOLS: every shape goes through these, so everything boils
   * ------------------------------------------------------------------ */
  // Draw a polyline / polygon as two slightly offset pencil passes.
  function sketch(c, pts, o) {
    o = o || {};
    var J = o.j == null ? 2.6 : o.j;
    var closed = !!o.closed;
    if (o.fill) {
      c.beginPath();
      for (var i = 0; i < pts.length; i++) {
        var fx = pts[i][0] + jit(J * 0.4), fy = pts[i][1] + jit(J * 0.4);
        i ? c.lineTo(fx, fy) : c.moveTo(fx, fy);
      }
      c.closePath();
      c.fillStyle = o.fill;
      c.fill();
      if (o.hatch) hatch(c, pts, o.hatch);
    }
    if (o.stroke === false) return;
    c.strokeStyle = o.stroke || INK;
    c.lineCap = 'round'; c.lineJoin = 'round';
    var passes = o.passes || 3;
    for (var k = 0; k < passes; k++) {
      var ox = jit(J), oy = jit(J);
      c.lineWidth = (o.w || 4) * (k ? 0.55 : 1);
      c.globalAlpha = k ? 0.38 : 0.92;
      c.beginPath();
      var n = pts.length, end = closed ? n + 1 : n;
      for (var m = 0; m < end; m++) {
        var p = pts[m % n];
        var x = p[0] + ox + jit(J * 0.35), y = p[1] + oy + jit(J * 0.35);
        m ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  // Pencil shading: parallel strokes clipped to a shape ("hatching").
  function hatch(c, pts, h) {
    var minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    pts.forEach(function (p) {
      minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
      minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
    });
    c.save();
    c.beginPath();
    pts.forEach(function (p, i) { i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); });
    c.closePath();
    c.clip();
    c.strokeStyle = h.color || G1;
    c.lineWidth = h.w || 2;
    c.globalAlpha = h.alpha == null ? 0.55 : h.alpha;
    var gap = h.gap || 16, a = h.angle == null ? -0.9 : h.angle;
    var cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    var r = Math.hypot(maxX - minX, maxY - minY) / 2 + 10;
    var ca = Math.cos(a), sa = Math.sin(a);
    c.beginPath();
    for (var d = -r; d < r; d += gap) {
      var dd = d + jit(gap * 0.25);
      var x0 = cx - sa * dd - ca * r, y0 = cy + ca * dd - sa * r;
      var x1 = cx - sa * dd + ca * r, y1 = cy + ca * dd + sa * r;
      c.moveTo(x0 + jit(3), y0 + jit(3));
      c.lineTo(x1 + jit(3), y1 + jit(3));
    }
    c.stroke();
    c.restore();
    c.globalAlpha = 1;
  }

  function ellipsePts(cx, cy, rx, ry, n, rot) {
    n = n || 28; rot = rot || 0;
    var out = [], cr = Math.cos(rot), sr = Math.sin(rot);
    for (var i = 0; i < n; i++) {
      var t = (i / n) * Math.PI * 2;
      var x = Math.cos(t) * rx, y = Math.sin(t) * ry;
      out.push([cx + x * cr - y * sr, cy + x * sr + y * cr]);
    }
    return out;
  }
  function circle(c, cx, cy, r, o) {
    o = o || {}; o.closed = true;
    sketch(c, ellipsePts(cx, cy, r, r, Math.max(10, Math.round(r / 3))), o);
  }
  function arcPts(cx, cy, r, a0, a1, n) {
    var out = []; n = n || 10;
    for (var i = 0; i <= n; i++) {
      var t = lerp(a0, a1, i / n);
      out.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]);
    }
    return out;
  }
  function bezPts(p0, p1, p2, n) {
    var out = []; n = n || 16;
    for (var i = 0; i <= n; i++) {
      var t = i / n, u = 1 - t;
      out.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
                u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
    }
    return out;
  }
  // A thick limb with an ink outline: draw a wide ink line, then a narrower colored one on top.
  function limb(c, pts, w, color) {
    sketch(c, pts, { w: w + 9, stroke: INK, passes: 1, j: 1.6 });
    sketch(c, pts, { w: w, stroke: color, passes: 1, j: 1 });
  }
  function scribbleText(c, text, x, y, size, o) {
    o = o || {};
    c.save();
    c.translate(x + jit(2), y + jit(2));
    c.rotate((o.rot || 0) + jit(0.012));
    c.font = (o.weight || '700') + ' ' + size + 'px ' + HAND;
    c.textAlign = o.align || 'center';
    c.textBaseline = 'middle';
    if (o.bg) {
      var m = c.measureText(text).width;
      var pad = size * 0.45;
      var bx = o.align === 'left' ? -pad : -m / 2 - pad;
      sketch(c, [[bx, -size * 0.8], [bx + m + pad * 2, -size * 0.8], [bx + m + pad * 2, size * 0.8], [bx, size * 0.8]],
        { closed: true, fill: o.bg, w: 3.5 });
    }
    c.fillStyle = o.color || INK;
    c.fillText(text, 0, 0);
    c.restore();
  }

  /* ------------------------------------------------------------------ *
   * 4. PAPER, WATER, SKY
   * ------------------------------------------------------------------ */
  var paperTiles = [];
  function makePaper() {
    for (var v = 0; v < 3; v++) {
      var p = document.createElement('canvas');
      p.width = W / 2; p.height = H / 2;
      var g = p.getContext('2d');
      var r = mulberry32(99 + v);
      g.fillStyle = PAPER; g.fillRect(0, 0, p.width, p.height);
      for (var i = 0; i < 2600; i++) {
        g.fillStyle = 'rgba(60,60,60,' + (r() * 0.07).toFixed(3) + ')';
        g.fillRect(r() * p.width, r() * p.height, 1 + r() * 1.5, 1 + r() * 1.5);
      }
      g.strokeStyle = 'rgba(80,80,80,0.05)';
      for (var k = 0; k < 120; k++) {
        var x = r() * p.width, y = r() * p.height;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 18 - 9, y + r() * 6 - 3); g.stroke();
      }
      paperTiles.push(p);
    }
  }
  function paper(c, f) {
    c.drawImage(paperTiles[f % 3], 0, 0, W, H);
  }
  function waves(c, y0, y1, f, o) {
    o = o || {};
    var gap = o.gap || 46, amp = o.amp || 7, drift = o.drift == null ? 9 : o.drift;
    for (var y = y0 + 14; y < y1; y += gap) {
      var row = Math.round(y);
      var seg = [];
      var off = ((f * drift + row * 3) % 160);
      for (var x = -160 + off; x < W + 160; x += 160) {
        var len = 60 + ((row * 7 + x) % 40);
        seg = [];
        for (var s = 0; s <= 6; s++) {
          var px = x + (s / 6) * len;
          seg.push([px, row + Math.sin(s / 6 * Math.PI * 2 + f * 0.6) * amp]);
        }
        sketch(c, seg, { w: o.w || 3, stroke: o.color || G1, passes: 1, j: 1.5 });
      }
    }
  }
  function cloud(c, x, y, s) {
    // Puffs drawn with outlines first, then refilled without outlines so the inner lines vanish.
    var puffs = [[-90, 0, 50], [-40, -30, 55], [20, -38, 60], [80, -12, 48], [110, 10, 36], [0, 10, 60]];
    puffs.forEach(function (b) { circle(c, x + b[0] * s, y + b[1] * s, b[2] * s, { fill: G5, w: 3.5 }); });
    puffs.forEach(function (b) { sketch(c, ellipsePts(x + b[0] * s, y + b[1] * s, b[2] * s - 5, b[2] * s - 5, 20), { closed: true, fill: G5, stroke: false, j: 0 }); });
    c.fillStyle = G5; c.fillRect(x - 128 * s, y + 10 * s, 262 * s, 24 * s);
    sketch(c, [[x - 135 * s, y + 34 * s], [x + 142 * s, y + 34 * s]], { w: 3.5 });
  }
  function gull(c, x, y, s, f) {
    var flap = Math.sin(f * 1.7 + x) * 12 * s;
    sketch(c, [[x - 34 * s, y - 6 * s + flap], [x - 14 * s, y - 14 * s], [x, y], [x + 14 * s, y - 14 * s], [x + 34 * s, y - 6 * s + flap]], { w: 3.5, passes: 1 });
  }
  function sun(c, x, y, r, f) {
    circle(c, x, y, r, { fill: G5, w: 4 });
    for (var i = 0; i < 12; i++) {
      var a = i / 12 * Math.PI * 2 + (f % 2) * 0.12;
      sketch(c, [[x + Math.cos(a) * (r + 20), y + Math.sin(a) * (r + 20)], [x + Math.cos(a) * (r + 52), y + Math.sin(a) * (r + 52)]], { w: 3.5, passes: 1 });
    }
  }
  function palm(c, x, y, h, lean) {
    var top = [x + lean, y - h];
    sketch(c, bezPts([x, y], [x + lean * 0.2, y - h * 0.5], top, 10), { w: 12, stroke: INK_SOFT, passes: 1 });
    for (var i = 0; i < 6; i++) {
      var a = -Math.PI / 2 + (i - 2.5) * 0.55;
      var tip = [top[0] + Math.cos(a) * h * 0.38, top[1] + Math.sin(a) * h * 0.22 + h * 0.12];
      sketch(c, bezPts(top, [top[0] + Math.cos(a) * h * 0.22, top[1] - h * 0.08], tip, 8), { w: 6, passes: 1 });
    }
  }

  /* ------------------------------------------------------------------ *
   * 5. CHARACTERS AND PROPS
   * ------------------------------------------------------------------ */
  // The 34 ft Crusader sportfisher, side view, bow facing right. Origin = waterline centre.
  function boat(c, x, y, s, tilt) {
    c.save();
    c.translate(x, y); c.rotate(tilt || 0); c.scale(s, s);
    // outriggers and T-top
    sketch(c, [[10, -262], [-250, -470]], { w: 3 });
    sketch(c, [[40, -262], [-150, -500]], { w: 3, stroke: INK_SOFT });
    sketch(c, [[-85, -262], [110, -262], [100, -278], [-75, -278]], { closed: true, fill: G3, w: 4 });
    [-60, 85].forEach(function (px) { sketch(c, [[px, -262], [px, -152]], { w: 4 }); });
    // flybridge rail
    sketch(c, [[-70, -152], [-62, -200], [80, -200], [95, -152]], { w: 3.5 });
    // cabin
    sketch(c, [[-60, -80], [-48, -152], [112, -152], [158, -96]], { closed: true, fill: G4, w: 4.5 });
    sketch(c, [[-34, -140], [98, -140], [130, -104], [-38, -104]], { closed: true, fill: G1, w: 3.5, hatch: { color: INK, gap: 12, alpha: 0.35 } });
    sketch(c, [[30, -140], [34, -104]], { w: 3 });
    // hull
    var hull = [[-262, -74], [-100, -80], [100, -94], [232, -114], [274, -110], [252, -60], [205, 12], [-240, 24], [-262, 16]];
    sketch(c, hull, { closed: true, fill: '#f6f6f4', w: 5 });
    sketch(c, [[-258, -38], [-100, -42], [100, -50], [236, -66]], { w: 7, stroke: G1, passes: 1 });
    sketch(c, [[-262, -80], [-100, -86], [100, -100], [232, -120], [274, -116]], { w: 4 });
    // rod holders and cockpit rail
    sketch(c, [[-235, -80], [-262, -150]], { w: 3 });
    sketch(c, [[-205, -82], [-215, -160]], { w: 3 });
    c.font = '700 24px ' + HAND; c.fillStyle = INK; c.textAlign = 'center';
    c.fillText('CRUSADER 34', -60, -12);
    c.restore();
  }

  // Gag grouper, mouth facing left. Origin = body centre.
  function grouper(c, x, y, s, rot, f) {
    c.save();
    c.translate(x, y); c.rotate(rot || 0); c.scale(s, s);
    var tailFlick = Math.sin((f || 0) * 1.9) * 18;
    // tail
    sketch(c, [[250, -48], [385, -118 + tailFlick], [366, 0 + tailFlick * 0.5], [385, 116 + tailFlick], [250, 48]], { closed: true, fill: G2, w: 4.5, hatch: { gap: 14, angle: 0.2 } });
    // dorsal fin (spiny front, soft rear)
    var dors = [[-170, -112]];
    for (var i = 0; i < 9; i++) { dors.push([-150 + i * 26, -185 + (i % 2) * 18]); dors.push([-140 + i * 26, -135]); }
    dors.push([120, -176], [205, -150], [230, -80]);
    sketch(c, dors, { closed: true, fill: G3, w: 3.5 });
    // anal + pelvic fins
    sketch(c, [[120, 96], [150, 160], [220, 140], [230, 70]], { closed: true, fill: G3, w: 3.5 });
    sketch(c, [[-120, 110], [-90, 175], [-40, 165], [-50, 112]], { closed: true, fill: G3, w: 3.5 });
    // body
    var body = [[-300, -8], [-245, -82], [-120, -126], [0, -132], [150, -110], [262, -52], [262, 50], [150, 100], [0, 124], [-150, 104], [-262, 52], [-318, 8]];
    sketch(c, body, { closed: true, fill: G2, w: 5 });
    // pale belly
    sketch(c, [[-262, 40], [-150, 92], [0, 112], [150, 90], [200, 70], [0, 60], [-180, 46]], { closed: true, fill: G3, stroke: false });
    // gag "worm" markings, clipped inside the body
    c.save();
    c.beginPath(); body.forEach(function (p, k) { k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.closePath(); c.clip();
    var mr = mulberry32(7);
    for (var m = 0; m < 26; m++) {
      var mx = -200 + mr() * 440, my = -110 + mr() * 160, ma = mr() * Math.PI;
      var w = [];
      for (var q = 0; q < 5; q++) w.push([mx + Math.cos(ma) * q * 14, my + Math.sin(ma) * q * 14 + Math.sin(q * 1.8) * 7]);
      sketch(c, w, { w: 7, stroke: G1, passes: 1, j: 1.8 });
    }
    c.restore();
    sketch(c, body, { closed: true, w: 5, passes: 1 });
    // gill cover, eye, mouth, pectoral fin
    sketch(c, bezPts([-150, -96], [-112, -10], [-140, 82]), { w: 4 });
    sketch(c, [[-90, -10], [-20, -50], [-10, 30]], { closed: true, fill: G3, w: 3.5, hatch: { gap: 10, angle: 0.6 } });
    circle(c, -222, -46, 20, { fill: '#fafafa', w: 4 });
    circle(c, -218, -44, 8, { fill: INK, w: 2 });
    sketch(c, [[-318, 8], [-258, 6], [-238, 22]], { w: 4 });
    c.restore();
  }

  // A person, drawn from a few joint positions (like a puppet).
  // p: {head, r, sh:[x,y] shoulder centre, hip, hands:[[..],[..]], feet:[[..],[..]],
  //     shirt, shorts, hat:'cap'|'hair', facing:1|-1|0, smile, shades}
  function person(c, p) {
    var skin = '#ededeb';
    var bw = p.r * 1.15; // half shoulder width
    function knee(hip, foot) { return [lerp(hip[0], foot[0], 0.5) + 12 * (p.facing || 1), lerp(hip[1], foot[1], 0.5)]; }
    function elbow(sh, hand, bend) {
      var mx = (sh[0] + hand[0]) / 2, my = (sh[1] + hand[1]) / 2;
      var dx = hand[0] - sh[0], dy = hand[1] - sh[1], L = Math.hypot(dx, dy) || 1;
      return [mx - dy / L * bend, my + dx / L * bend];
    }
    var hipL = [p.hip[0] - bw * 0.55, p.hip[1]], hipR = [p.hip[0] + bw * 0.55, p.hip[1]];
    // legs
    [[hipL, p.feet[0]], [hipR, p.feet[1]]].forEach(function (lg) {
      limb(c, [lg[0], knee(lg[0], lg[1]), lg[1]], p.r * 0.52, skin);
      sketch(c, ellipsePts(lg[1][0] + 14 * (p.facing || 1), lg[1][1] + 6, p.r * 0.42, p.r * 0.17), { closed: true, fill: G1, w: 3.5 });
    });
    // shorts
    sketch(c, [[hipL[0] - 14, p.hip[1] - 30], [hipR[0] + 14, p.hip[1] - 30], [hipR[0] + 22, p.hip[1] + p.r * 1.05], [p.hip[0] + 4, p.hip[1] + p.r * 0.95], [hipL[0] - 22, p.hip[1] + p.r * 1.05]],
      { closed: true, fill: p.shorts || G1, w: 4, hatch: { gap: 13, color: INK, alpha: 0.3 } });
    // torso (shirt)
    var shL = [p.sh[0] - bw, p.sh[1]], shR = [p.sh[0] + bw, p.sh[1]];
    sketch(c, [shL, shR, [hipR[0] + 16, p.hip[1] - 26], [hipL[0] - 16, p.hip[1] - 26]],
      { closed: true, fill: p.shirt || G3, w: 4.5, hatch: { gap: 18, alpha: 0.35 } });
    // arms (back arm first)
    var arms = [[shL, p.hands[0], p.bend ? p.bend[0] : 20], [shR, p.hands[1], p.bend ? p.bend[1] : -20]];
    arms.forEach(function (a) {
      var e = elbow(a[0], a[1], a[2]);
      limb(c, [a[0], e], p.r * 0.5, p.shirt || G3);
      limb(c, [[lerp(a[0][0], e[0], 0.75), lerp(a[0][1], e[1], 0.75)], e, a[1]], p.r * 0.4, skin);
      circle(c, a[1][0], a[1][1], p.r * 0.27, { fill: skin, w: 3.5 });
    });
    // neck + head
    limb(c, [[p.sh[0], p.sh[1]], [p.head[0], p.head[1] + p.r * 0.7]], p.r * 0.4, skin);
    circle(c, p.head[0], p.head[1], p.r, { fill: skin, w: 4.5 });
    var fx = p.facing || 0, hx = p.head[0], hy = p.head[1], r = p.r;
    // ears
    if (fx) circle(c, hx - fx * r * 0.35, hy + r * 0.05, r * 0.16, { fill: skin, w: 3 });
    // face
    var ex = hx + fx * r * 0.42;
    if (p.shades) {
      sketch(c, [[ex - r * 0.48, hy - r * 0.2], [ex + r * 0.48, hy - r * 0.2], [ex + r * 0.42, hy + r * 0.06], [ex - r * 0.42, hy + r * 0.06]], { closed: true, fill: INK_SOFT, w: 3 });
    } else {
      var eyes = fx ? [ex] : [hx - r * 0.33, hx + r * 0.33];
      eyes.forEach(function (x) { circle(c, x, hy - r * 0.12, r * 0.08, { fill: INK, w: 2, j: 1 }); });
      sketch(c, [[(fx ? ex : hx) - r * 0.2, hy - r * 0.38], [(fx ? ex : hx) + r * 0.2, hy - r * 0.42]], { w: 3, passes: 1 });
    }
    // nose
    sketch(c, [[hx + fx * r * 0.62, hy - r * 0.02], [hx + fx * r * (fx ? 0.8 : 0) , hy + r * 0.16], [hx + fx * r * 0.6, hy + r * 0.2]], { w: 3, passes: 1 });
    // big smile
    var sx = hx + fx * r * 0.35;
    sketch(c, arcPts(sx, hy + r * 0.2, r * 0.36, 0.15 * Math.PI, 0.85 * Math.PI, 8), { w: 4 });
    if (p.mustache) sketch(c, [[sx - r * 0.3, hy + r * 0.34], [sx, hy + r * 0.26], [sx + r * 0.3, hy + r * 0.34]], { w: 6, passes: 1 });
    // hair or cap
    if (p.hat === 'cap') {
      sketch(c, arcPts(hx, hy - r * 0.15, r * 1.02, Math.PI * 1.02, Math.PI * 1.98, 10).concat([[hx + r, hy - r * 0.2]]), { closed: true, fill: G1, w: 4, hatch: { gap: 10, color: INK, alpha: 0.4 } });
      var bx = fx >= 0 ? 1 : -1;
      sketch(c, [[hx + bx * r * 0.6, hy - r * 0.28], [hx + bx * r * 1.55, hy - r * 0.2], [hx + bx * r * 0.9, hy - r * 0.08]], { closed: true, fill: G1, w: 4 });
    } else {
      var tufts = [];
      for (var t = 0; t <= 9; t++) {
        var a = Math.PI * (1.05 + t * 0.1);
        var rr = r * (t % 2 ? 1.0 : 1.22);
        tufts.push([hx + Math.cos(a) * rr - fx * r * 0.1, hy - r * 0.08 + Math.sin(a) * rr]);
      }
      sketch(c, tufts, { closed: true, fill: INK_SOFT, w: 3.5 });
    }
  }

  // Fishing rod with spinning reel. Returns useful points (fore grip, crank knob, tip).
  function rod(c, butt, angle, len, bend, f) {
    var dir = [Math.cos(angle), Math.sin(angle)];
    var ctrl = [butt[0] + dir[0] * len * 0.55, butt[1] + dir[1] * len * 0.55];
    var ta = angle + bend;
    var tip = [ctrl[0] + Math.cos(ta) * len * 0.5, ctrl[1] + Math.sin(ta) * len * 0.5];
    var pts = bezPts(butt, ctrl, tip, 24);
    for (var i = 0; i < pts.length - 1; i++) {
      var w = lerp(15, 4, i / (pts.length - 1));
      sketch(c, [pts[i], pts[i + 1]], { w: w, passes: 1, j: 0.8 });
    }
    // line guides
    [6, 12, 18, 23].forEach(function (k) { circle(c, pts[k][0], pts[k][1] + 9, 5, { w: 2.5, j: 0.8 }); });
    // reel hangs below the rod
    var rp = pts[4];
    var nrm = [-dir[1], dir[0]];
    var rc = [rp[0] + nrm[0] * 46, rp[1] + nrm[1] * 46];
    sketch(c, [rp, rc], { w: 7, passes: 1 });
    circle(c, rc[0], rc[1], 30, { fill: G2, w: 4.5 });
    circle(c, rc[0], rc[1], 12, { fill: G4, w: 3 });
    var th = f * 1.45;
    var knob = [rc[0] + Math.cos(th) * 54, rc[1] + Math.sin(th) * 54];
    sketch(c, [rc, knob], { w: 6, passes: 1 });
    // motion arc around the crank (cartoon spin lines)
    sketch(c, arcPts(rc[0], rc[1], 74, th - 1.6, th - 0.3, 8), { w: 3, stroke: INK_SOFT, passes: 1 });
    return { grip: pts[9], knob: knob, tip: pts[pts.length - 1] };
  }

  /* ------------------------------------------------------------------ *
   * 6. THE FOUR SHOTS
   * ------------------------------------------------------------------ */
  function shotMarina(c, f, t) {
    if (plate(c, 'marina', t, { zoom: 1.04, push: 0.1, panX: 40, panY: -30 })) {
      // the boat is in the drawing; we add moving water, spray and gulls
      for (var w = 0; w < 14; w++) {
        var wy = 1060 + (w % 7) * 70, wx = ((w * 173 + f * 22) % 1300) - 100;
        sketch(c, [[wx, wy], [wx + 40, wy - 6], [wx + 80, wy]], { w: 3, stroke: G1, passes: 1 });
      }
      for (var sp = 0; sp < 6; sp++) {
        var a = -2.4 + sp * 0.18;
        var rr = 40 + ((f + sp) % 3) * 18;
        sketch(c, [[170 + Math.cos(a) * 20, 1250 + Math.sin(a) * 20], [170 + Math.cos(a) * rr, 1250 + Math.sin(a) * rr]], { w: 3.5, passes: 1 });
      }
      gull(c, 300 + f * 9, 260 - f * 2, 1.2, f);
      gull(c, 460 + f * 7, 330 - f * 1.5, 0.9, f + 3);
      caption(c, f, '6:45 AM \u00b7 Leaving Clearwater Marina');
      return;
    }
    // sky
    sun(c, 800, 360, 86, f);
    cloud(c, 260, 300, 1.1);
    cloud(c, 720, 560, 0.7);
    gull(c, 300 + f * 6, 480 - f * 1.5, 1, f);
    gull(c, 420 + f * 5, 540 - f, 0.75, f + 3);
    // distant Clearwater skyline + causeway bridge
    var hz = 800;
    var bl = mulberry32(3), bx = 30;
    while (bx < 560) {
      var bw = 50 + bl() * 50, bh = 70 + bl() * 170;
      sketch(c, [[bx, hz], [bx, hz - bh], [bx + bw, hz - bh], [bx + bw, hz]], { closed: true, fill: G4, w: 3, hatch: { gap: 14, alpha: 0.25, angle: 1.57 } });
      bx += bw + 6;
    }
    sketch(c, bezPts([560, hz], [820, hz - 120], [1080, hz - 20], 16), { w: 4 });
    for (var k = 0; k < 7; k++) { var xx = 600 + k * 70; sketch(c, [[xx, hz - 40 - Math.sin(k / 6 * Math.PI) * 50], [xx, hz]], { w: 2.5, passes: 1 }); }
    // water
    sketch(c, [[0, hz], [W, hz], [W, H], [0, H]], { closed: true, fill: G5, w: 4 });
    waves(c, hz, 1500, f, { gap: 52 });
    // the boat motors out of the marina, left to right
    var bxp = lerp(150, 820, ease(t)), bob = Math.sin(f * 0.9) * 6;
    // wake
    for (var wv = 0; wv < 3; wv++) {
      var wx = bxp - 270 - wv * 90;
      sketch(c, [[wx, 1150 + bob - wv * 6], [wx - 80, 1150 - 26 - wv * 12], [wx - 160, 1150 - 30 - wv * 16]], { w: 3.5, stroke: G1, passes: 1 });
      sketch(c, [[wx, 1150 + bob + 8], [wx - 80, 1150 + 40 + wv * 12], [wx - 160, 1150 + 48 + wv * 16]], { w: 3.5, stroke: G1, passes: 1 });
    }
    boat(c, bxp, 1150 + bob, 1.0, Math.sin(f * 0.7) * 0.015 - 0.02);
    // water line overlapping hull
    waves(c, 1150, 1200, f, { gap: 60, amp: 5, color: INK_SOFT });
    // channel marker
    sketch(c, [[980, 1290], [985, 1010]], { w: 12, passes: 1 });
    sketch(c, [[940, 1020], [1030, 1020], [985, 940]], { closed: true, fill: G2, w: 4 });
    scribbleText(c, '2', 985, 995, 40);
    // foreground dock + pilings
    sketch(c, [[0, 1600], [W, 1540], [W, 1640], [0, 1710]], { closed: true, fill: G3, w: 5, hatch: { gap: 22, angle: 1.45, alpha: 0.45 } });
    sketch(c, [[0, 1710], [W, 1640], [W, 1680], [0, 1752]], { closed: true, fill: G1, w: 4 });
    [70, 330, 610, 900].forEach(function (px, i) {
      var top = 1360 - (i % 2) * 40;
      sketch(c, [[px - 30, top], [px + 30, top], [px + 28, 1880], [px - 28, 1880]], { closed: true, fill: G2, w: 4.5, hatch: { gap: 12, angle: 1.5, alpha: 0.5 } });
      sketch(c, ellipsePts(px, top, 30, 9), { closed: true, fill: G4, w: 3.5 });
    });
    // dock sign
    sketch(c, [[220, 1540], [222, 1400]], { w: 9, passes: 1 });
    sketch(c, [[740, 1500], [738, 1360]], { w: 9, passes: 1 });
    sketch(c, [[150, 1330], [820, 1300], [820, 1420], [150, 1450]], { closed: true, fill: '#fbfbf8', w: 5 });
    scribbleText(c, 'CLEARWATER MARINA', 485, 1378, 58, { rot: -0.045 });
    waves(c, 1752, H, f, { gap: 50 });
    caption(c, f, '6:45 AM · Leaving the marina');
  }

  function shotUnderwater(c, f, t) {
    if (!plate(c, 'underwater', t, { zoom: 1.1, push: 0.04, panY: -40 })) shotUnderwaterScenery(c, f);
    // the grouper fights the hook
    var thr = Math.sin(f * 1.4) * 0.2;
    var gx = 520 + Math.sin(f * 0.9) * 30, gy = 900 + Math.cos(f * 1.1) * 26 - t * 120;
    var s = 1.18;
    var mouth = [gx + Math.cos(thr) * -318 * s, gy + Math.sin(thr) * -318 * s];
    sketch(c, [[mouth[0] + 160, 0], mouth], { w: 3, j: 1 });
    grouper(c, gx, gy, s, thr, f);
    sketch(c, arcPts(mouth[0] + 6, mouth[1] + 14, 14, -Math.PI * 0.5, Math.PI * 0.9, 8), { w: 4 });
    for (var q = 0; q < 9; q++) {
      var by = (1300 - ((f * 40 + q * 150) % 1100));
      circle(c, mouth[0] - 40 + Math.sin(q * 2.1 + f * 0.5) * 50, by, 8 + (q % 3) * 5, { w: 3, fill: 'rgba(255,255,255,0.4)' });
    }
    [[-1, -1], [-1, 1], [1, -1]].forEach(function (d) {
      var x0 = gx + d[0] * 470, y0 = gy + d[1] * 230;
      sketch(c, [[x0, y0], [x0 + d[0] * 60, y0 + d[1] * 30]], { w: 5, passes: 1 });
      sketch(c, [[x0 + 10, y0 + d[1] * 40], [x0 + d[0] * 60 + 10, y0 + d[1] * 70]], { w: 5, passes: 1 });
    });
    caption(c, f, '40 ft down \u00b7 Gag grouper on!');
  }

  // Code-drawn fallback scenery for the underwater shot (used until the plate is ready)
  function shotUnderwaterScenery(c, f) {
    // deep water: gray wash with light rays
    var g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#d2d2d0'); g.addColorStop(1, '#9d9d9b');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.globalAlpha = 0.25;
    for (var i = 0; i < 5; i++) {
      var x = 120 + i * 220 + (f % 2) * 8;
      sketch(c, [[x, 0], [x + 90, 0], [x + 260, H], [x + 120, H]], { closed: true, fill: '#ffffff', stroke: false });
    }
    c.globalAlpha = 1;
    // surface
    var surf = [];
    for (var sx = 0; sx <= W; sx += 60) surf.push([sx, 90 + Math.sin(sx * 0.02 + f) * 12]);
    sketch(c, surf, { w: 4 });
    // small baitfish in the distance
    for (var b = 0; b < 5; b++) {
      var fx0 = (b * 230 + f * 14) % (W + 200) - 100, fy0 = 380 + b * 70;
      sketch(c, [[fx0, fy0], [fx0 + 26, fy0 - 9], [fx0 + 44, fy0], [fx0 + 26, fy0 + 9]], { closed: true, fill: G3, w: 2.5 });
      sketch(c, [[fx0 + 44, fy0], [fx0 + 58, fy0 - 9], [fx0 + 58, fy0 + 9]], { closed: true, fill: G3, w: 2.5 });
    }
    // reef
    var reef = [[0, 1560], [110, 1480], [230, 1530], [330, 1440], [470, 1520], [600, 1470], [760, 1540], [880, 1450], [1000, 1510], [W, 1470], [W, H], [0, H]];
    sketch(c, reef, { closed: true, fill: G1, w: 5, hatch: { gap: 14, color: INK, alpha: 0.35 } });
    [[150, 1490], [820, 1470], [960, 1495]].forEach(function (cp, k) {
      for (var a = 0; a < 5; a++) {
        var ang = -Math.PI / 2 + (a - 2) * 0.3 + Math.sin(f * 0.8 + k) * 0.06;
        sketch(c, bezPts(cp, [cp[0] + Math.cos(ang) * 60, cp[1] + Math.sin(ang) * 80], [cp[0] + Math.cos(ang) * 90, cp[1] + Math.sin(ang) * 150]), { w: 5, stroke: INK_SOFT, passes: 1 });
      }
    });
  }

  function shotFight(c, f, t) {
    var hasPlate = plate(c, 'deck', t, { zoom: 1.03, push: 0.05 });
    var splash = hasPlate ? [1030, 820] : [1010, 1180];
    if (!hasPlate) fightScenery(c, f);
    fightAction(c, f, t, splash);
  }
  function fightScenery(c, f) {
    var hz = 860;
    cloud(c, 820, 330, 0.9);
    cloud(c, 230, 520, 0.6);
    gull(c, 600, 420, 0.9, f);
    sketch(c, [[0, hz], [W, hz], [W, 1280], [0, 1280]], { closed: true, fill: G5, w: 4 });
    waves(c, hz, 1250, f, { gap: 54 });
    // transom (back wall of the boat) and deck
    sketch(c, [[0, 1240], [W, 1220], [W, 1450], [0, 1470]], { closed: true, fill: '#f6f6f4', w: 5 });
    sketch(c, [[0, 1240], [W, 1220], [W, 1262], [0, 1282]], { closed: true, fill: G3, w: 4 });
    sketch(c, [[0, 1470], [W, 1450], [W, H], [0, H]], { closed: true, fill: G4, w: 5 });
    for (var pl = 0; pl < 7; pl++) sketch(c, [[pl * 180 - 40, H], [pl * 160 + 30, 1460]], { w: 3, stroke: G1, passes: 1 });
    sketch(c, [[860, 1240], [900, 1130]], { w: 8, passes: 1 });
    sketch(c, [[960, 1236], [1000, 1120]], { w: 8, passes: 1 });
  }
  function fightAction(c, f, t, splash) {
    // the line enters the water with a splash
    for (var sp = 0; sp < 7; sp++) {
      var a = -Math.PI / 2 + (sp - 3) * 0.32;
      var rr = 40 + ((f + sp) % 3) * 22;
      sketch(c, [[splash[0] + Math.cos(a) * 20, splash[1] + Math.sin(a) * 20], [splash[0] + Math.cos(a) * rr, splash[1] + Math.sin(a) * rr]], { w: 4, passes: 1 });
    }
    // Dad, behind, cheering
    var dadBounce = Math.abs(Math.sin(f * 0.8)) * 14;
    person(c, {
      head: [215, 900 - dadBounce], r: 68, sh: [215, 1010 - dadBounce], hip: [215, 1300 - dadBounce * 0.5],
      hands: [[96, 830 - dadBounce * 1.4], [335, 1130]], bend: [40, -30],
      feet: [[170, 1690], [270, 1700]], shirt: G2, shorts: G1, hat: 'cap', facing: 1, shades: true, mustache: true
    });
    // fist-pump motion lines
    sketch(c, [[60, 760 - dadBounce], [40, 720 - dadBounce]], { w: 4, passes: 1 });
    sketch(c, [[110, 750 - dadBounce], [116, 705 - dadBounce]], { w: 4, passes: 1 });
    // the rod bends harder and pumps as the fish pulls
    var bend = lerp(0.25, 0.95, ease(t)) + Math.sin(f * 1.3) * 0.08;
    var lean = Math.sin(f * 1.3) * 10;
    var butt = [520 - lean, 1300];
    var r = rod(c, butt, -0.95, 720, bend, f);
    // line from the rod tip to the splash
    sketch(c, [r.tip, splash], { w: 2.5, j: 1 });
    // the teen, leaning back and cranking
    person(c, {
      head: [455 - lean * 2, 960], r: 62, sh: [470 - lean * 1.6, 1060], hip: [495 - lean, 1330],
      hands: [r.knob, r.grip], bend: [-50, 30],
      feet: [[420, 1750], [600, 1730]], shirt: G4, shorts: G1, hat: 'hair', facing: 1
    });
    // effort marks
    if (f % 2) sketch(c, [[355, 900], [320, 880]], { w: 4, passes: 1 });
    scribbleText(c, 'Keep cranking!', 330, 1560, 54, { rot: -0.06, bg: '#fbfbf8' });
    caption(c, f, 'Fish on! The rod bends double');
  }

  function shotLanded(c, f, t) {
    var hasPlate = plate(c, 'dock', t, { zoom: 1.03, push: 0.04 });
    if (!hasPlate) landedScenery(c, f);
    c.save();
    // on the drawing, the cockpit sits higher up the frame, so stand the family up there
    if (hasPlate) { c.translate(W / 2, 0); c.scale(0.88, 0.88); c.translate(-W / 2, -150); }
    landedAction(c, f, t);
    c.restore();
    scribbleText(c, 'Gag grouper \u00b7 34\u2019 Crusader', W / 2, 1600, 50, { rot: 0.03, bg: '#fbfbf8' });
    scribbleText(c, 'Opal Sands \u00b7 Clearwater Beach', W / 2, 1830, 46, { bg: '#fbfbf8' });
    caption(c, f, 'Landed! Back ashore by noon');
    var since = f - 90;
    if (since < 3) { c.fillStyle = 'rgba(255,255,255,' + (0.85 - since * 0.3) + ')'; c.fillRect(0, 0, W, H); }
  }
  function landedScenery(c, f) {
    var hz = 900;
    sun(c, 860, 320, 72, f);
    cloud(c, 260, 360, 0.8);
    sketch(c, [[0, hz], [W, hz - 20], [W, 1050], [0, 1080]], { closed: true, fill: G5, w: 4 });
    waves(c, hz, 1040, f, { gap: 44, amp: 4 });
    // beach strip, resort tower, palms
    sketch(c, [[0, 1080], [W, 1050], [W, 1140], [0, 1170]], { closed: true, fill: '#f4f1ea', w: 4 });
    sketch(c, [[620, 1062], [620, 640], [700, 600], [780, 640], [780, 1056]], { closed: true, fill: G4, w: 4.5 });
    for (var fl = 0; fl < 9; fl++) sketch(c, [[630, 680 + fl * 42], [770, 680 + fl * 42]], { w: 2.5, stroke: G1, passes: 1 });
    palm(c, 120, 1100, 300, 40); palm(c, 960, 1080, 260, -30); palm(c, 880, 1090, 200, 26);
    // dock pilings behind the boat
    [40, 1030].forEach(function (px) { sketch(c, [[px - 26, 1040], [px + 26, 1040], [px + 24, 1340], [px - 24, 1340]], { closed: true, fill: G2, w: 4, hatch: { gap: 12, angle: 1.5 } }); });
    // boat rail + deck
    sketch(c, [[0, 1260], [W, 1250], [W, 1300], [0, 1310]], { closed: true, fill: G3, w: 4.5 });
    sketch(c, [[0, 1310], [W, 1300], [W, H], [0, H]], { closed: true, fill: G4, w: 5 });
  }
  function landedAction(c, f, t) {
    // Dad behind, hand on his son's shoulder, thumbs up
    person(c, {
      head: [770, 740], r: 70, sh: [770, 860], hip: [770, 1170],
      hands: [[600, 940], [915, 720]], bend: [-30, 40],
      feet: [[720, 1600], [830, 1610]], shirt: G2, shorts: G1, hat: 'cap', facing: 0, shades: true, mustache: true
    });
    sketch(c, [[912, 704], [912, 664]], { w: 12, passes: 1 });
    // the teen holds up the catch
    var lift = ease(t * 3) * 40;
    person(c, {
      head: [470, 870 - lift * 0.3], r: 64, sh: [470, 985], hip: [470, 1300],
      hands: [[300, 1140 - lift], [650, 1130 - lift]], bend: [50, -50],
      feet: [[400, 1740], [540, 1745]], shirt: G4, shorts: G1, hat: 'hair', facing: 0
    });
    grouper(c, 480, 1120 - lift, 0.78, -0.05 + Math.sin(f * 0.7) * 0.03, f);
    // hands over the fish
    circle(c, 300, 1145 - lift, 18, { fill: '#ededeb', w: 3.5 });
    circle(c, 650, 1135 - lift, 18, { fill: '#ededeb', w: 3.5 });
    // sparkle marks around the catch
    [[150, 980], [830, 1050], [190, 1270], [790, 1240]].forEach(function (sp, k) {
      if ((f + k) % 3 === 0) return;
      for (var a = 0; a < 4; a++) {
        var ang = a * Math.PI / 2 + 0.4;
        sketch(c, [[sp[0] + Math.cos(ang) * 10, sp[1] + Math.sin(ang) * 10], [sp[0] + Math.cos(ang) * 30, sp[1] + Math.sin(ang) * 30]], { w: 4, passes: 1 });
      }
    });
  }

  function caption(c, f, text) {
    scribbleText(c, text, W / 2, 150, 56, { bg: '#fbfbf8', rot: -0.02 });
  }

  /* ------------------------------------------------------------------ *
   * 7. RENDER ONE FRAME
   * ------------------------------------------------------------------ */
  function drawFrame(c, f) {
    f = ((f % TOTAL) + TOTAL) % TOTAL;
    rnd = mulberry32(1000 + f);             // same frame -> same wobble
    c.save();
    c.translate(jit(3), jit(3));            // tiny "gate weave", like a film camera
    paper(c, f);
    for (var i = 0; i < SHOTS.length; i++) {
      var s = SHOTS[i];
      if (f >= s[0] && f < s[1]) { s[2](c, f, (f - s[0]) / (s[1] - s[0])); break; }
    }
    c.restore();
    // soft vignette
    var v = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.62);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(40,40,40,0.28)');
    c.fillStyle = v; c.fillRect(0, 0, W, H);
  }

  /* ------------------------------------------------------------------ *
   * 8. PLAYER: plays on loop, pauses when off screen, tap to pause
   * ------------------------------------------------------------------ */
  function mount(canvas) {
    canvas.width = W; canvas.height = H;
    var c = canvas.getContext('2d');
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var playing = !reduce, visible = true, start = performance.now(), pausedAt = 0, last = -1;
    drawFrame(c, reduce ? 100 : 0);          // first frame immediately
    api.firstFrameMs = performance.now();    // time from page start to first frame (for testing)
    function tick(now) {
      if (playing && visible) {
        var f = Math.floor(((now - start) / 1000) * FPS) % TOTAL;
        if (f !== last) { drawFrame(c, f); last = f; }   // only redraw 12x per second
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    function toggle() {
      if (playing) { playing = false; pausedAt = performance.now(); }
      else { playing = true; start += performance.now() - pausedAt; if (reduce) { start = performance.now(); reduce = false; } }
      canvas.setAttribute('aria-pressed', String(!playing));
    }
    canvas.addEventListener('click', toggle);
    canvas.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        var was = visible; visible = es[0].isIntersecting;
        if (visible && !was && playing) start = performance.now() - (last / FPS) * 1000;
      }).observe(canvas);
    }
  }

  makePaper();
  var api = { W: W, H: H, FPS: FPS, TOTAL: TOTAL, drawFrame: drawFrame, mount: mount, setPlates: setPlates };
  window.TripReel = api;
  // Start any reel canvas already on the page now (this script sits right after it),
  // instead of waiting for the rest of the page to download.
  document.querySelectorAll('canvas[data-trip-reel]').forEach(function (cv) {
    if (!cv.dataset.mounted) { cv.dataset.mounted = '1'; mount(cv); }
  });
})();
