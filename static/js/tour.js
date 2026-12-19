// Guided tour. Loaded by assets/js/tour-loader.js only when a tour starts or goes on after a page move.
// First the pure parts (tested in Node), then the voice and the finale, then run(): the frame, the bubble and the watchers.

// parts are done in order, except in step 8 (anyOrder). A left-out step leaves a gap: the others keep their number.
// narrow: the wide Recent Blips box is not on screen, so only its small buttons flip blips.
// voice: the clip that reads the text (see VOICE_URL); step 1 has none.
export function buildSteps({ touch, mac, reducedMotion, hasVideo, narrow }) {
  const say = (mouse, tap) => (touch ? tap : mouse);
  const buttons = touch || narrow;
  const step = (n, voice, text, parts, anyOrder = false) => ({ n, voice, text, parts: Object.entries(parts).map(([id, label]) => ({ id, label })), anyOrder });
  return [
    step(1, "", "Hands on: I point, you do it.", { start: "Press START" }),
    step(2, say("2-mouse", "2-touch"), say("Press the left or right arrow key. The whole scene changes. No mouse needed.", "Swipe the picture left or right. The whole scene changes."), { "scene-key": "Change the scene" }),
    step(3, "3", "Looking for a certain scene? Drag this slider.", { slider: "Drag the slider" }),
    step(4, buttons ? "4-touch" : "4-mouse", buttons ? "Tap the small buttons on Recent Blips to flip through them." : "Put the mouse on Recent Blips and press an arrow key. The arrows work on whatever you point at.", { "blip-key": "Flip a blip" }),
    // Hover video never plays on touch or with reduced motion
    !touch && !reducedMotion && hasVideo && step(5, "5", "This one is a video. Rest the mouse on it to play, then drag sideways to scrub.", { "video-play": "Play it", "video-scrub": "Scrub it" }),
    step(6, say("6-mouse", "6-touch"), say("Click the picture. Use the arrows inside, Esc to close.", "Tap the picture. Flip through inside, then close it."), { "pic-open": "Open it", "pic-move": say("Press an arrow key", "Move inside"), "pic-close": say("Press Esc", "Close it") }),
    step(7, say(mac ? "7-mac" : "7-pc", "7-touch"), say(`Press ${mac ? "Cmd" : "Ctrl"}+K and type "claude". Arrow down to a result, Esc to close.`, "Open search and type \"claude\". Tap a result to jump there, or close it."), { "search-open": "Open search", "search-pick": say("Arrow down to a result", "Find a result"), "search-close": say("Press Esc", "Close it") }),
    step(8, "8", "The side cards each do something: switch the AI Usage range, open WHOOP, pick a radio station.", { "ai-range": "Switch the AI Usage range", "whoop-open": "Open WHOOP", "radio-pick": "Pick a station" }, true),
    step(9, "9", "Open the newest post and press ASK AI to hand it to an AI. That's the tour.", { "post-open": "Open the newest post", "ask-ai": "Press ASK AI", finish: "Press FINISH" }),
  ].filter(Boolean);
}

// state = { v: 1, n: step number, done: [part ids], said: true once the step's clip had its turn }; n is 0 when the tour is over.
export function skip(state, steps) {
  const next = steps.find((s) => s.n > state.n);
  return { v: 1, n: next ? next.n : 0, done: [] };
}

export function advance(state, partId, steps) {
  const step = steps.find((s) => s.n === state.n);
  const left = step ? step.parts.filter((p) => !state.done.includes(p.id)) : [];
  const ok = step && (step.anyOrder ? left.some((p) => p.id === partId) : left.length > 0 && left[0].id === partId);
  if (!ok) return state;
  return left.length === 1 ? skip(state, steps) : { ...state, done: [...state.done, partId] };
}

export function parseState(raw) {
  try {
    const s = JSON.parse(raw);
    if (s.v === 1 && Number.isInteger(s.n) && s.n >= 1 && s.n <= 9 && Array.isArray(s.done)) return { v: 1, n: s.n, done: s.done, ...(s.said === true && { said: true }) };
  } catch (_) {}
  return null;
}

export function newestVideoIndex(blips, isVideo) {
  return blips.findIndex((b) => isVideo(b)); // newest first
}

const GAP = 12;
const MARGIN = 8;

// target {x, y, w, h}, size and view {w, h}. Never overlaps the target while one side has room.
// avoid: the links and buttons inside the target, kept free when the bubble has to lie on it.
export function placeBubble(target, size, view, avoid = []) {
  const maxX = view.w - size.w - MARGIN;
  const maxY = view.h - size.h - MARGIN;
  const clamp = (v, max) => Math.round(Math.max(MARGIN, Math.min(v, max)));
  const midX = clamp(target.x + target.w / 2 - size.w / 2, maxX);
  const midY = clamp(target.y + target.h / 2 - size.h / 2, maxY);
  const below = Math.ceil(target.y + target.h + GAP);
  const above = Math.floor(target.y - GAP - size.h);
  const right = Math.ceil(target.x + target.w + GAP);
  const left = Math.floor(target.x - GAP - size.w);
  if (below >= MARGIN && below <= maxY) return { x: midX, y: below, side: "below" };
  if (above >= MARGIN && above <= maxY) return { x: midX, y: above, side: "above" };
  if (right >= MARGIN && right <= maxX) return { x: right, y: midY, side: "right" };
  if (left >= MARGIN && left <= maxX) return { x: left, y: midY, side: "left" };
  const covers = (c, r) =>
    Math.max(0, Math.min(c.x + size.w, r.x + r.w) - Math.max(c.x, r.x)) *
    Math.max(0, Math.min(c.y + size.h, r.y + r.h) - Math.max(c.y, r.y));
  // Bottom corners first: the buttons of a tall dialog sit at its top
  const spots = [[maxX, maxY], [MARGIN, maxY], [maxX, MARGIN], [MARGIN, MARGIN]];
  if (avoid.length) for (let y = maxY; y >= MARGIN; y -= 4) spots.push([maxX, y], [view.w / 2 - size.w / 2, y], [MARGIN, y]);
  let best = null;
  for (const [x, y] of spots) {
    const c = { x: Math.round(x), y: Math.round(y), side: "dock" };
    const blocked = avoid.reduce((sum, r) => sum + covers(c, r), 0), on = covers(c, target);
    if (!best || blocked < best.blocked || (blocked === best.blocked && on < best.on)) best = { c, blocked, on };
  }
  return best.c;
}

// areas: what to keep clear of, best wish first. Docks only when none of them leaves a side free.
export function placeAround(areas, size, view, avoid) {
  const spots = areas.map((a) => placeBubble(a, size, view, avoid));
  return spots.find((p) => p.side !== "dock") || spots[0];
}

// The fireworks, worked out beforehand from the time alone: a slow or hidden tab skips frames, it never falls behind.
// Sizes are in canvas pixels, times in seconds.
export const SALVO = 0.36; // between two salvos: never more than 3 bursts after each other in a second
const FLIGHT = 0.7;
const LIFE = 1.5;
const INVADER = ["..#.....#..", "...#...#...", "..#######..", ".##.###.##.", "###########", "#.#######.#", "#.#.....#.#", "...##.##..."];
const INVADER_SPARKS = INVADER.flatMap((row, y) => [...row].flatMap((c, x) => (c === "#" ? [{ x: (x - 5) / 6, y: (y - 3.5) / 6, until: 1 }] : [])));

// One canvas pixel covers this many screen pixels: chunky, and at most 480 x 480 canvas pixels on any screen
export function cellSize(w, h) {
  return Math.max(4, Math.ceil(Math.max(w, h) / 480));
}

export function makeShow(rand, cols, rows, seconds) {
  const shells = [];
  for (let i = 0; i * SALVO < seconds; i++) {
    const wide = Math.min(1 + (i >> 1), 4);
    for (let k = 0; k < wide; k++) {
      const shape = (i + k) % 3; // ball, ring, invader
      const sparks = shape === 2 ? INVADER_SPARKS : Array.from({ length: 44 }, (_, s) => {
        const angle = (s / 44) * 2 * Math.PI, far = shape ? 1 - (s % 2) * 0.4 : 0.2 + rand() * 0.8;
        return { x: Math.cos(angle) * far, y: Math.sin(angle) * far, until: 0.6 + rand() * 0.4 };
      });
      shells.push({ at: i * SALVO, x: (cols * (k + 0.2 + rand() * 0.6)) / wide, y: rows * (0.14 + rand() * 0.4), color: (i + k) % 2, trail: shape < 2, sparks });
    }
  }
  const flakes = Array.from({ length: 120 }, (_, i) => ({ size: 1 + (i % 2), x: rand() * cols, y: rand() * rows, speed: rows * (0.2 + rand() * 0.25), color: Math.floor(rand() * 3) }));
  return { cols, rows, shells, flakes };
}

// Calls put(x, y, size, color 0-2, alpha) for every pixel to draw at time t
export function drawShow({ cols, rows, shells, flakes }, t, put) {
  const reach = Math.min(cols, rows) * 0.36;
  for (const s of shells) {
    const up = (t - s.at) / FLIGHT, age = (t - s.at - FLIGHT) / LIFE;
    if (up < 0 || age >= 1) continue;
    if (age < 0) {
      for (let tail = 0; tail < 4; tail++) put(s.x, rows - (rows - s.y) * (1 - (1 - up) ** 2) + tail * 2, 1, tail ? s.color : 2, 1 - tail * 0.2);
      continue;
    }
    for (const a of s.trail ? [age - 0.05, age] : [age]) {
      if (a < 0) continue;
      const out = reach * (1 - (1 - a) ** 3), fall = rows * 0.12 * a * a;
      s.sparks.forEach((p, i) => {
        if (age < p.until) put(s.x + p.x * out, s.y + p.y * out + fall, age < 0.5 ? 2 : 1, i % 5 ? s.color : 2, a < age ? 0.4 : 1);
      });
    }
  }
  for (const f of flakes) {
    const y = (t - 1) * f.speed - f.y; // starts above the screen
    if (y > 0) put(f.x + Math.sin(t * 3 + f.y) * 3, y % rows, f.size, f.color, 1);
  }
}

const KEY = "settee_tour";
const VOICE_KEY = "settee_tour_voice";
// In R2: Micro.blog does not serve mp3 files of a theme. Cached for 7 days, so new recordings get a new number.
const VOICE_URL = "https://live.sett.ee/audio/tour-v1-";
const $ = (sel) => document.querySelector(sel);
// The element, or null when it is missing or not shown at this width
const shown = (sel) => {
  const el = $(sel);
  return el && el.getClientRects().length ? el : null;
};
const hasPicture = (b) => !!(b && (b.image || (b.media && (b.media.thumb || b.media.src))));
// Only a video file plays on hover; a YouTube blip does not
const playsOnHover = (b) => !!(b && b.media && /\.(mp4|webm|mov|m4v|m3u8)(\?|$)/i.test(b.media.src || b.media.url || ""));

const MARKUP = `
  <div class="tour-head micro"><span class="tour-count"></span><span class="tour-now"></span><button type="button" class="tour-voice micro">VOICE <span aria-hidden="true"></span></button><button type="button" class="tour-close micro" aria-label="Close the tour">CLOSE</button></div>
  <p class="tour-text" aria-live="polite"></p>
  <ul class="tour-parts micro"></ul>
  <div class="tour-foot">
    <button type="button" class="settings-action-btn micro tour-go"></button>
    <a class="settings-action-btn micro tour-home" href="/">HOME PAGE</a>
    <button type="button" class="settings-action-btn micro tour-skip" aria-label="Skip this step">SKIP</button>
  </div>`;

// The voice: one audio element for the whole tour, so never two clips at once. It outlives run(): when a page move
// keeps this module, the clip plays on. A clip that is missing or blocked by the browser is silence.
let audio = null;
let saying = "";

function say(id) {
  audio = audio || new Audio();
  audio.onended = audio.onerror = () => { saying = ""; };
  saying = id;
  audio.src = `${VOICE_URL}${id}.mp3`;
  audio.play().catch(() => { if (saying === id) saying = ""; });
}

function hush() {
  if (saying) audio.pause();
  saying = "";
}

function voiceOn() {
  try { return localStorage.getItem(VOICE_KEY) !== "off"; } catch (_) { return true; }
}

// [note (MIDI number), start, length] in beats of 0.1 s
const BEAT = 0.1;
const LEAD = [[67, 0, 1], [72, 1, 1], [76, 2, 1], [79, 3, 2], [76, 5, 1], [79, 6, 1], [84, 7, 9], [72, 7, 9], [76, 7, 9], [88, 9, 1], [91, 10, 1], [96, 11, 5]];
const BASS = [[48, 0, 3], [55, 3, 4], [48, 7, 9], [36, 7, 9]];

// Returns what silences it
function fanfare(sfx) {
  if (!sfx.enabled) return () => {};
  try {
    sfx.unlock();
    const ctx = sfx._ensureCtx(), all = ctx.createGain(), start = ctx.currentTime + 0.05;
    all.connect(ctx.destination);
    const notes = [...LEAD.map((n) => ["square", 0.035, ...n]), ...BASS.map((n) => ["triangle", 0.08, ...n])].map(([type, loud, note, at, len]) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain(), from = start + at * BEAT, to = from + len * BEAT;
      osc.type = type;
      osc.frequency.value = 440 * 2 ** ((note - 69) / 12);
      gain.gain.setValueAtTime(loud, from);
      gain.gain.linearRampToValueAtTime(0.0001, to);
      osc.connect(gain).connect(all);
      osc.start(from);
      osc.stop(to);
      return osc;
    });
    return () => {
      notes.forEach((osc) => osc.stop());
      all.disconnect();
    };
  } catch (_) {
    return () => {};
  }
}

const SHOW = 6; // seconds
const SHOW_MAX = 10; // a longer closing line may finish, up to here
const LINE_AT = 1.8; // after the fanfare

// Full screen over everything, until it is over or the visitor presses, clicks or taps. Returns what ends it.
function finale(app, still, touch) {
  const off = new AbortController();
  const box = document.createElement("div");
  box.className = "tour-finale";
  box.setAttribute("role", "status");
  let nr = 0;
  const word = (w) => `<span class="tour-word">${[...w].map((c) => `<span style="--i:${nr++}">${c}</span>`).join("")}</span>`;
  box.innerHTML = `${still ? "" : '<canvas aria-hidden="true"></canvas>'}<p class="sr-only"></p>
    <div class="tour-title" aria-hidden="true">${word("TOUR")} ${word("COMPLETE")}</div><p class="micro" aria-hidden="true">${touch ? "TAP ANYWHERE" : "PRESS ANY KEY"}</p>`;
  $("#top-drawer-root").after(box);

  const started = performance.now();
  const now = () => (performance.now() - started) / 1000;
  const silence = fanfare(app.sfx);
  let frame = 0, spoken = false, over = 0;
  const end = () => {
    off.abort();
    clearInterval(timer);
    cancelAnimationFrame(frame);
    silence();
    hush();
    box.remove();
  };
  const timer = setInterval(() => {
    const t = now();
    box.querySelector(".sr-only").textContent = "Tour complete"; // read out: it changes after the box is there
    if (!spoken && t >= LINE_AT) {
      spoken = true;
      if (app.sfx.enabled && voiceOn()) say("end");
    }
    if (over ? t > over + 0.4 : (t >= SHOW && !saying) || t >= SHOW_MAX) {
      if (over) return end();
      over = t;
      box.classList.add("is-over");
    }
  }, 200);

  // The page gets none of this. Ends on click, not on the press before it, or the release would land on the page.
  const swallow = (e) => {
    e.stopImmediatePropagation();
    if (!/^(touch|pointer)/.test(e.type)) e.preventDefault(); // a cancelled touch never becomes a click
    if (e.type === "keydown" ? !e.repeat : /^(click|auxclick|contextmenu)$/.test(e.type) && e.detail < 2) end(); // not a held Enter or a double click on FINISH
  };
  const types = ["keydown", "keyup", "click", "auxclick", "contextmenu", "pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchmove", "touchend", "wheel"];
  for (const type of types) window.addEventListener(type, swallow, { capture: true, passive: false, signal: off.signal });
  window.addEventListener("pagehide", end, { signal: off.signal });

  const pen = !still && box.querySelector("canvas").getContext("2d");
  if (pen) {
    const cell = cellSize(innerWidth, innerHeight), css = getComputedStyle(document.documentElement);
    const colors = [css.getPropertyValue("--accent"), css.getPropertyValue("--accent-2"), "#fff"];
    const show = makeShow(Math.random, Math.ceil(innerWidth / cell), Math.ceil(innerHeight / cell), SHOW_MAX);
    pen.canvas.width = show.cols;
    pen.canvas.height = show.rows;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      pen.clearRect(0, 0, show.cols, show.rows);
      drawShow(show, now(), (x, y, size, color, alpha) => {
        pen.globalAlpha = alpha;
        pen.fillStyle = colors[color];
        pen.fillRect(Math.round(x), Math.round(y), size, size);
      });
    };
    draw();
  }
  return end;
}

// Draws the tour and watches what the visitor does. It only listens: no click or key is ever blocked.
export function run(app, state) {
  const blips = () => (window.SETTEE_DATA && window.SETTEE_DATA.blips) || [];
  const touch = !matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const steps = () => buildSteps({
    touch,
    mac: /Mac/.test(navigator.platform),
    reducedMotion: reduced.matches,
    hasVideo: newestVideoIndex(blips(), playsOnHover) >= 0,
    narrow: !shown("#scene-blip-sign"),
  });
  const onHome = () => !!$(".home-layout");
  const away = () => !onHome() && !(state.n === 9 && $(".post-ai-menu"));

  const rect = (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  };
  // Where each part happens: [what the frame goes around, ...the areas the bubble keeps clear of, best wish first];
  // null = not on this page or screen
  const same = (el) => el && [el, rect(el)];
  // The scene, and if there is room also the bar with the scene slider under it
  const scene = () => {
    const stage = shown("#scene-stage"), rail = shown(".scene-rail");
    if (!stage || !rail) return same(stage);
    const r = rect(stage);
    return [stage, { ...r, h: Math.max(r.h, rect(rail).y + rect(rail).h - r.y) }, r];
  };
  // Beside the page, the whole column of side cards stays free (they may be used in any order): far taller than
  // the screen, so only its left and right side are left to choose from. In one column, just the card.
  const sideCard = (card) => {
    const column = innerWidth > 880 && shown("#sidebar-sortable");
    if (!card || !column) return same(card);
    const r = rect(card);
    return [card, { ...rect(column), y: r.y + r.h / 2 - 9999, h: 19998 }];
  };
  const phoneBlips = () => shown("#mobile-hellobar-panel") || shown("#mobile-hellobar");
  const picture = () => {
    if (app.modalOpen) return same($(".media-modal-dialog"));
    if (!blips().some(hasPicture)) return null;
    const box = shown("#scene-blip-sign") || phoneBlips();
    return box && [shown("#scene-blip-media .blip-media-slot") || shown("#mobile-blip-media .blip-media-slot") || box, rect(box)];
  };
  const search = () => same(app.cmdkOpen ? $(".cmdk-dialog") : shown("#cmdk-trigger"));
  const post = () => same($(".post-ai-menu[open] .post-ai-dropdown") || shown(".post-ai-menu") || shown("#rant-list .post-title-link"));
  const TARGETS = {
    start: scene,
    "scene-key": scene,
    slider: () => same(shown("#scene-scrubber")),
    "blip-key": () => same(shown("#scene-blip-sign") || phoneBlips()),
    "video-play": () => shown("#scene-blip-sign") && [$("#scene-blip-media"), rect($("#scene-blip-sign"))],
    "pic-open": picture,
    "search-open": search,
    "ai-range": () => sideCard(shown("#ai-usage-card:not(.is-offline)")),
    "whoop-open": () => ($("#whoop-pill")?.textContent === "OFFLINE" ? null : sideCard(shown("#whoop-card"))),
    "radio-pick": () => sideCard(shown("#soma-card")),
    "post-open": post,
  };
  TARGETS["video-scrub"] = TARGETS["video-play"];
  TARGETS["pic-move"] = TARGETS["pic-close"] = picture;
  TARGETS["search-pick"] = TARGETS["search-close"] = search;
  TARGETS["ask-ai"] = TARGETS.finish = post;

  // Parts that show in the page itself; the others are ticked by the events below
  const HOLDS = {
    "video-play": () => $(".blip-hover-video.is-on"),
    "pic-open": () => app.modalOpen,
    "pic-close": () => !app.modalOpen,
    "search-open": () => app.cmdkOpen,
    "search-pick": () => touch && resultsFor(),
    "search-close": () => !app.cmdkOpen,
    "whoop-open": () => $("#whoop-card:not(.is-collapsed)"),
    "post-open": () => $(".post-ai-menu"),
    "ask-ai": () => $(".post-ai-menu[open]"),
  };
  const resultsFor = () => app.cmdkOpen && $("#cmdk-input").value.trim() && $("#cmdk-results .cmdk-item");

  // Something has to be opened before the part itself can be done
  const label = (part) => {
    if (part.id === "ai-range" && $("#ai-usage-card.is-collapsed")) return "Open AI Usage, then switch the range";
    if ((part.id === "blip-key" || part.id === "pic-open") && !shown("#scene-blip-sign") && $("#mobile-hellobar-panel.hidden")) return "Open Recent Blips first";
    return part.label;
  };

  const frame = document.createElement("div");
  frame.className = "tour-frame";
  const bubble = document.createElement("div");
  bubble.className = "tour-bubble";
  bubble.setAttribute("role", "dialog");
  bubble.setAttribute("aria-label", "Guided tour");
  bubble.innerHTML = MARKUP;
  // Early in the page, so the keyboard reaches the bubble soon after the burger menu
  $("#top-drawer-root").after(frame, bubble);
  const ui = (name) => bubble.querySelector(".tour-" + name);

  const off = new AbortController();
  let stopped = false;
  let scrolledTo = "";
  let endShow = () => {};

  const stop = () => {
    if (stopped) return;
    stopped = true;
    off.abort();
    clearInterval(timer);
    frame.remove();
    bubble.remove();
    app.releaseBlips();
  };
  const end = () => {
    try { sessionStorage.removeItem(KEY); } catch (_) {}
    hush();
    stop();
  };
  const save = () => {
    try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (_) {}
  };

  const go = (next) => {
    if (stopped || next === state) return;
    if (next.n !== state.n) hush();
    state = next;
    if (!state.n) return end();
    save();
    later(check);
  };
  const tick = (id) => {
    if (!away()) go(advance(state, id, steps()));
  };
  const later = (fn) => setTimeout(() => { if (!stopped) fn(); }, 0);

  const showBlip = (i) => {
    if (i < 0) return;
    app.blipIdx = i;
    app.renderBlip();
  };
  // Steps 5 and 6 need a video and a picture in the box. New blips wait from the start of step 5 to the end of step 6.
  const prepareBlips = () => {
    if (state.n !== 5 && state.n !== 6) return app.releaseBlips();
    app.holdBlips();
    const list = blips();
    const fits = state.n === 5 ? playsOnHover : hasPicture;
    if (app.modalOpen || state.done.includes("pic-move") || fits(list[app.blipIdx])) return;
    const next = state.n === 6 ? list.findIndex((b, i) => i > app.blipIdx && fits(b)) : -1; // else back to the newest
    showBlip(next >= 0 ? next : list.findIndex(fits));
  };

  // Catches up with the page, then draws. Runs after every action of the visitor and a few times a second.
  function check() {
    if (!app.sfx.enabled) hush();
    if (away()) {
      hush();
      app.releaseBlips();
      return draw(null, []);
    }
    const step = steps().find((s) => s.n >= state.n);
    if (!step) return end();
    if (step.n !== state.n) return go({ v: 1, n: step.n, done: [] }); // this step does not exist here (any more)
    if (onHome()) prepareBlips();
    const left = step.parts.filter((p) => !state.done.includes(p.id));
    const usable = left.filter((p) => TARGETS[p.id]());
    if (!usable.length || (!step.anyOrder && usable[0] !== left[0])) return go(skip(state, steps()));
    const held = (step.anyOrder ? usable : [usable[0]]).find((p) => HOLDS[p.id] && HOLDS[p.id]());
    if (held) return tick(held.id);
    if (!state.said) { // once per step, also after a reload
      state = { ...state, said: true };
      save();
      if (step.voice && app.sfx.enabled && voiceOn()) say(step.voice);
    }
    draw(step, usable);
  }

  const drawVoice = () => {
    ui("voice").setAttribute("aria-pressed", voiceOn());
    ui("voice").lastChild.textContent = voiceOn() ? "ON" : "OFF";
  };

  function draw(step, usable) {
    const text = step ? step.text : "The tour continues on the home page.";
    if (ui("text").textContent !== text) ui("text").textContent = text; // only a real change is read out
    ui("count").textContent = `TOUR ${state.n}/9`;
    const now = usable[0];
    ui("now").textContent = now ? label(now) : "";
    const button = now && { start: "START", finish: "FINISH" }[now.id];
    ui("go").hidden = !button;
    ui("go").textContent = button || "";
    ui("home").hidden = !!step;
    ui("skip").hidden = !step || now.id === "finish";
    // One part says no more than the text above it, unless something has to be opened first
    const parts = !step || (step.parts.length === 1 && label(now) === now.label) ? [] : step.parts.filter((p) => usable.includes(p) || state.done.includes(p.id));
    const list = parts.map((p) => `<li class="${state.done.includes(p.id) ? "is-done" : p === now ? "is-now" : ""}">${label(p)}</li>`).join("");
    if (ui("parts").dataset.list !== list) {
      ui("parts").dataset.list = list;
      ui("parts").innerHTML = list;
    }
    const target = now && TARGETS[now.id]();
    const spot = now ? [state.n, state.done.length, label(now)].join() : ""; // the label changes once a card is open and taller
    if (target && spot !== scrolledTo) {
      const r = target[0].getBoundingClientRect();
      if (r.top < 0 || r.bottom > innerHeight) target[0].scrollIntoView({ block: "center", behavior: reduced.matches ? "auto" : "smooth" });
    }
    scrolledTo = spot;
    place(target, now);
  }

  function place(target, now) {
    const view = { w: document.documentElement.clientWidth, h: innerHeight };
    const put = (compact) => {
      bubble.classList.toggle("is-compact", compact);
      const size = { w: bubble.offsetWidth, h: bubble.offsetHeight };
      if (!target) return { x: view.w - size.w - MARGIN, y: view.h - size.h - MARGIN };
      const avoid = compact ? [...target[0].querySelectorAll("a, button, input, video, iframe")].map(rect) : [];
      return placeAround(target.slice(1), size, view, avoid);
    };
    let at = put(false);
    if (at.side === "dock") at = put(true); // no side has room: one line only
    bubble.style.left = at.x + "px";
    bubble.style.top = at.y + "px";
    const t = target && rect(target[0]);
    frame.hidden = !t || now.id === "start" || t.y > view.h || t.y + t.h < 0;
    if (frame.hidden) return;
    const x = Math.max(2, Math.round(t.x - 4)), y = Math.max(2, Math.round(t.y - 4));
    frame.style.left = x + "px";
    frame.style.top = y + "px";
    frame.style.width = Math.min(view.w - 2, Math.round(t.x + t.w + 4)) - x + "px";
    frame.style.height = Math.min(view.h - 2, Math.round(t.y + t.h + 4)) - y + "px";
  }

  // Compares the page before and after the visitor's own action, so the scene clock or a live blip never ticks a part
  const watch = (e) => {
    const scene = app.sceneIdx, blip = app.blipIdx;
    const arrow = e.type === "keydown" && /^Arrow(Left|Right)$/.test(e.key);
    const on = (sel) => e.target.closest && e.target.closest(sel);
    if (e.type === "keydown" && /^(ArrowDown|Enter)$/.test(e.key) && resultsFor()) tick("search-pick"); // at once: Enter may leave the page
    if (e.type === "click") {
      if (on(".cmdk-item") && resultsFor()) tick("search-pick");
      if (on("[data-ai-window]")) tick("ai-range");
    }
    if (e.type === "pointerup" && $(".is-scrubbing")) tick("video-scrub");
    if (e.type === "change" && on("#scene-slider")) tick("slider");
    if (e.type === "change" && on("#soma-channel-select")) tick("radio-pick");
    later(() => {
      if (scene !== app.sceneIdx && arrow && on("#scene-slider")) tick("slider"); // the site handles this key itself: no change event
      if (scene !== app.sceneIdx && (arrow || e.type === "touchend" || e.type === "wheel")) tick("scene-key");
      if (blip !== app.blipIdx && (arrow || e.type === "click" || e.type === "touchend")) tick(app.modalOpen ? "pic-move" : "blip-key");
      check();
    });
  };
  const listen = { capture: true, passive: true, signal: off.signal };
  for (const type of ["keydown", "click", "pointerup", "touchend", "wheel", "change"]) window.addEventListener(type, watch, listen);
  for (const type of ["scroll", "resize"]) window.addEventListener(type, check, listen);
  window.addEventListener("pagehide", hush, listen);
  ui("close").addEventListener("click", end);
  ui("voice").addEventListener("click", () => {
    try { localStorage.setItem(VOICE_KEY, voiceOn() ? "off" : "on"); } catch (_) {}
    if (!voiceOn()) hush();
    drawVoice();
  });
  ui("skip").addEventListener("click", () => {
    if (app.modalOpen) app.closeMediaModal();
    if (app.cmdkOpen) app.closeCommandPalette();
    go(skip(state, steps()));
  });
  ui("go").addEventListener("click", () => {
    if (state.n === 1) return tick("start");
    tick("finish");
    if (!stopped) return;
    $(".post-ai-menu summary").focus({ preventScroll: true }); // FINISH is gone: the keyboard goes on from ASK AI
    endShow = finale(app, reduced.matches, touch);
  });

  const timer = setInterval(check, 200);
  drawVoice();
  check();
  return { stop: () => { stop(); endShow(); } };
}
