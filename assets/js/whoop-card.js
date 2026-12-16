/* WHOOP Recovery Sidebar Card (/whoop-status.json)
 * Starts collapsed; idly hydrates header pill (e.g. "84% GREEN") + LED dot,
 * and renders full metrics + 7d sparkline when expanded.
 */
(function () {
  "use strict";

  let cachedWhoop = null;
  let fetchPromise = null;

  function loadWhoopData() {
    if (cachedWhoop) return Promise.resolve(cachedWhoop);
    if (!fetchPromise) {
      fetchPromise = fetch("/whoop-status.json", { credentials: "omit" })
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

  function renderWhoop(card, data) {
    if (!card || !data) return;

    const zone = validZone(data.recovery_zone);
    if (zone) {
      card.setAttribute("data-zone", zone);
    } else {
      card.removeAttribute("data-zone");
    }

    const pillEl = card.querySelector("#whoop-pill");
    const recEl = card.querySelector("#whoop-stat-recovery");
    const hrvEl = card.querySelector("#whoop-stat-hrv");
    const sleepEl = card.querySelector("#whoop-stat-sleep");
    const strainEl = card.querySelector("#whoop-stat-strain");
    const sublineEl = card.querySelector("#whoop-subline");
    const updatedEl = card.querySelector("#whoop-updated");
    const zoneBadgeEl = card.querySelector("#whoop-zone-badge");
    const sparkSec = card.querySelector("#whoop-spark-section");
    const sparkBars = card.querySelector("#whoop-spark-bars");
    const avgEl = card.querySelector("#whoop-7d-avg");

    const hasRec = typeof data.recovery_pct === "number" && Number.isFinite(data.recovery_pct);
    const recPct = hasRec ? Math.round(data.recovery_pct) : null;

    if (pillEl) {
      pillEl.textContent =
        recPct !== null
          ? recPct + "%" + (zone ? " " + zone.toUpperCase() : "")
          : "STANDBY";
    }
    if (recEl) recEl.textContent = recPct !== null ? recPct + "%" : "—";
    if (hrvEl) {
      hrvEl.textContent =
        typeof data.hrv_ms === "number" && Number.isFinite(data.hrv_ms)
          ? Math.round(data.hrv_ms) + " ms"
          : "—";
    }
    if (sleepEl) {
      sleepEl.textContent =
        typeof data.sleep_pct === "number" && Number.isFinite(data.sleep_pct)
          ? Math.round(data.sleep_pct) + "%"
          : "—";
    }
    if (strainEl) {
      strainEl.textContent =
        typeof data.strain === "number" && Number.isFinite(data.strain)
          ? data.strain.toFixed(1)
          : "—";
    }

    if (sublineEl) {
      const parts = [];
      if (typeof data.rhr_bpm === "number" && Number.isFinite(data.rhr_bpm)) {
        parts.push("RHR " + Math.round(data.rhr_bpm) + " BPM");
      }
      if (typeof data.sleep_hours === "number" && Number.isFinite(data.sleep_hours)) {
        parts.push("SLEEP " + data.sleep_hours.toFixed(1) + "H");
      }
      sublineEl.textContent = parts.length ? parts.join(" · ") : "WHOOP TELEMETRY";
    }

    if (updatedEl) {
      const d = typeof data.date === "string" && data.date ? data.date : "";
      updatedEl.textContent = d ? "SYNCED " + d : "SYNCED —";
    }
    if (zoneBadgeEl) {
      zoneBadgeEl.textContent = zone ? zone.toUpperCase() + " ZONE" : "WHOOP";
    }

    if (sparkSec && sparkBars && Array.isArray(data.history_7d) && data.history_7d.length > 0) {
      const hist = data.history_7d.slice(-7);
      sparkBars.textContent = "";
      let sum = 0;
      let cnt = 0;

      hist.forEach((pt) => {
        const pct = typeof pt?.recovery_pct === "number" && Number.isFinite(pt.recovery_pct)
          ? Math.max(0, Math.min(100, Math.round(pt.recovery_pct)))
          : 0;
        const z = validZone(pt?.zone);
        if (pct > 0) {
          sum += pct;
          cnt++;
        }

        const col = document.createElement("div");
        col.className = "whoop-bar-col";
        const bar = document.createElement("div");
        bar.className = "whoop-bar-fill";
        bar.style.height = Math.max(12, pct) + "%";
        if (z) bar.setAttribute("data-zone", z);
        const dateLabel = typeof pt?.date === "string" ? pt.date : "";
        bar.title = (dateLabel ? dateLabel + ": " : "") + pct + "%";

        col.appendChild(bar);
        sparkBars.appendChild(col);
      });

      if (avgEl) {
        avgEl.textContent = cnt > 0 ? "AVG " + Math.round(sum / cnt) + "%" : "7D";
      }
      sparkSec.hidden = false;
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
