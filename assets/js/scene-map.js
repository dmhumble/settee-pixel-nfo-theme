/* Scene effects map: decodes one `sceneMaps` entry of scenes-365.json and holds
   the maths for drawing its lights. Pure: no DOM, no drawing.

   Entry (ruling R19): { s: "in"|"out"|"mix", l: "<9 chars per light>",
                         b: { "<index in l>": [l, t, r, b] x1000 } (optional),
                         r: "<9 chars per region: W|S|C|R + 4x 2-char base36 0..1000>" (optional) }
   One light, 9 chars:
     0-1 x  base 36, 0..1000 (fraction of picture width x1000)
     2-3 y  base 36, 0..1000 (fraction of picture height x1000)
     4   r  base 36, 1..35, unit 0.0025 of picture WIDTH
     5-7 colour, one hex digit per channel, value = digit * 17
     8   kind code (see KIND)
   x, y, r stay fractions here; the engine converts them to canvas pixels. */

/* Behaviour per kind code. speed = radians per second [min, max]; alpha = base
   glow opacity; spread = glow radius as a multiple of the light's r.
   Retune here: the detection run only stores positions, colours and kinds. */
const KIND = {
  L: { mode: "breathe", speed: [0.4, 0.8], alpha: 0.3, spread: 2.5 },      // street or room lamp
  W: { mode: "breathe", speed: [0.15, 0.35], alpha: 0.2, spread: 1.8 },    // window
  N: { mode: "flicker", speed: [0.8, 1.6], alpha: 0.32, spread: 2.2 },     // neon or lit sign
  S: { mode: "fastFlicker", speed: [3, 6], alpha: 0.14, spread: 1.6 },     // screen
  V: { mode: "pulse", speed: [0.6, 1.2], alpha: 0.26, spread: 2.2 },       // vehicle light
  B: { mode: "blink", speed: [1.5, 3], alpha: 0.32, spread: 1.6 },         // indicator or beacon (max 6.28 = 1 cycle/s)
  F: { mode: "fire", speed: [1.5, 3], alpha: 0.3, spread: 2.4 },           // fire or candle
  M: { mode: "breathe", speed: [0.1, 0.25], alpha: 0.18, spread: 4 }       // moon, sun or sky glow
};

const SETTINGS = { in: true, out: true, mix: true };
const REGION_KIND = { W: "water", S: "steam", C: "led_cluster", R: "laser" };
const INDOOR_DROP = ["mist", "rain", "snow", "blizzardSnow", "searchlight", "twinkleStars", "oceanGlint"];
const TWO_PI = Math.PI * 2;
const LIGHT_LEN = 9;
const REGION_LEN = 9;
const RE_POS = /^[0-9a-z]{2}$/;
const RE_R = /^[1-9a-z]$/;
const RE_RGB = /^[0-9a-f]{3}$/;

const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const kindOf = (kind) => (own(KIND, kind) ? KIND[kind] : KIND.L);

/* object-fit: cover layout of an image of aspect imgAspect in a boxW x boxH box,
   positioned at posX, posY (0..1, like object-position percentages). */
function coverLayout(boxW, boxH, imgAspect, posX, posY) {
  const w = isNum(boxW) && boxW > 0 ? boxW : 1;
  const h = isNum(boxH) && boxH > 0 ? boxH : 1;
  const aspect = isNum(imgAspect) && imgAspect > 0 ? imgAspect : 16 / 9;
  let drawW, drawH;
  if (w / h > aspect) {
    drawW = w;
    drawH = w / aspect;
  } else {
    drawH = h;
    drawW = h * aspect;
  }
  const px = isNum(posX) ? posX : 0.5;
  const py = isNum(posY) ? posY : 0.5;
  return { drawW, drawH, ox: (w - drawW) * px, oy: (h - drawH) * py };
}

/* FNV-1a, 32 bit. */
function hash32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/* Fixed speed and phase per light from the scene slug and its position. */
function lightTiming(slug, x, y, kind) {
  const k = kindOf(kind);
  const key = String(slug) + "|" + Math.round(x * 1000) + "|" + Math.round(y * 1000);
  const h1 = hash32(key);
  const h2 = hash32(key + "|phase");
  const f = h1 / 0xffffffff;
  return {
    speed: k.speed[0] + f * (k.speed[1] - k.speed[0]),
    phase: (h2 / 0x100000000) * TWO_PI
  };
}

/* Brightness multiplier 0..1 at time t (seconds). Flicker is a small dip, never a strobe. */
function lightLevel(kind, t, speed, phase) {
  const k = kindOf(kind);
  const a = t * speed + phase;
  let v;
  switch (k.mode) {
    case "breathe":
      v = 0.75 + 0.25 * Math.sin(a);
      break;
    case "flicker": {
      // steady glow, slight wobble, now and then a short dip of up to 0.2
      const dip = Math.max(0, Math.sin(a * 0.53 + 1.3) * Math.sin(a * 1.7) - 0.8);
      v = 0.9 + 0.05 * Math.sin(a) + 0.05 * Math.sin(a * 2.3 + 1.7) - dip;
      break;
    }
    case "fastFlicker":
      v = 0.9 + 0.05 * Math.sin(a) + 0.05 * Math.sin(a * 1.9 + 0.7);
      break;
    case "pulse": {
      const s = 0.5 + 0.5 * Math.sin(a);
      v = 0.6 + 0.4 * s * s;
      break;
    }
    case "blink":
      // on for half of each cycle, off for the other half: two switches per 2*PI/speed
      v = Math.sin(a) >= 0 ? 1 : 0.15;
      break;
    case "fire":
      v = 0.8 + 0.08 * Math.sin(a) + 0.07 * Math.sin(a * 2.13 + 1.1) + 0.05 * Math.sin(a * 3.71 + 2.3);
      break;
    default:
      v = 1;
  }
  if (!isNum(v)) return 0;
  return Math.min(1, Math.max(0, v));
}

function decodeBox(b, index) {
  if (!b || typeof b !== "object" || Array.isArray(b)) return null;
  const key = String(index);
  if (!Object.prototype.hasOwnProperty.call(b, key)) return null;
  const v = b[key];
  if (!Array.isArray(v) || v.length !== 4) return null;
  for (let i = 0; i < 4; i++) {
    if (!isNum(v[i]) || v[i] < 0 || v[i] > 1000) return null;
  }
  if (v[0] >= v[2] || v[1] >= v[3]) return null;
  return { l: v[0] / 1000, t: v[1] / 1000, r: v[2] / 1000, b: v[3] / 1000 };
}

function decodeLight(slug, s, b, index) {
  const xs = s.slice(0, 2), ys = s.slice(2, 4), rs = s.charAt(4), cs = s.slice(5, 8), kind = s.charAt(8);
  if (!RE_POS.test(xs) || !RE_POS.test(ys) || !RE_R.test(rs) || !RE_RGB.test(cs)) return null;
  if (!Object.prototype.hasOwnProperty.call(KIND, kind)) return null;
  const xm = parseInt(xs, 36), ym = parseInt(ys, 36);
  if (xm > 1000 || ym > 1000) return null;
  const x = xm / 1000, y = ym / 1000;
  const color = [0, 1, 2].map((i) => parseInt(cs.charAt(i), 16) * 17).join(", ");
  const timing = lightTiming(slug, x, y, kind);
  return {
    x, y, r: parseInt(rs, 36) * 0.0025, color, kind,
    box: decodeBox(b, index), speed: timing.speed, phase: timing.phase
  };
}

/* Region boxes/vectors string: 9 chars per region: <W|S|C|R><ll><tt><rr><bb> (2-char base36, 0..1000).
   W=water, S=steam, C=led_cluster (rect l<r, t<b); R=laser (beam vector [x1,y1,x2,y2], reversed ok if len>=0.01).
   Returns [{ kind: "water"|"steam"|"led_cluster"|"laser", box: [a, b, c, d] }, ...]. Missing or malformed -> []. */
function decodeRegions(str) {
  if (typeof str !== "string" || str.length === 0 || str.length % REGION_LEN !== 0) return [];
  const out = [];
  for (let i = 0; i < str.length; i += REGION_LEN) {
    const code = str.charAt(i);
    if (!own(REGION_KIND, code)) continue;
    const ls = str.slice(i + 1, i + 3);
    const ts = str.slice(i + 3, i + 5);
    const rs = str.slice(i + 5, i + 7);
    const bs = str.slice(i + 7, i + 9);
    if (!RE_POS.test(ls) || !RE_POS.test(ts) || !RE_POS.test(rs) || !RE_POS.test(bs)) continue;
    const l = parseInt(ls, 36);
    const t = parseInt(ts, 36);
    const r = parseInt(rs, 36);
    const b = parseInt(bs, 36);
    if (l > 1000 || t > 1000 || r > 1000 || b > 1000) continue;
    if (code === "R") {
      if (Math.hypot((r - l) / 1000, (b - t) / 1000) < 0.01) continue;
    } else {
      if (l >= r || t >= b) continue;
    }
    out.push({ kind: REGION_KIND[code], box: [l / 1000, t / 1000, r / 1000, b / 1000] });
  }
  return out;
}

/* One sceneMaps entry -> { setting, lights, regions } or null when malformed (also when a
   non-empty "l" yields no light). Never throws.
   A bad light is skipped; box indexes refer to positions in the "l" string. */
function decodeEntry(slug, entry) {
  try {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
    const setting = entry.s;
    const l = entry.l;
    if (typeof setting !== "string" || !own(SETTINGS, setting)) return null;
    if (typeof l !== "string" || l.length % LIGHT_LEN !== 0) return null;
    const b = entry.b;
    const lights = [];
    for (let i = 0; i * LIGHT_LEN < l.length; i++) {
      const light = decodeLight(slug, l.slice(i * LIGHT_LEN, (i + 1) * LIGHT_LEN), b, i);
      if (light) lights.push(light);
    }
    // A non-empty l with no usable light is broken, not "no lights": keep the preset.
    if (l.length > 0 && lights.length === 0) return null;
    const regions = decodeRegions(entry.r);
    return { setting, lights, regions };
  } catch (_) {
    return null;
  }
}

/* The scene's fx with the map in charge: hand-placed glows go, and indoor
   scenes also lose the outdoor weather. The preset is never mutated. */
function buildSceneFx(presetFx, decoded) {
  try {
    if (!decoded) return presetFx;
    const fx = Object.assign({}, presetFx);
    delete fx.glows;
    if (decoded.setting === "in") {
      for (const k of INDOOR_DROP) delete fx[k];
    }
    return fx;
  } catch (_) {
    return presetFx;
  }
}

/* Lights whose centre lands on the w x h canvas, stored order, at most max. */
function pickVisible(lights, layout, w, h, max) {
  const out = [];
  if (!Array.isArray(lights) || !layout) return out;
  for (const light of lights) {
    if (out.length >= max) break;
    const px = layout.ox + light.x * layout.drawW;
    const py = layout.oy + light.y * layout.drawH;
    if (px >= 0 && px <= w && py >= 0 && py <= h) out.push(light);
  }
  return out;
}

const SetteeSceneMap = { KIND, REGION_KIND, coverLayout, decodeEntry, decodeRegions, buildSceneFx, lightTiming, lightLevel, pickVisible };

if (typeof window !== "undefined") {
  window.SetteeSceneMap = SetteeSceneMap;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = SetteeSceneMap;
}
