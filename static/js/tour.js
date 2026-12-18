// Guided tour. Loaded by assets/js/tour-loader.js only when a tour starts or goes on after a page move.
// First the pure parts (tested in Node), then run(): the frame, the bubble and the watchers.

// parts are done in order, except in step 8 (anyOrder). A left-out step leaves a gap: the others keep their number.
// narrow: the wide Recent Blips box is not on screen, so only its small buttons flip blips.
export function buildSteps({ touch, mac, reducedMotion, hasVideo, narrow }) {
  const say = (mouse, tap) => (touch ? tap : mouse);
  const step = (n, text, parts, anyOrder = false) => ({ n, text, parts: Object.entries(parts).map(([id, label]) => ({ id, label })), anyOrder });
  return [
    step(1, "Hands on: I point, you do it.", { start: "Press START" }),
    step(2, say("Press the left or right arrow key. The whole scene changes. No mouse needed.", "Swipe the picture left or right. The whole scene changes."), { "scene-key": "Change the scene" }),
    step(3, "Looking for a certain scene? Drag this slider.", { slider: "Drag the slider" }),
    step(4, touch || narrow ? "Tap the small buttons on Recent Blips to flip through them." : "Put the mouse on Recent Blips and press an arrow key. The arrows work on whatever you point at.", { "blip-key": "Flip a blip" }),
    // Hover video never plays on touch or with reduced motion
    !touch && !reducedMotion && hasVideo && step(5, "This one is a video. Rest the mouse on it to play, then drag sideways to scrub.", { "video-play": "Play it", "video-scrub": "Scrub it" }),
    step(6, say("Click the picture. Use the arrows inside, Esc to close.", "Tap the picture. Flip through inside, then close it."), { "pic-open": "Open it", "pic-move": say("Press an arrow key", "Move inside"), "pic-close": say("Press Esc", "Close it") }),
    step(7, say(`Press ${mac ? "Cmd" : "Ctrl"}+K and type "claude". Arrow down to a result, Esc to close.`, "Open search and type \"claude\". Tap a result to jump there, or close it."), { "search-open": "Open search", "search-pick": say("Arrow down to a result", "Find a result"), "search-close": say("Press Esc", "Close it") }),
    step(8, "The side cards each do something: switch the AI Usage range, open WHOOP, pick a radio station.", { "ai-range": "Switch the AI Usage range", "whoop-open": "Open WHOOP", "radio-pick": "Pick a station" }, true),
    step(9, "Open the newest post and press ASK AI to hand it to an AI. That's the tour.", { "post-open": "Open the newest post", "ask-ai": "Press ASK AI", finish: "Press FINISH" }),
  ].filter(Boolean);
}

// state = { v: 1, n: step number, done: [part ids] }; n is 0 when the tour is over.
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
    if (s.v === 1 && Number.isInteger(s.n) && s.n >= 1 && s.n <= 9 && Array.isArray(s.done)) return { v: 1, n: s.n, done: s.done };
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

const KEY = "settee_tour";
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
  <div class="tour-head micro"><span class="tour-count"></span><span class="tour-now"></span><button type="button" class="tour-close micro" aria-label="Close the tour">CLOSE</button></div>
  <p class="tour-text" aria-live="polite"></p>
  <ul class="tour-parts micro"></ul>
  <div class="tour-foot">
    <button type="button" class="settings-action-btn micro tour-go"></button>
    <a class="settings-action-btn micro tour-home" href="/">HOME PAGE</a>
    <button type="button" class="settings-action-btn micro tour-skip" aria-label="Skip this step">SKIP</button>
  </div>`;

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
  const phoneBlips = () => shown("#mobile-hellobar");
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
    stop();
  };

  const go = (next) => {
    if (stopped || next === state) return;
    state = next;
    if (!state.n) return end();
    try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (_) {}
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
    if (away()) {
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
    draw(step, usable);
  }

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
      if (blip !== app.blipIdx && (arrow || e.type === "click")) tick(app.modalOpen ? "pic-move" : "blip-key");
      check();
    });
  };
  const listen = { capture: true, passive: true, signal: off.signal };
  for (const type of ["keydown", "click", "pointerup", "touchend", "wheel", "change"]) window.addEventListener(type, watch, listen);
  for (const type of ["scroll", "resize"]) window.addEventListener(type, check, listen);
  ui("close").addEventListener("click", end);
  ui("skip").addEventListener("click", () => {
    if (app.modalOpen) app.closeMediaModal();
    if (app.cmdkOpen) app.closeCommandPalette();
    go(skip(state, steps()));
  });
  ui("go").addEventListener("click", () => tick(state.n === 1 ? "start" : "finish"));

  const timer = setInterval(check, 200);
  check();
  return { stop };
}
