/* WHOOP Recovery Sidebar Card (live.sett.ee/api/whoop: recovery % + zone only)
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
    const updatedEl = card.querySelector("#whoop-updated");
    const zoneBadgeEl = card.querySelector("#whoop-zone-badge");

    const hasRec = typeof data.recovery_pct === "number" && Number.isFinite(data.recovery_pct);
    const recPct = hasRec ? Math.round(data.recovery_pct) : null;

    if (pillEl) {
      pillEl.textContent =
        recPct !== null
          ? recPct + "%" + (zone ? " " + zone.toUpperCase() : "")
          : "STANDBY";
    }
    if (recEl) recEl.textContent = recPct !== null ? recPct + "%" : "—";
    if (updatedEl) {
      const d = typeof data.date === "string" && data.date ? data.date : "";
      updatedEl.textContent = d ? "FROM " + d : "NO DATA YET";
    }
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
