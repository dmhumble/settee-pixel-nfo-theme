/* WHOOP Recovery Sidebar Card, design C "Pixel heart" (live.sett.ee/api/whoop:
 * recovery % + zone, 7-day recovery, sleep % and hours, HRV, resting heart rate; any of the
 * newer values may be missing, then its tile or section stays hidden).
 * Starts collapsed; idly hydrates header pill (e.g. "84% GREEN") + LED dot.
 */
(function () {
  "use strict";

  let cachedWhoop = null;
  let fetchPromise = null;

  function loadWhoopData() {
    if (cachedWhoop) return Promise.resolve(cachedWhoop);
    if (!fetchPromise) {
      fetchPromise = fetch((window.SETTEE_LIVE_WORKER || "https://live.sett.ee").replace(/\/+$/, "") + "/api/whoop", { credentials: "omit" })
        .then((res) => {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.json();
        })
        .then((data) => {
          cachedWhoop = data;
          return data;
        })
        .catch((err) => {
          fetchPromise = null;
          throw err;
        });
    }
    return fetchPromise;
  }

  function validZone(z) {
    return z === "green" || z === "yellow" || z === "red" ? z : "";
  }

  // The one place the card turns a recovery % into a zone (same 67/34 thresholds as publicWhoop() in the Worker)
  function zoneFor(pct) {
    return pct >= 67 ? "green" : pct >= 34 ? "yellow" : "red";
  }

  // A number in [min, max], else null. Old Workers send only date/recovery_pct/recovery_zone: the rest is undefined.
  function numIn(v, min, max) {
    return typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null;
  }

  const DAY_LETTERS = "SMTWTFS";
  const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  // "YYYY-MM-DD" minus n calendar days, plus its weekday (UTC arithmetic, no time zone involved)
  function dayBefore(date, n) {
    const p = date.split("-").map(Number);
    const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] - n));
    return { date: d.toISOString().slice(0, 10), weekday: d.getUTCDay() };
  }

  // "74" + <small>%</small>, built without innerHTML
  function setValue(el, text, unit) {
    const small = document.createElement("small");
    small.textContent = unit;
    el.replaceChildren(document.createTextNode(text), small);
  }

  function setTile(card, id, value, text, unit) {
    const tile = card.querySelector(id);
    if (!tile) return false;
    tile.hidden = value === null;
    if (value !== null) setValue(tile.querySelector(".whoop-val"), text, unit);
    return value !== null;
  }

  function renderWeek(card, date, week) {
    const section = card.querySelector("#whoop-week");
    const bars = card.querySelector("#whoop-bars");
    const days = card.querySelector("#whoop-days");
    if (!section || !bars || !days) return;

    const byDate = new Map();
    if (date && Array.isArray(week)) {
      week.forEach((d) => {
        const pct = numIn(d && d.recovery_pct, 0, 100);
        if (pct !== null && typeof d.date === "string" && DATE_RE.test(d.date)) byDate.set(d.date, Math.round(pct));
      });
    }

    const slots = [];
    for (let n = 6; n >= 0; n--) {
      const day = dayBefore(date || "1970-01-01", n);
      slots.push({ weekday: day.weekday, pct: byDate.has(day.date) ? byDate.get(day.date) : null, today: n === 0 });
    }
    const scored = slots.filter((s) => s.pct !== null);
    section.hidden = scored.length === 0;
    if (!scored.length) return;

    const barEls = [];
    const letterEls = [];
    const spoken = [];
    slots.forEach((s) => {
      const bar = document.createElement("div");
      bar.className = "whoop-bar" + (s.today ? " is-today" : "");
      const letter = document.createElement("span");
      letter.textContent = DAY_LETTERS[s.weekday];
      if (s.today) letter.className = "is-today";
      if (s.pct !== null) {
        const zone = zoneFor(s.pct);
        bar.setAttribute("data-zone", zone);
        const fill = document.createElement("i");
        fill.style.height = s.pct + "%";
        bar.appendChild(fill);
        spoken.push(DAY_NAMES[s.weekday] + " " + s.pct + "% " + zone);
      } else {
        spoken.push(DAY_NAMES[s.weekday] + " no data");
      }
      barEls.push(bar);
      letterEls.push(letter);
    });
    bars.replaceChildren(...barEls);
    days.replaceChildren(...letterEls);
    bars.setAttribute("aria-label", "Recovery over the last 7 days: " + spoken.join(", "));

    const avg = Math.round(scored.reduce((sum, s) => sum + s.pct, 0) / scored.length);
    const avgEl = card.querySelector("#whoop-avg");
    if (avgEl) avgEl.textContent = "AVG " + avg + "%";
  }

  function renderWhoop(card, data) {
    if (!card || !data) return;

    const zone = validZone(data.recovery_zone);
    if (zone) {
      card.setAttribute("data-zone", zone);
    } else {
      card.removeAttribute("data-zone");
    }

    const pillEl = card.querySelector("#whoop-pill");
    const bigEl = card.querySelector("#whoop-big");
    const beatsEl = card.querySelector("#whoop-beats");
    const heartEl = card.querySelector("#whoop-heart");
    const updatedEl = card.querySelector("#whoop-updated");
    const zoneBadgeEl = card.querySelector("#whoop-zone-badge");

    const rec = numIn(data.recovery_pct, 0, 100);
    const recPct = rec !== null ? Math.round(rec) : null;
    const bpm = numIn(data.rhr_bpm, 20, 200);
    const date = typeof data.date === "string" && DATE_RE.test(data.date) ? data.date : "";

    if (pillEl) {
      pillEl.textContent =
        recPct !== null
          ? recPct + "%" + (zone ? " " + zone.toUpperCase() : "")
          : "STANDBY";
    }
    if (bigEl) {
      if (recPct !== null) setValue(bigEl, String(recPct), "%");
      else bigEl.textContent = "—";
    }

    // Heart: rows light up from the bottom in proportion to recovery; beats at the resting heart rate
    if (heartEl) {
      const litRows = recPct !== null ? Math.round((recPct / 100) * 7) : 0;
      heartEl.querySelectorAll("rect").forEach((r) => {
        r.classList.toggle("is-lit", Number(r.getAttribute("data-row")) >= 7 - litRows);
      });
      heartEl.setAttribute(
        "aria-label",
        recPct !== null
          ? "Heart filled to " + recPct + "% recovery" + (bpm !== null ? ", beating at " + Math.round(bpm) + " beats per minute" : "")
          : "Heart, no recovery data yet"
      );
    }
    if (bpm !== null) {
      card.style.setProperty("--whoop-beat", (60 / bpm).toFixed(3) + "s");
      card.setAttribute("data-beat", "");
    } else {
      card.style.removeProperty("--whoop-beat");
      card.removeAttribute("data-beat");
    }
    if (beatsEl) {
      beatsEl.hidden = bpm === null;
      beatsEl.textContent = bpm !== null ? "BEATS AT " + Math.round(bpm) + " BPM" : "";
    }

    renderWeek(card, date, data.week);

    const sleepPct = numIn(data.sleep_pct, 0, 100);
    const sleepH = numIn(data.sleep_hours, 0, 24);
    const hrv = numIn(data.hrv_ms, 1, 300);
    const anyTile = [
      setTile(card, "#whoop-tile-sleep", sleepPct, sleepPct !== null ? String(Math.round(sleepPct)) : "", "%"),
      setTile(card, "#whoop-tile-asleep", sleepH, sleepH !== null ? sleepH.toFixed(1) : "", " h"),
      setTile(card, "#whoop-tile-hrv", hrv, hrv !== null ? String(Math.round(hrv)) : "", " ms"),
    ].some(Boolean);
    const tilesEl = card.querySelector("#whoop-tiles");
    if (tilesEl) tilesEl.hidden = !anyTile;

    if (updatedEl) updatedEl.textContent = date ? "FROM " + date : "NO DATA YET";
    if (zoneBadgeEl) {
      zoneBadgeEl.textContent = zone ? zone.toUpperCase() + " ZONE" : "WHOOP";
    }
  }

  function initWhoopCard() {
    const card = document.getElementById("whoop-card");
    if (!card || card.dataset.whoopBound === "1") return;
    card.dataset.whoopBound = "1";

    let hydrated = false;
    const toggleBtn = card.querySelector("#whoop-toggle");

    const hydrate = () => {
      if (hydrated) return;
      hydrated = true;
      loadWhoopData()
        .then((data) => renderWhoop(card, data))
        .catch(() => {
          hydrated = false;
          const pillEl = card.querySelector("#whoop-pill");
          if (pillEl && pillEl.textContent === "—") pillEl.textContent = "OFFLINE";
        });
    };

    const syncExpanded = () => {
      const collapsed = card.classList.contains("is-collapsed");
      if (toggleBtn) toggleBtn.setAttribute("aria-expanded", collapsed ? "false" : "true");
      if (!collapsed) hydrate();
    };

    if (toggleBtn) {
      toggleBtn.addEventListener("click", (ev) => {
        ev.preventDefault();
        const sidebarBtn = card.querySelector(".sidebar-collapse-btn");
        if (sidebarBtn) {
          sidebarBtn.click();
        } else {
          card.classList.toggle("is-collapsed");
          syncExpanded();
        }
      });
    }

    const observer = new MutationObserver(() => syncExpanded());
    observer.observe(card, { attributes: true, attributeFilter: ["class"] });

    syncExpanded();

    // Gently hydrate header pill & LED dot after initial paint so collapsed card shows live zone
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(hydrate, { timeout: 2500 });
    } else {
      window.setTimeout(hydrate, 800);
    }
  }

  window.initWhoopCard = initWhoopCard;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initWhoopCard, { once: true });
  } else {
    initWhoopCard();
  }
})();
