// Guided tour, the only part every visitor gets: the burger menu button and going on after a page move.
// The tour itself (/js/tour.js, /css/tour.css) loads when it is needed.
const KEY = "settee_tour";
let tour = null;
let turn = 0;

function styles(rev) {
  return document.getElementById("tour-css") ? null : new Promise((done, fail) => {
    const link = document.createElement("link");
    link.id = "tour-css";
    link.rel = "stylesheet";
    link.href = "/css/tour.css" + rev;
    link.onload = done;
    link.onerror = () => { link.remove(); fail(new Error("tour.css did not load")); };
    document.head.appendChild(link);
  });
}

async function resume() {
  const mine = ++turn;
  if (tour) tour.stop();
  tour = null;
  try {
    if (!sessionStorage.getItem(KEY)) return;
    const rev = "?v=" + window.__SETTEE_REV;
    const [mod] = await Promise.all([import("/js/tour.js" + rev), styles(rev)]);
    if (mine !== turn) return;
    const state = mod.parseState(sessionStorage.getItem(KEY));
    if (state) tour = mod.run(window.app, state);
    else sessionStorage.removeItem(KEY);
  } catch (err) {
    console.warn("The tour did not start:", err);
    try { sessionStorage.removeItem(KEY); } catch (_) {} // or it would pop up on a later page
  }
}

document.getElementById("drawer-tour-btn")?.addEventListener("click", () => {
  try { sessionStorage.setItem(KEY, '{"v":1,"n":1,"done":[]}'); } catch (_) {}
  document.getElementById("top-drawer-close").click();
  if (document.querySelector(".home-layout")) resume();
  else document.getElementById("site-wire-logo").click(); // the home link: keeps the radio playing
});
window.addEventListener("settee:page", resume);
window.addEventListener("pageshow", (e) => { if (e.persisted) resume(); }); // back button: the old page may show an old step
setTimeout(resume, 0); // after the whole bundle has run
