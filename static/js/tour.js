// Guided tour. Loaded by assets/js/tour-loader.js only when a tour starts or goes on after a page move.
// First the pure parts (tested in Node), then run(): the frame, the bubble and the watchers.

// parts are done in order, except in step 8 (anyOrder). A left-out step leaves a gap: the others keep their number.
export function buildSteps({ touch, mac, reducedMotion, hasVideo }) {
  const say = (mouse, tap) => (touch ? tap : mouse);
  const step = (n, text, parts, anyOrder = false) => ({ n, text, parts: Object.entries(parts).map(([id, label]) => ({ id, label })), anyOrder });
  return [
    step(1, "Hands on: I point, you do it.", { start: "Press START" }),
    step(2, say("Press the left or right arrow key. The whole scene changes. No mouse needed.", "Swipe the picture left or right. The whole scene changes."), { "scene-key": "Change the scene" }),
    step(3, "Looking for a certain scene? Drag this slider.", { slider: "Drag the slider" }),
    step(4, say("Put the mouse on Recent Blips and press an arrow key. The arrows work on whatever you point at.", "Tap the small buttons on Recent Blips to flip through them."), { "blip-key": "Flip a blip" }),
    // Hover video never plays on touch or with reduced motion
    !touch && !reducedMotion && hasVideo && step(5, "This one is a video. Rest the mouse on it to play, then drag sideways to scrub.", { "video-play": "Play it", "video-scrub": "Scrub it" }),
    step(6, say("Click the picture. Use the arrows inside, Esc to close.", "Tap the picture. Flip through inside, then close it."), { "pic-open": "Open it", "pic-move": "Move inside", "pic-close": "Close it" }),
    step(7, say(`Press ${mac ? "Cmd" : "Ctrl"}+K and type "claude". Arrow down to a result, Esc to close.`, "Open search and type \"claude\". Tap a result to jump there, or close it."), { "search-open": "Open search", "search-pick": "Find a result", "search-close": "Close it" }),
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
export function placeBubble(target, size, view) {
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
  const covered = (c) =>
    Math.max(0, Math.min(c.x + size.w, target.x + target.w) - Math.max(c.x, target.x)) *
    Math.max(0, Math.min(c.y + size.h, target.y + target.h) - Math.max(c.y, target.y));
  // Bottom corners first: the buttons of a tall dialog sit at its top
  const corners = [[maxX, maxY], [MARGIN, maxY], [maxX, MARGIN], [MARGIN, MARGIN]].map(([x, y]) => ({ x: Math.round(x), y: Math.round(y), side: "dock" }));
  return corners.reduce((best, c) => (covered(c) < covered(best) ? c : best));
}
